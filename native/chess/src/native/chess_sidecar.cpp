/**
 * @file chess_sidecar.cpp
 * @brief The rules of chess for Maui: chess-library behind a few Eta primitives.
 *
 * A board is a native object that belongs to the heap of the runtime (the
 * main program or one actor) that made it, so nothing is shared between
 * threads. Module chess.rules wraps the primitives.
 */

#include "chess.hpp"
#include "password.hpp"

#include "eta/native/runtime_binding.h"
#include "eta/native/sdk.h"
#include "eta/runtime/error.h"
#include "eta/runtime/factory.h"
#include "eta/runtime/numeric_value.h"
#include "eta/runtime/string_view.h"
#include "eta/runtime/types/primitive.h"

#include <cstdint>
#include <exception>
#include <expected>
#include <filesystem>
#include <fstream>
#include <memory>
#include <mutex>
#include <numeric>
#include <optional>
#include <sstream>
#include <string>
#include <string_view>
#include <unordered_map>
#include <utility>
#include <vector>

namespace {

namespace factory = eta::runtime::memory::factory;
using eta::runtime::error::RuntimeError;
using eta::runtime::error::RuntimeErrorCode;
using eta::runtime::error::VMError;
using eta::runtime::memory::heap::Heap;
using eta::runtime::memory::intern::InternTable;
using eta::runtime::nanbox::False;
using eta::runtime::nanbox::LispVal;
using eta::runtime::nanbox::Nil;
using eta::runtime::nanbox::True;
using eta::runtime::types::PrimitiveArgs;
using eta::runtime::types::PrimitiveFunc;

using Result = std::expected<LispVal, RuntimeError>;

constexpr const char* kExtensionId = "maui.chess.sidecar";
constexpr const char* kExtensionVersion = "0.1.0";

/// Deeper perft runs would hold the calling thread for minutes.
constexpr std::int64_t kMaxPerftDepth = 7;

/// The runtime a primitive was bound to.
struct Runtime {
    void* context{nullptr};
    EtaAllocNativeObjectFnV1 alloc{nullptr};
    EtaGetNativeObjectFnV1 get{nullptr};
    Heap* heap{nullptr};
    InternTable* strings{nullptr};
};

void destroy_board(void* payload) { delete static_cast<chess::Board*>(payload); }

constexpr EtaNativeObjectVTable kBoardVTable{
    .type_name = "chess-board",
    .destroy = &destroy_board,
    .trace = nullptr,
    .display = nullptr,
};

std::unexpected<RuntimeError> type_error(std::string message) {
    return std::unexpected(RuntimeError{VMError{RuntimeErrorCode::TypeError, std::move(message)}});
}

std::unexpected<RuntimeError> user_error(std::string message) {
    return std::unexpected(RuntimeError{VMError{RuntimeErrorCode::UserError, std::move(message)}});
}

Result make_string(const Runtime& rt, const std::string& text) {
    return factory::make_string(*rt.heap, *rt.strings, text);
}

std::expected<std::string, RuntimeError> string_arg(const Runtime& rt, const LispVal value, const char* who) {
    auto text = eta::runtime::StringView::try_from(value, *rt.strings);
    if (!text) return type_error(std::string(who) + ": expected a string");
    return std::string(text->view());
}

std::expected<std::int64_t, RuntimeError> integer_arg(const Runtime& rt, const LispVal value, const char* who) {
    const auto number = eta::runtime::classify_numeric(value, *rt.heap);
    if (!number.is_valid() || number.is_flonum() || number.int_val < 0) {
        return type_error(std::string(who) + ": expected a non-negative integer");
    }
    return number.int_val;
}

std::expected<chess::Board*, RuntimeError> board_arg(const Runtime& rt, const LispVal value, const char* who) {
    auto* board = static_cast<chess::Board*>(rt.get(rt.context, value, &kBoardVTable));
    if (board == nullptr) return type_error(std::string(who) + ": expected a chess board");
    return board;
}

/// Builds a list from its last element to its first. The part built so far is
/// rooted, since making the next cell may run the garbage collector.
class ListBuilder {
public:
    explicit ListBuilder(const Runtime& rt) : rt_(rt), roots_(rt.heap->make_external_root_frame()) {}

