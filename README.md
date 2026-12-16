# Maui

Test and tune UCI chess engines, and watch the games as they play. Maui is
written in [Eta](https://github.com/lewismj/eta).

![An SPRT being played on seven boards](docs/img/playing.png)

- **SPRT**: is the new version of an engine better than the old one? Maui
  plays them against each other and stops as soon as the evidence is enough.
- **SPSA**: tune an engine's parameters by playing it against itself with
  slightly different values. Works with the options of any UCI engine, and
  takes its parameters in OpenBench's format.
- **Match**: play one engine against several in a gauntlet, or all against all
  in a round robin, with live standings.
- **Live boards**: every game in progress, with clocks and evaluations. Click
  one to enlarge it, with its moves and a chart of its evaluations.
- **Compute**: choose how many games play at once and what each engine may use,
  add other machines to play on, and see what every actor is doing.
- **Saved runs**: every finished pair of games is saved, so a run can be
  stopped, resumed, exported as PGN or deleted.

**New here? Read [the guide](docs/guide.md)**, which goes through a run step by
step, with screenshots.

## Install

Maui has been built and tested on Windows x64. Linux is not tested yet.

You need:

- **Eta 0.4.3** or a later 0.4 release, and the **Eta SDK** of the same version
- **CMake 3.28** or later, **Ninja** and a **C++23 compiler** (Visual Studio on
  Windows)
- **Boost 1.88** or later; only its headers are used
- **git**

### 1. Install Eta and its SDK

From [Eta's releases](https://github.com/lewismj/eta/releases), download
`eta-v0.4.3-win-x64.zip` and `eta-sdk-v0.4.3-win-x64.zip`. Unpack both into the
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

### If something goes wrong

| Message | What to do |
|---|---|
| `native sidecar artifact missing for package 'maui-chess'` | Build the sidecar (step 3), then run `eta update` |
| A checksum that does not match | Run `eta update` |
| `could not open maui.duckdb (is another Maui using it?)` | Close the other Maui; only one can use a file of runs at a time |

## Without the screen

The same runs can be played from the command line, and opened in the app later:

```
eta run -- sprt --new new.exe --base old.exe --book openings.epd --concurrency 4
eta run -- spsa --engine engine.exe --params params.txt --iterations 200
eta run -- match --engine a.exe --opponent b.exe --opponent c.exe --format round-robin --games 100
eta run -- runs
eta run -- resume 3
eta run -- export 3
eta run -- worker --engines engines
eta run -- help
```

Runs are saved in `maui.duckdb` in the current folder; `--db` names another
file.

## Tests

```
eta test
```

This takes a minute or two. The tests play real games, using a stand-in engine
written in Eta, so no chess engine is needed.

## Layout

```
src/
  maui.eta    the entry point and the command line
  common/     small helpers
  domain/     calculations only: SPRT, SPSA, matches, clocks, UCI text, adjudication
  actor/      engines, games, matches and workers on other machines; each pair of
              games has its own actor
  data/       saved runs (DuckDB) and PGN
  maui/       Maui's own screen elements: the chess board, a list
              and a dial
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
