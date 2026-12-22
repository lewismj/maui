# Maui

Test and tune UCI chess engines, and watch the games as they play. Maui is
written in a Lisp variant [Eta](https://github.com/lewismj/eta).

![The opening page](docs/img/home.png)

- **SPRT**: is the new version of an engine better than the old one? Maui
  plays them against each other and stops as soon as the evidence is enough.
- **SPSA**: tune an engine's parameters by playing it against itself with
  slightly different values. Works with the options of any UCI engine, and
  takes its parameters in OpenBench's format. One button then sets up an SPRT
  of the tuned values.
- **Match**: play one engine against several in a gauntlet, or all against all
  in a round robin, with live standings.
- **Live boards**: every game in progress, with clocks and evaluations. Click
  one to enlarge it, with its moves and a chart of its evaluations.
- **Replay**: list a run's games by engine and result, such as every loss, and
  play them through move by move.
- **Compute**: choose how many games play at once and what each engine may use,
  add other machines to play on, and see what every actor is doing.
- **Data source**: work from a DuckDB file or a MongoDB database, choose how much
  of the machine DuckDB may use, and the folder that PGN files are saved in.
- **Saved runs**: every finished pair of games is saved, so a run can be
  stopped, resumed, exported as PGN or deleted.

![An SPRT being played on seven boards](docs/img/playing.png)

![A round robin between four engines, with its standings and cross table](docs/img/match.png)

**New here? Read [the guide](docs/guide.md)**, which goes through each kind of
run step by step, with screenshots.

## Install

Maui runs on Windows x64, and on Linux x64 with Ubuntu 24.04 or a system as new.
There are two ways to install it:

- **[Download the pre-built release](#pre-built-release)**, for both systems. You
  do not need a C++ compiler.
- **[Build it from source](#build-from-source)**.

On Linux, first install what Eta needs:

```
sudo apt install curl git libnsl2 libatomic1
```

## Pre-built release

1. Install [Eta 0.4.7](https://github.com/lewismj/eta/releases) or a later 0.4
   release, and git. You do not need the Eta SDK.
2. Download `maui-<version>.zip` from
   [Maui's releases](https://github.com/lewismj/maui/releases) and unpack it. The
   same zip is for Windows and Linux.
3. In its folder, run:

   ```
   eta update
   eta build
   eta run
   ```

`eta update` downloads the DuckDB package, `eta build` prepares Maui's Eta code,
and `eta run` opens Maui in your browser. The chess library, the only part that
needs a C++ compiler, is already in the zip. From then on, only `eta run` is
needed.

Now [play something](#play-something).

## Build from source

You need:

- **Eta 0.4.7** or a later 0.4 release, and the **Eta SDK** of the same version
- **CMake 3.28** or later, **Ninja** and a **C++23 compiler**: Visual Studio 2026
  on Windows, Clang 19 on Linux
- **Boost 1.88** or later; only its headers are used
- **git**

### 1. Install Eta and its SDK

From [Eta's releases](https://github.com/lewismj/eta/releases), download
`eta-v0.4.7-win-x64.zip` and `eta-sdk-v0.4.7-win-x64.zip`. Unpack both into the
same folder: the SDK adds `include` and `lib` to it. Run `install.cmd` there,
open a new terminal, and check:

```
eta --version
```

### 2. Clone Maui

```
git clone https://github.com/lewismj/maui.git
cd maui
```

### 3. Build the chess sidecar

The rules of chess come from a small native library, built once. In an **x64
Native Tools Command Prompt for VS**, in the `maui` folder:

```
cmake -S native/chess -B native/chess/build -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_PREFIX_PATH=C:/path/to/eta
cmake --build native/chess/build
```

`CMAKE_PREFIX_PATH` is the folder that has Eta's `bin`, `include` and `lib`. If
Boost comes from vcpkg, add
`-DCMAKE_TOOLCHAIN_FILE=C:/path/to/vcpkg/scripts/buildsystems/vcpkg.cmake` to
the first command.

### 4. Record the dependencies

```
eta update
```

This downloads the DuckDB package, so it needs a network connection the first
time, and writes `eta.lock`, which holds the checksum of the library you just built.
**Run it again whenever you rebuild the sidecar.** The lock file is different on
every machine, so it is not in the repository. The build also writes the
checksum into `native/chess/eta.toml`, so git shows that file as changed.

### 5. Build and run

```
eta build
eta run
```

`eta build` compiles all of Maui in release mode. `eta run` opens it in your
browser. Build again after you change or update the source.

## Play something

You need at least one UCI engine, and ideally an opening book (EPD or PGN):
without one, every game starts from the same position. For a quick first look,
open **Match**, press **Add engines...** and click two engines, choose the book,
set *Games for each pairing* to 20, and press **Start**. Click a board to
enlarge it.

## If something goes wrong

| Message | What to do |
|---|---|
| `native sidecar artifact missing for package 'maui-chess'` | Download the pre-built release, or [build the sidecar](#3-build-the-chess-sidecar), then run `eta update` |
| A checksum that does not match | Run `eta update` |
| `could not open maui.duckdb (is another Maui using it?)` | Close the other Maui; only one can use a file of runs at a time |

## Without the UI

The same runs can be played from the command line, and opened in the app later:

```
eta run -- sprt --new new.exe --base old.exe --book openings.epd --concurrency 4
eta run -- spsa --engine engine.exe --params params.txt --book openings.epd --iterations 200
eta run -- match --engine a.exe --opponent b.exe --opponent c.exe --book openings.epd --games 100
```

A match is a gauntlet, in which `--engine` plays each `--opponent`; add
`--format round-robin` for all against all. The other commands are:

| Command | What it does |
|---|---|
| `eta run -- runs` | Lists the saved runs, with their numbers |
| `eta run -- resume 3` | Carries on with run 3; without a number, the newest unfinished run |
| `eta run -- export 3` | Writes the games of run 3 to `run-3.pgn` |
| `eta run -- worker --engines engines` | Lets another Maui play games on this machine; [set it up](docs/guide.md#playing-on-other-machines) first |
| `eta run -- help` | Lists every option |

Runs are saved in `maui.duckdb` in the current folder; `--db` names another
file.

## Tests

```
eta test
node --test tests/ui/widgets.test.mjs
```

The first takes about five minutes. Its tests play real games, using a stand-in
engine written in Eta, so no chess engine is needed. The second tests the scripts
that draw the board, its buttons and the evaluation chart, and needs Node 22.7 or
later.

## Releases

Nothing is built automatically. To make a release, raise `version` in
`eta.toml`, push, and on GitHub choose **Actions**, **Release**, **Run
workflow**. It builds the chess sidecar for Windows and Linux, makes one zip for
both, and runs the tests from that zip on each. Tick **Draft a release** to get a
draft to check and publish; otherwise the zip is only kept with the run.

## Layout

```
src/
  maui.eta    the entry point and the command line
  common/     small helpers
  domain/     calculations only: SPRT, SPSA, matches, clocks, UCI text, adjudication,
              the record of a game
  actor/      engines, games, matches and workers on other machines; each pair of
              games has its own actor
  data/       saved runs (DuckDB) and PGN
  maui/       Maui's own screen elements: the chess board, the
              buttons and evaluation chart that go with it, and a list
  ui/         the screens
native/chess/ the chess sidecar
tests/        by layer, as src/
```

## Licences

Maui is under the licence in [LICENSE](LICENSE). It includes:

- [chess-library](https://github.com/Disservin/chess-library), under the MIT
  licence ([text](native/chess/third_party/chess-library/LICENSE))
- chess pieces by Colin M.L. Burnett, under the BSD 3-clause licence
  ([text](src/maui/board/PIECES-LICENSE.txt))