    std::optional<RuntimeError> push_front(const LispVal value) {
        roots_.push(value);
        auto cell = factory::make_cons(*rt_.heap, value, list_);
        if (!cell) return cell.error();
        list_ = *cell;
        roots_.push(list_);
        return std::nullopt;
    }

    /// Root a value that goes into the list's next element. Use this rather
    /// than a second frame: frames nest, and closing an inner one would also
    /// drop what push_front rooted meanwhile.
    void keep(const LispVal value) { roots_.push(value); }

    [[nodiscard]] LispVal list() const { return list_; }

private:
    const Runtime& rt_;
    Heap::ExternalRootFrame roots_;
    LispVal list_{Nil};
};

Result make_string_list(const Runtime& rt, const std::vector<std::string>& items) {
    ListBuilder out(rt);
    for (auto it = items.rbegin(); it != items.rend(); ++it) {
        auto text = make_string(rt, *it);
        if (!text) return text;
        if (auto failed = out.push_front(*text)) return std::unexpected(std::move(*failed));
    }
    return out.list();
}

chess::Movelist legal_moves(const chess::Board& board) {
    chess::Movelist moves;
    chess::movegen::legalmoves(moves, board);
    return moves;
}

/// The legal move written `uci`. Looking it up among the legal moves means an
/// engine's text can never reach makeMove unchecked.
std::optional<chess::Move> find_move(const chess::Board& board, const std::string_view uci) {
    for (const auto& move : legal_moves(board)) {
        if (chess::uci::moveToUci(move) == uci) return move;
    }
    return std::nullopt;
}

/// Sets up `fen`. chess-library accepts a board without kings, or one where
/// the side that just moved is in check; no rule makes sense on either.
bool set_position(chess::Board& board, const std::string& fen) {
    if (!board.setFen(fen)) return false;
    for (const auto side : {chess::Color::WHITE, chess::Color::BLACK}) {
        if (board.pieces(chess::PieceType::KING, side).count() != 1) return false;
    }
    const auto mover = board.sideToMove();
    return !board.isAttacked(board.kingSq(~mover), mover);
}

std::uint64_t perft(chess::Board& board, const std::int64_t depth) {
    if (depth == 0) return 1;
    const auto moves = legal_moves(board);
    if (depth == 1) return static_cast<std::uint64_t>(moves.size());
    std::uint64_t nodes = 0;
    for (const auto& move : moves) {
        board.makeMove(move);
        nodes += perft(board, depth - 1);
        board.unmakeMove(move);
    }
    return nodes;
}

// ---------------------------------------------------------------------------
// Boards
// ---------------------------------------------------------------------------

Result board_new(const Runtime& rt, const PrimitiveArgs args) {
    auto fen = string_arg(rt, args[0], "chess:board");
    if (!fen) return std::unexpected(fen.error());
    auto board = std::make_unique<chess::Board>();
    if (!set_position(*board, *fen)) return user_error("chess:board: not a valid FEN: " + *fen);
    std::uint64_t value = 0;
    if (rt.alloc(rt.context, &kBoardVTable, board.get(), &value) != ETA_NATIVE_STATUS_OK) {
        return user_error("chess:board: out of memory");
    }
    (void)board.release();
    return static_cast<LispVal>(value);
}

Result board_fen(const Runtime& rt, const PrimitiveArgs args) {
    auto board = board_arg(rt, args[0], "chess:fen");
    if (!board) return std::unexpected(board.error());
    return make_string(rt, (*board)->getFen());
}

Result board_turn(const Runtime& rt, const PrimitiveArgs args) {
    auto board = board_arg(rt, args[0], "chess:turn");
    if (!board) return std::unexpected(board.error());
    return factory::make_symbol(*rt.strings, (*board)->sideToMove() == chess::Color::WHITE ? "white" : "black");
}

Result board_legal_moves(const Runtime& rt, const PrimitiveArgs args) {
    auto board = board_arg(rt, args[0], "chess:legal-moves");
    if (!board) return std::unexpected(board.error());
    std::vector<std::string> out;
    for (const auto& move : legal_moves(**board)) out.push_back(chess::uci::moveToUci(move));
    return make_string_list(rt, out);
}

Result board_play(const Runtime& rt, const PrimitiveArgs args) {
    auto board = board_arg(rt, args[0], "chess:play!");
    if (!board) return std::unexpected(board.error());
    auto uci = string_arg(rt, args[1], "chess:play!");
    if (!uci) return std::unexpected(uci.error());
    const auto move = find_move(**board, *uci);
    if (!move) return False;
    (*board)->makeMove(*move);
    return True;
}

Result board_status(const Runtime& rt, const PrimitiveArgs args) {
    auto board = board_arg(rt, args[0], "chess:status");
    if (!board) return std::unexpected(board.error());
    const char* status = "playing";
    switch ((*board)->isGameOver().first) {
        case chess::GameResultReason::CHECKMATE: status = "checkmate"; break;
        case chess::GameResultReason::STALEMATE: status = "stalemate"; break;
        case chess::GameResultReason::INSUFFICIENT_MATERIAL: status = "insufficient-material"; break;
        case chess::GameResultReason::FIFTY_MOVE_RULE: status = "fifty-moves"; break;
        case chess::GameResultReason::THREEFOLD_REPETITION: status = "repetition"; break;
        case chess::GameResultReason::NONE: break;
    }
    return factory::make_symbol(*rt.strings, status);
}

Result board_in_check(const Runtime& rt, const PrimitiveArgs args) {
    auto board = board_arg(rt, args[0], "chess:check?");
    if (!board) return std::unexpected(board.error());
    return (*board)->inCheck() ? True : False;
}

Result board_san(const Runtime& rt, const PrimitiveArgs args) {
    auto board = board_arg(rt, args[0], "chess:san");
    if (!board) return std::unexpected(board.error());
    auto uci = string_arg(rt, args[1], "chess:san");
    if (!uci) return std::unexpected(uci.error());
    const auto move = find_move(**board, *uci);
    if (!move) return False;
    return make_string(rt, chess::uci::moveToSan(**board, *move));
}

Result board_halfmoves(const Runtime& rt, const PrimitiveArgs args) {
    auto board = board_arg(rt, args[0], "chess:halfmoves");
    if (!board) return std::unexpected(board.error());
    return factory::make_fixnum(*rt.heap, static_cast<std::int64_t>((*board)->halfMoveClock()));
}

Result board_move_number(const Runtime& rt, const PrimitiveArgs args) {
    auto board = board_arg(rt, args[0], "chess:move-number");
    if (!board) return std::unexpected(board.error());
    return factory::make_fixnum(*rt.heap, static_cast<std::int64_t>((*board)->fullMoveNumber()));
}

Result board_perft(const Runtime& rt, const PrimitiveArgs args) {
    auto board = board_arg(rt, args[0], "chess:perft");
    if (!board) return std::unexpected(board.error());
    auto depth = integer_arg(rt, args[1], "chess:perft");
    if (!depth) return std::unexpected(depth.error());
    if (*depth > kMaxPerftDepth) return user_error("chess:perft: depth is limited to 7");
    chess::Board scratch = **board;
    return factory::make_fixnum(*rt.heap, static_cast<std::int64_t>(perft(scratch, *depth)));
}

// ---------------------------------------------------------------------------
// PGN
// ---------------------------------------------------------------------------

struct PgnGame {
    std::vector<std::pair<std::string, std::string>> headers;
    std::string fen{chess::constants::STARTPOS};
    std::vector<std::string> moves;
    std::string last_comment;
    std::string error;
};

/// Reads one game at a time. A game with a bad FEN or move keeps the moves
/// before the mistake and says what it was.
class PgnReader final : public chess::pgn::Visitor {
public:
    PgnGame game;
    bool wanted{true};

