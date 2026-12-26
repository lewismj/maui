## SPSA: tuning parameters

Moves all the parameters a little at random, plays the engine with the changes one way against the engine with the changes the other way, and steps towards the side that won. Over many iterations the values drift towards better ones.

One line for each parameter, in OpenBench's format:

```
name, int or float, start, min, max, C_end, R_end
```

| Value | Meaning |
|---|---|
| **C_end** | How far a value is moved for a trial at the end of the run |
| **R_end** | How fast the values learn; OpenBench's usual value is 0.002 |

Each name must be a UCI option of the engine; Maui checks before the run starts. **Iterations** is the number of steps, **Pairs in each** the pairs of games behind each step. Confirm the tuned values with an SPRT.
