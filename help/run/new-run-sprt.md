## SPRT: is the new engine better?

Plays the **new engine** against the **base engine**, in pairs of games: the same opening twice, colours swapped. After each pair the evidence, the log likelihood ratio, moves up or down, and the test ends when it reaches a limit:

- **H1 accepted**: the results fit the *Gain* bound better. Keep the change.
- **H0 accepted**: they fit the *No gain* bound better.

| Setting | Meaning |
|---|---|
| **No gain**, **Gain** | The two answers, in normalised Elo. 0 and 5 suit a small improvement; bounds further apart finish sooner but only find larger differences |
| **Most games** | Stop here if there is still no answer |
| **Time control** | `1+0.01` is 1 second plus 0.01 a move; also `40/10`, `movetime=0.1`, `nodes=20000`, `depth=8` |
| **Games at once** | The Compute page sets how far the dial goes |
| **UCI options** | As `Name=value, Name=value`. `Hash` and `Threads` come from the Compute page unless given here |
| **Time margin** | How far an engine may overrun its clock before it loses |