    void startPgn() override {
        game = PgnGame{};
        started_ = false;
    }

    void header(const std::string_view key, const std::string_view value) override {
        if (!wanted) return;
        game.headers.emplace_back(key, value);
        if (key == "FEN") game.fen = value;
    }

    void startMoves() override {
        if (!wanted) {
            skipPgn(true);
            return;
        }
        start();
    }

    void move(const std::string_view san, const std::string_view comment) override {
        if (!game.error.empty()) return;
        start();
        if (!game.error.empty()) return;
        try {
            const auto move = chess::uci::parseSan(board_, san);
            if (move == chess::Move::NO_MOVE) {
                game.error = "not a move: " + std::string(san);
                return;
            }
            game.moves.push_back(chess::uci::moveToUci(move));
            board_.makeMove(move);
            game.last_comment = comment;
        } catch (const std::exception& e) {
            game.error = e.what();
        }
    }

    void endPgn() override {}

private:
    void start() {
        if (started_) return;
        started_ = true;
        if (!set_position(board_, game.fen)) game.error = "not a valid FEN: " + game.fen;
    }

    chess::Board board_;
    bool started_{false};
};

Result make_game(const Runtime& rt, const PgnGame& game) {
    auto roots = rt.heap->make_external_root_frame();
    ListBuilder headers(rt);
    for (auto it = game.headers.rbegin(); it != game.headers.rend(); ++it) {
        auto key = make_string(rt, it->first);
        if (!key) return key;
        auto value = make_string(rt, it->second);
        if (!value) return value;
        auto entry = factory::make_cons(*rt.heap, *key, *value);
        if (!entry) return entry;
        if (auto failed = headers.push_front(*entry)) return std::unexpected(std::move(*failed));
    }
    auto moves = make_string_list(rt, game.moves);
    if (!moves) return moves;
    roots.push(*moves);
    auto fen = make_string(rt, game.fen);
    if (!fen) return fen;
    auto comment = make_string(rt, game.last_comment);
    if (!comment) return comment;
    LispVal error = False;
    if (!game.error.empty()) {
        auto text = make_string(rt, game.error);
        if (!text) return text;
        error = *text;
    }
    return factory::make_vector(*rt.heap, {headers.list(), *fen, *moves, *comment, error});
}

/// (path skip limit) -> list of #(headers fen moves last-comment error).
Result read_pgn(const Runtime& rt, const PrimitiveArgs args) {
    auto path = string_arg(rt, args[0], "chess:read-pgn");
    if (!path) return std::unexpected(path.error());
    auto skip = integer_arg(rt, args[1], "chess:read-pgn");
    if (!skip) return std::unexpected(skip.error());
    auto limit = integer_arg(rt, args[2], "chess:read-pgn");
    if (!limit) return std::unexpected(limit.error());

    std::ifstream in(std::filesystem::path(std::u8string(path->begin(), path->end())), std::ios::binary);
    if (!in) return user_error("chess:read-pgn: cannot open " + *path);

    std::vector<PgnGame> games;
    PgnReader reader;
    chess::pgn::StreamParser parser(in);
    std::int64_t index = 0;
    while (std::cmp_less(games.size(), *limit)) {
        reader.wanted = index >= *skip;
        if (!parser.readNextGame(reader)) break;
        if (reader.wanted) games.push_back(std::move(reader.game));
        ++index;
    }
    if (parser.error().hasError()) {
        return user_error("chess:read-pgn: " + *path + ": " + parser.error().message());
    }

    ListBuilder out(rt);
    for (auto it = games.rbegin(); it != games.rend(); ++it) {
        auto game = make_game(rt, *it);
        if (!game) return game;
        if (auto failed = out.push_front(*game)) return std::unexpected(std::move(*failed));
    }
    return out.list();
}

// ---------------------------------------------------------------------------
// Opening books
// ---------------------------------------------------------------------------

/// splitmix64. Written out so a seed picks the same openings everywhere;
/// std::shuffle may differ between standard libraries.
std::uint64_t next_random(std::uint64_t& state) {
    state += 0x9e3779b97f4a7c15ULL;
    std::uint64_t z = state;
    z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL;
    z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL;
    return z ^ (z >> 31);
}

/// The FEN of an EPD line: its four position fields, and the two move
/// counters when they are there.
std::string epd_to_fen(const std::string& line) {
    std::istringstream in(line.substr(0, line.find(';')));
    std::vector<std::string> fields;
    for (std::string field; fields.size() < 6 && in >> field;) fields.push_back(field);
    if (fields.size() < 4) return line;
    std::string fen = fields[0] + ' ' + fields[1] + ' ' + fields[2] + ' ' + fields[3];
    const auto is_number = [](const std::string& s) {
        return !s.empty() && s.find_first_not_of("0123456789") == std::string::npos;
    };
    if (fields.size() == 6 && is_number(fields[4]) && is_number(fields[5])) {
        return fen + ' ' + fields[4] + ' ' + fields[5];
    }
    return fen + " 0 1";
}

/// (path seed skip limit) -> list of (fen . moves): `limit` openings of an
/// EPD or PGN book after the first `skip`, going round again at the end.
/// Seed 0 keeps the book's order; any other seed shuffles it.
Result read_openings(const Runtime& rt, const PrimitiveArgs args) {
    auto path = string_arg(rt, args[0], "chess:read-openings");
    if (!path) return std::unexpected(path.error());
    std::int64_t numbers[3]{};
    for (std::size_t i = 0; i < 3; ++i) {
        auto number = integer_arg(rt, args[i + 1], "chess:read-openings");
        if (!number) return std::unexpected(number.error());
        numbers[i] = *number;
    }
    const auto [seed, skip, limit] = numbers;

    const std::filesystem::path file(std::u8string(path->begin(), path->end()));
    std::ifstream in(file, std::ios::binary);
    if (!in) return user_error("chess:read-openings: cannot open " + *path);

    std::vector<std::pair<std::string, std::vector<std::string>>> book;
    if (file.extension() == ".pgn") {
        PgnReader reader;
        chess::pgn::StreamParser parser(in);
        while (parser.readNextGame(reader)) {
            if (!reader.game.error.empty()) {
                return user_error("chess:read-openings: " + *path + ": " + reader.game.error);
            }
            book.emplace_back(std::move(reader.game.fen), std::move(reader.game.moves));
        }
        if (parser.error().hasError()) {
            return user_error("chess:read-openings: " + *path + ": " + parser.error().message());
        }
    } else {
        for (std::string line; std::getline(in, line);) {
            if (line.find_first_not_of(" \t\r") == std::string::npos) continue;
            book.emplace_back(std::move(line), std::vector<std::string>{});
        }
    }
    if (book.empty()) return user_error("chess:read-openings: no openings in " + *path);

    std::vector<std::size_t> order(book.size());
    std::iota(order.begin(), order.end(), std::size_t{0});
    if (seed != 0) {
        auto state = static_cast<std::uint64_t>(seed);
        for (std::size_t i = order.size() - 1; i > 0; --i) {
            std::swap(order[i], order[next_random(state) % (i + 1)]);
        }
    }

    const bool epd = file.extension() != ".pgn";
    ListBuilder out(rt);
    for (std::int64_t i = limit - 1; i >= 0; --i) {
        const auto& [position, moves] = book[order[static_cast<std::size_t>(skip + i) % order.size()]];
        const auto fen = epd ? epd_to_fen(position) : position;
        if (chess::Board check; !set_position(check, fen)) {
            return user_error("chess:read-openings: " + *path + ": not a valid position: " + position);
        }
        auto move_list = make_string_list(rt, moves);
        if (!move_list) return move_list;
        out.keep(*move_list);
        auto text = make_string(rt, fen);
        if (!text) return text;
        auto entry = factory::make_cons(*rt.heap, *text, *move_list);
        if (!entry) return entry;
        if (auto failed = out.push_front(*entry)) return std::unexpected(std::move(*failed));
    }
    return out.list();
}

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------

struct Primitive {
    const char* name;
    std::uint32_t arity;
    Result (*run)(const Runtime&, PrimitiveArgs);
};

/// eta.toml declares the same names and arities.
// ---------------------------------------------------------------------------
// Passwords (password.hpp)
// ---------------------------------------------------------------------------

// The most iterations, so that a mistake cannot hold an actor for hours.
constexpr std::int64_t kMostIterations = 10'000'000;

Result password_hash(const Runtime& rt, const PrimitiveArgs args) {
    auto password = string_arg(rt, args[0], "password:hash");
    if (!password) return std::unexpected(password.error());
    auto salt = string_arg(rt, args[1], "password:hash");
    if (!salt) return std::unexpected(salt.error());
    auto iterations = integer_arg(rt, args[2], "password:hash");
    if (!iterations) return std::unexpected(iterations.error());
    if (*iterations < 1 || *iterations > kMostIterations) return user_error("password:hash: iterations out of range");
    const auto bytes = maui_password::pbkdf2_sha256(*password, maui_password::from_hex(*salt),
                                                    static_cast<std::uint64_t>(*iterations), 32);
    return make_string(rt, maui_password::to_hex(bytes));
}

Result password_salt(const Runtime& rt, const PrimitiveArgs args) {
    auto n = integer_arg(rt, args[0], "password:salt");
    if (!n) return std::unexpected(n.error());
    if (*n < 1 || *n > 1024) return user_error("password:salt: from 1 to 1024 bytes");
    return make_string(rt, maui_password::random_hex(static_cast<std::size_t>(*n)));
}

constexpr Primitive kPrimitives[] = {
    {"%chess-board", 1, &board_new},
    {"%chess-fen", 1, &board_fen},
    {"%chess-turn", 1, &board_turn},
    {"%chess-legal-moves", 1, &board_legal_moves},
    {"%chess-play!", 2, &board_play},
    {"%chess-status", 1, &board_status},
    {"%chess-check?", 1, &board_in_check},
    {"%chess-san", 2, &board_san},
    {"%chess-perft", 2, &board_perft},
    {"%chess-read-pgn", 3, &read_pgn},
    {"%chess-halfmoves", 1, &board_halfmoves},
    {"%chess-move-number", 1, &board_move_number},
    {"%chess-read-openings", 4, &read_openings},
    {"%password-hash", 3, &password_hash},
    {"%password-salt", 1, &password_salt},
};

/// The callables of each runtime, kept only for hosts that do not copy them.
std::mutex g_bound_mutex;
std::unordered_map<void*, std::vector<std::unique_ptr<PrimitiveFunc>>> g_bound;

int fail(const EtaNativeApiV1* api, const char* message) {
    if (api != nullptr && api->report_error != nullptr) api->report_error(api->user_data, message);
    return ETA_NATIVE_STATUS_ERROR;
}

} // namespace

