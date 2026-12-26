## Reading the result

The **LLR** (log likelihood ratio) is the evidence: the test ends when it reaches either limit.

| Figure | Meaning |
|---|---|
| **Elo** | The estimated difference, with its 95% margin. An SPRT stops early, which biases it: trust the verdict more than the estimate |
| **Normalised Elo** | The difference relative to how much results vary; the bounds use this scale |
| **LOS** | The likelihood that the new engine is the stronger |
| **Pairs scoring 0 to 2** | How many pairs gave the new engine each score, in half points |
| **Level pairs** | Pairs that ended 1-1, as a win and a loss or as two draws |
