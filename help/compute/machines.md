## Configure compute

Other machines to play on. Each runs a **worker**: start it there with

```
eta run -- worker --engines <folder>
```

then type its address and how many games it may play at once here, and press **Add**. The list says whether each is ready, or why not. The next run uses every machine that is ready, as well as this one.

Both machines need the same pass phrase, in a file called `maui.key`: here it goes beside the database.