extern "C" ETA_NATIVE_EXPORT int maui_register_chess_v1(const EtaNativeApiV1* api, EtaExtensionInfoV1* info) {
    if (info != nullptr) {
        info->struct_size = sizeof(EtaExtensionInfoV1);
        info->abi_id = ETA_NATIVE_ABI_ID_V1;
        info->extension_id = kExtensionId;
        info->extension_version = kExtensionVersion;
    }
    if (api == nullptr || api->register_primitive == nullptr || api->runtime_context == nullptr
        || !ETA_NATIVE_API_V1_HAS_FIELD(api, get_native_object) || api->alloc_native_object == nullptr
        || api->get_native_object == nullptr) {
        return fail(api, "chess sidecar: this Eta has no native object support");
    }
    const auto* binding = static_cast<eta::native::SidecarRuntimeBindingV1*>(api->runtime_context);
    if (binding->heap == nullptr || binding->intern_table == nullptr) {
        return fail(api, "chess sidecar: the runtime has no heap");
    }
    const Runtime rt{api->runtime_context, api->alloc_native_object, api->get_native_object,
                     binding->heap, binding->intern_table};

    std::vector<std::unique_ptr<PrimitiveFunc>> bound;
    for (const auto& primitive : kPrimitives) {
        auto callable = std::make_unique<PrimitiveFunc>(
            [rt, run = primitive.run, name = primitive.name](const PrimitiveArgs args) -> Result {
                try {
                    return run(rt, args);
                } catch (const std::exception& e) {
                    return user_error(std::string(name) + ": " + e.what());
                }
            });
        if (api->register_primitive(api->user_data, primitive.name, primitive.arity, 0, callable.get())
            != ETA_NATIVE_STATUS_OK) {
            return ETA_NATIVE_STATUS_ERROR;
        }
        bound.push_back(std::move(callable));
    }
    const bool host_copies = ETA_NATIVE_API_V1_HAS_FIELD(api, copies_callables_on_register)
        && api->copies_callables_on_register != 0;
    if (!host_copies) {
        const std::lock_guard lock(g_bound_mutex);
        g_bound.insert_or_assign(api->runtime_context, std::move(bound));
    }
    return ETA_NATIVE_STATUS_OK;
}
