# A guide to Maui

Maui answers three questions about chess engines: **is this version better than
the last one?** (SPRT), **which values should its parameters have?** (SPSA) and
**which of these engines is the strongest?** (Match). All three play many short
games, and you can watch them.

To install and build Maui, see the [README](../README.md). Then start it:

```
eta run
```

![The home page](img/home.png)

You need at least one UCI engine. An opening book (EPD or PGN) is strongly
recommended: without one, every game starts from the same position, so games
repeat and prove little.

The screenshots use builds of [tiki](https://github.com/lewismj/tiki).

- [SPRT: is the new engine better?](#sprt-is-the-new-engine-better)
- [Watching a game](#watching-a-game)
- [Reading the result](#reading-the-result)
- [Going through the games](#going-through-the-games)
- [Saved runs](#saved-runs)
- [SPSA: tuning parameters](#spsa-tuning-parameters)
- [Match: gauntlets and round robins](#match-gauntlets-and-round-robins)
- [Compute: how much of the machine to use](#compute-how-much-of-the-machine-to-use)
- [Data source: runs, books and downloads](#data-source-runs-books-and-downloads)
- [Choosing files](#choosing-files)
- [Playing on other machines](#playing-on-other-machines)
- [When something goes wrong](#when-something-goes-wrong)

## SPRT: is the new engine better?

### 1. Choose the engines

Open **SPRT** and press **Select** beside *New engine*. Folders come first,
and the date on the right helps to find the latest build. Double-click a file,
or press Enter on it, to choose it; then do the same for *Base engine*, the
version to beat. [Choosing files](#choosing-files) has the keys and the
drives.

![Choosing an engine](img/picker.png)

### 2. Set the conditions

![The SPRT form, filled in](img/setup.png)

| Setting | Meaning |
|---|---|
| **No gain**, **Gain** | The two answers the test decides between, in normalised Elo. 0 and 5 suit a small improvement. Bounds further apart finish much sooner, but only detect larger differences |
| **Most games** | Stop here if there is still no answer |
| **Time control** | `1+0.01` is 1 second plus 0.01 a move. Also `40/10`, `movetime=0.1`, `nodes=20000` and `depth=8` |
| **Games at once** | Turn the dial or type a number; its ticks light up, each brighter than the last, as the number rises. The [Compute page](#compute-how-much-of-the-machine-to-use) sets how far it goes |
| **Opening book** | Both engines play each opening, once with each colour |
| **End decided games early** | Ends a game once both engines agree that it is drawn, or which side has won |
| **UCI options** | For both engines, as `Name=value, Name=value`. Options for only one engine go at the bottom. `Hash` and `Threads` come from the Compute page unless you give them here |
| **Time margin** | How far an engine may overrun its clock before it loses |
| **Opening order** | Another number gives another order; 0 keeps the book's own |

The run in these screenshots uses bounds of 0 and 40 and very fast games, so
that it finishes in about a minute. A real test of a small change needs
bounds closer together, and thousands of games.

### 3. Start

Press **Start**. Maui first checks both engines, then shows a board for each game
being played.

![Seven games at once](img/playing.png)

The engines and the opening book are named above the boards. Each board shows
the seconds left on both clocks, the last move, and a bar for
the evaluation by the engine that moved last. The
games are played in pairs: the same opening twice, with colours swapped.

**Stop** ends the games in progress. Finished pairs are kept, and you can resume
later. Closing the page stops the run in the same way.

## Watching a game

Click a board to enlarge it. It grows and shrinks with the window.

![One game, enlarged](img/board.png)

Beside the board are the moves. Below it, the chart has one line for each
engine: what it thought of the position each time it moved, in pawns. Above 0 is
better for White, whichever engine has White. Where the lines part, the engines
disagree.

The buttons above the board are **All boards**, which goes back, **Previous** and
**Next**, which go through the other games, and **Download PGN**. Once the game
has ended there is **Play it through** too.

## Reading the result

![A finished SPRT](img/result.png)

The **log likelihood ratio** (LLR) measures the evidence. Each pair of games
moves it up or down, and the test ends when it reaches a limit:

- **H1 accepted**: the results fit the *Gain* bound better. Keep the change.
- **H0 accepted**: the results fit the *No gain* bound better.

Here H0 was accepted after 116 games: the new build is not 40 normalised Elo
stronger at this time control. So few games say little more than that.

| Figure | Meaning |
|---|---|
| **Elo** | The estimated difference, with its 95% margin. An SPRT stops early, which biases this number, so trust the verdict more than the estimate |
| **Normalised Elo** | The difference relative to how much results vary; the bounds use this scale |
| **LOS** | The likelihood that the new engine is the stronger one |
| **Pairs scoring 0 to 2** | How many pairs gave the new engine each score |
| **Level pairs** | Pairs that ended 1-1, as a win and a loss or as two draws |
| **Engines** | Average depth, time a move and speed. A large difference in speed can explain a result |

## Going through the games

**Games of this run**, below the boards, lists the games of the run on the page,
newest first. While a run plays, they are added as they finish: after each game
in a match, and after each pair in an SPRT or SPSA. Choose an engine and a
result to see, for example, only the games it lost, or those that ended by a
fault such as running out of time. The list has up to 200 games at once.

Click a game to play it through.

![A saved game](img/replay.png)

The buttons above the board are, from the left, **All games**, which goes back to
the list, **Previous**, **Next** and **Download PGN**. Those under it are
**Start**, **Play**, **End**, **Back** and **Forward**.

- **Back** and **Forward**, or the left and right arrow keys, go one move at a
  time. **Start** and **End**, or the Home and End keys, go to either end.
- **Play** goes through the moves by itself, and becomes **Pause** while it does.
  Going to another move pauses it too.
- Click a move in the list to go to it.
- Under the board is what the engine said of its move: the score in pawns, where
  above 0 is better for White, the depth and the time.
- The chart has each engine's own scores through the whole game, numbered by
  move. The upright line marks the position on the board. Point at the chart to
  read the scores there, or click it to go to that move.
- **Previous** and **Next** go through the other games in the list.
- **Download PGN** saves this game for another program. An enlarged board has it
  too, also while its game is still being played. You choose the name, and a
  folder within the [download folder](#data-source-runs-books-and-downloads).

![Saving a game](img/save.png)

A board that is still on screen after a run has **Play it through** too, once it
is enlarged.

## Saved runs

Below the boards is every run saved so far. Click one to open it: its results
come back, and the form is filled in with its settings. Then you can:

- **Resume** a run that was stopped. Maui refuses if an engine or the book has
  changed since, because old and new games would not compare.
- **Save as PGN**, to look at them all in another program. They go in the
  download folder too.
- **Delete** a run and its games with the trash can. It asks once more first.

You can open a saved run while another one plays. **Back to it** returns to the
boards.

## SPSA: tuning parameters

SPSA moves all the parameters a little at random, plays the engine with the
changes one way against the engine with the changes the other way, and steps
towards the side that won. Over many iterations, the values drift towards better
ones.

![An SPSA being played](img/spsa.png)

Choose the engine and write one line for each parameter:

```
name, int or float, start, min, max, C_end, R_end
```

For example:

```
LMR_QUIET_SCALE, int, 430, 200, 700, 25, 0.002
RFP_MARGIN, int, 50, 20, 150, 6, 0.002
```

This is OpenBench's format, so a list made for it can be pasted as it is. Each
name must be a UCI option of the engine. Engines normally keep such numbers to
themselves, so most need a special build for tuning that offers them; Maui
checks this before the run starts and says which are missing.

| Value | Meaning |
|---|---|
| **C_end** | How far the value is moved for a trial at the end of the run: large enough to change how the engine plays |
| **R_end** | How fast the values learn. OpenBench's usual value is 0.002 |

**Iterations** is the number of steps and **Pairs in each** the pairs of games
behind each step.

The chart has a line for each parameter: how far it has moved from its start,
divided by its C_end, since their ranges may be very different. With more than
eight, it shows the eight that have moved most. Click a parameter under
**Values** to chart its own values, and click it again to go back. A line that
keeps going one way is learning something; one that wanders around its start is
not. At the end,
**Values to copy** has the tuned values in the same format.

Treat them as a suggestion. A run as short as the one pictured is mostly noise: use more
iterations, then **confirm the result with an SPRT**. **Test these values** sets
one up: the same engine on both sides, with the tuned values as *New* and the
values you started from as *Base*, under the same conditions. Check the bounds
and press **Start**.

## Match: gauntlets and round robins

A match plays a fixed number of games between two or more engines. Use it to
compare several builds at once, or to see where an engine stands among others.
To decide whether one change is an improvement, use an SPRT: it needs fewer
games.

Open **Match** and press **Add engines**. Double-click every engine you
want, in as many folders as you like: each is marked with a coloured bar, and
double-clicking it again takes the mark off. Then press **Choose** at the
bottom, which says how many are marked. Add the same file twice to compare two
settings of it.

![Choosing several engines](img/match-picker.png)

| Setting | Meaning |
|---|---|
| **Engines** | Click one to change its name or give it UCI options of its own. The trash can takes it out |
| **Format** | *Gauntlet*: engine number 1 plays each of the others. *Round robin*: everyone plays everyone. **Make it number 1** moves the chosen engine to the top |
| **Games for each pairing** | Rounded up to an even number, because each opening is played twice, with colours swapped. The total is shown below |

The other settings are the same as in an SPRT. All pairings play the same
openings and take turns, so a match that is stopped early is still fair.

![A finished round robin](img/match.png)

- **Standings** rank the engines by the share of their points they won, and change
  after every game. Elo counts finished pairs only. It is
  against all the opponents each engine met, taken together, with its 95%
  margin. When the margins are wider than the gaps, as in the picture, the order
  may be chance: play more games.
- **Cross table**, with three engines or more, has what each scored against each:
  5.5/10 is five and a half points from ten games.
- **Score** shows how those shares moved, from the second round on.
- **Head to head** has the result of each pairing, for the engine named first.

## Compute: how much of the machine to use

![The Compute page during a run](img/compute.png)

Open **Compute** from the home page. The settings are saved, and apply to the
next run:

- **Most games at once** is the top of the *Games at once* dial. It starts at
  half the number of logical processors, which on most machines is the number of
  cores.
- **Threads** and **Hash for each engine** are the UCI options of those names.

The panel's ⓘ adds them up under **Limits**: the most a run could use, not
what is in use now. Only one engine of a game thinks at a time, so a game needs
the threads of one engine but the hash of two. The panel warns when engines
would have to share cores: they then play slower, and may lose on time.

**Playing now** is the run being played: how many threads are thinking on this
machine, the games playing, how much of the run has finished, and the engines and
hash it has here. Maui works these out from the run's games and options; it does
not measure the processor. Below them is a row for each pair being played: where,
which of its two games, how many moves, and whether a game is on. Every pair has
an actor of its own, which plays both games and ends.

**Actors** shows what this machine's actors did in the last 20 seconds:

- **Timeline** has a lane for each actor (the run, its pairs, the pages
  and Maui's service), with the moments it ran, and messages as arrows between
  lanes.
- **Who messages whom** draws the actors with the messages each has sent the
  others.

Pairs played on other machines are not shown. Maui traces its actors only
while this page is open.

The tiles on this page and on **Data source** move and resize like those of a
run's page: drag one by its title, or by its bottom right corner. On every page,
a panel's ⓘ says what it shows.

## Data source: runs, books and downloads

![The Data source page](img/database.png)

Open **Data source** from the home page.

- **Data source** is what Maui works from now, and how much is in it: a DuckDB
  file, or a MongoDB database.
- **Change data source** moves to another DuckDB file, or to MongoDB, when nothing
  is playing. Choosing DuckDB goes back to Maui's own file at once; MongoDB is
  used once you press **Use MongoDB**. Maui remembers the choice. The MongoDB server is set where Maui
  starts, in `MAUI_MONGO_URI`.
- Opening books come from the data source too. With a DuckDB file, **Select**
  on a run's form takes any file. With MongoDB, the form lists the books in the
  database, and **Upload** puts another one there.
- **DuckDB** shows with a DuckDB file only. **Threads** and **Most memory** are how much
  of the machine it may use. They start low, at 2 and 1024 MB, to leave the rest
  to the engines. A change is saved, and used at once.
- **Downloads** is the folder that PGN files go in, on the machine that runs Maui.
  It starts as your own Downloads folder. When you save you can go into the
  folders in it and make new ones, but not go out of it. Maui asks before it
  replaces a file.

## Choosing files

Maui runs engines and reads books by their path on the machine that runs it, so
it has a file picker of its own rather than the browser's.

- **On the left** are the places to start from: your home folder, each drive,
  and network drives under **Network**, named by the share they are connected
  to. The arrow beside one opens its folders.
- **On the right** is the folder you are in. Folders come first, in colour.
  Only files that fit are shown: engines (`.exe`, `.cmd` and `.bat` on
  Windows; any file elsewhere), books (`.epd` and `.pgn`) or databases
  (`.duckdb` and `.db`). Names starting with a dot are left out.
- **Keys**, in the list, which has them when the picker opens: the arrows, Home, End, Page Up and
  Page Down move; Enter opens a folder or chooses a file; Backspace goes up;
  Escape cancels. Type the start of a name to jump to it; type the same letter
  again for the next name that starts with it.
- **The box at the top** takes a path: type or paste one and press Enter to go
  there, or to choose that file. **Filter** keeps only the names that contain
  what you type.
- The arrow and the house beside the box go up a folder and home. The picker
  opens in the folder of what is chosen now, else where it was last used.
- **Choosing a folder**, such as the download folder: go into it, then press
  **Choose this folder**.

On the hosted site, files on the server cannot be chosen.

## Playing on other machines

A run can use other machines too. Each one runs a **worker**, and their boards
appear beside the ones played here.

1. Write a long pass phrase, at least 16 characters, in a file called
   `maui.key`. Put it beside `maui.duckdb` on your own machine, and copy it to
   the Maui folder on the other one. Treat it as a password.
2. On the other machine, install Eta and Maui, put the engines in a folder, and
   start the worker:

   ```
   eta run -- worker --engines engines --listen 10.0.0.5:9100 --concurrency 8
   ```

3. On the Compute page, under **Configure compute**, type its address and how many games it may play, and
   press **Add**. The list says whether it is ready, or why it is not.

The next run uses every machine that is ready, as well as this one. From the
command line, give `--machine 10.0.0.5:9100=8`, once for each machine, with
`--concurrency 0` to play nothing here.

Good to know:

- **Engines are not copied.** The worker's folder, or a folder in it, must have
  the same files as yours; Maui compares their SHA-256 first. So both machines
  need the same operating system, and a processor that can run that build. The
  opening book is needed only on your machine.
- **Both games of a pair are played on one machine**, so a faster machine
  favours neither engine. It does search deeper in the same time, though, so
  use machines of similar speed, or `nodes=` in place of a clock.
- **If a machine is lost**, its unfinished pairs are played again elsewhere. It
  is used again from the next run. If Maui goes away, the workers stop their
  games and wait.
- **All machines need the same release of Eta.**

### Security

The pass phrase and the games travel without encryption, so workers listen only
to their own machine unless you say otherwise. To use another one, either:

- forward the port with SSH, and add it as `127.0.0.1:9100`:
  `ssh -L 9100:127.0.0.1:9100 10.0.0.5`; or
- use a private network such as WireGuard or Tailscale, and set
  `ETA_NODE_INSECURE=1` on both machines before starting Maui and the worker.

Never open the port to the internet. Someone with the pass phrase could send
false results. They could not choose which programs run: a worker starts only
engines from the folder you gave it.

## When something goes wrong

- **A mistake in the form** is explained under **Start** for a few seconds, and nothing
  starts.
- **A run that fails** says why, and keeps its finished games.
- **An engine that crashes, overruns its clock or plays an illegal move** loses
  that game and is restarted. These games are counted in a table under the
  results, *Engine faults in this run*. If there are many, fix the cause before
  trusting the result.
- **If both engines in a game stop at the same moment**, something outside Maui
  closed them. The pair is played again and nobody loses.
