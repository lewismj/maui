# A guide to Maui

Maui answers two questions about a chess engine: **is this version better than
the last one?** (SPRT) and **which values should its parameters have?** (SPSA).
Both play many short games, and you can watch them.

To install Maui, see the [README](../README.md). Then start it:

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
- [Saved runs](#saved-runs)
- [SPSA: tuning parameters](#spsa-tuning-parameters)
- [When something goes wrong](#when-something-goes-wrong)

## SPRT: is the new engine better?

### 1. Choose the engines

Open **SPRT** and press **Choose...** beside *New engine*. Folders come first,
and the date on the right helps to find the latest build. Click a file to choose
it, then do the same for *Base engine*, the version to beat.

![Choosing an engine](img/picker.png)

### 2. Set the conditions

![The SPRT form, filled in](img/setup.png)

| Setting | Meaning |
|---|---|
| **No gain**, **Gain** | The two answers the test decides between, in normalised Elo. 0 and 5 suit a small improvement. Bounds further apart finish much sooner, but only detect larger differences |
| **Most games** | Stop here if there is still no answer |
| **Time control** | `1+0.01` is 1 second plus 0.01 a move. Also `40/10`, `movetime=0.1`, `nodes=20000` and `depth=8` |
| **Games at once** | Keep this below the number of physical cores, or the engines slow each other down |
| **Opening book** | Both engines play each opening, once with each colour |
| **End decided games early** | Ends a game once both engines agree that it is won or drawn |
| **UCI options** | For both engines, such as `Hash=16, Threads=1`. Options for only one engine go at the bottom |
| **Time margin** | How far an engine may overrun its clock before it loses |
| **Opening order** | Another number gives another order; 0 keeps the book's own |

The run in these screenshots uses bounds of 0 and 40 and very fast games, so
that it finishes in under two minutes. A real test of a small change needs
bounds closer together, and thousands of games.

### 3. Start

Press **Start**. Maui first checks both engines, then shows a board for each game
being played.

![Seven games at once](img/playing.png)

Each board shows both clocks, the last move, and a bar for the evaluation. The
games are played in pairs: the same opening twice, with colours swapped.

**Stop** ends the games in progress. Finished pairs are kept, and you can resume
later. Closing the page stops the run in the same way.

## Watching a game

Click a board to enlarge it.

![One game, enlarged](img/board.png)

Beside the board are the moves, and below it the evaluation after each move, in
pawns, from White's side. **Previous** and **Next** go through the other games;
**All boards** goes back.

## Reading the result

![A finished SPRT](img/result.png)

The **log likelihood ratio** (LLR) measures the evidence. Each pair of games
moves it up or down, and the test ends when it reaches a limit:

- **H1 accepted**: the results fit the *Gain* bound better. Keep the change.
- **H0 accepted**: the results fit the *No gain* bound better.

Here H0 was accepted after 402 games: the new build is not 40 normalised Elo
stronger at this time control. That does not show that the two are equal.

| Figure | Meaning |
|---|---|
| **Elo** | The estimated difference, with its 95% margin. An SPRT stops early, which biases this number, so trust the verdict more than the estimate |
| **Normalised Elo** | The difference relative to how much results vary; the bounds use this scale |
| **LOS** | The likelihood that the new engine is the stronger one |
| **Pairs scoring 0 to 2** | How many pairs gave the new engine each score |
| **Level pairs** | Pairs that ended 1-1, as a win and a loss or as two draws |
| **Engines** | Average depth, time a move and speed. A large difference in speed can explain a result |

## Saved runs

Below the boards is every run saved so far. Click one to open it: its results
come back, and the form is filled in with its settings. Then you can:

- **Resume** a run that was stopped. Maui refuses if an engine or the book has
  changed since, because old and new games would not compare.
- **Save games as PGN**, to look at them in another program.
- **Delete** a run and its games with the trash can. It asks once more first.

Saved runs can be opened when nothing is playing.

## SPSA: tuning parameters

SPSA moves all the parameters a little at random, plays the engine with the
changes one way against the engine with the changes the other way, and steps
towards the side that won. Over many iterations, the values drift towards better
ones.

![A finished SPSA](img/spsa.png)

Choose the engine and write one line for each parameter:

```
name, int or float, start, min, max, C_end, R_end
```

For example, `Move Overhead, int, 60, 0, 90, 15, 0.1`. The name must be a UCI
option of the engine.

| Value | Meaning |
|---|---|
| **C_end** | How far the value is moved for a trial at the end of the run: large enough to change how the engine plays |
| **R_end** | How fast the values learn. OpenBench's usual value is 0.002; this example uses much more, because the run is so short |

**Iterations** is the number of steps and **Pairs in each** the pairs of games
behind each step.

The chart shows how far each parameter has moved from its start. At the end,
**Values to copy** has the tuned values in the same format.

Treat them as a suggestion. A run as short as this one is mostly noise: use more
iterations, then **confirm the result with an SPRT**. Choose the same engine as
*New* and *Base*, and put the tuned values in *Options for the new engine only*.

## When something goes wrong

- **A mistake in the form** is explained under it for a few seconds, and nothing
  starts.
- **A run that fails** says why, and keeps its finished games.
- **An engine that crashes, overruns its clock or plays an illegal move** loses
  that game and is restarted. These games are counted in a table under the
  results, *Engine faults in this run*. If there are many, fix the cause before
  trusting the result.
- **If both engines in a game stop at the same moment**, something outside Maui
  closed them. The pair is played again and nobody loses.
