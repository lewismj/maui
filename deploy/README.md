# Running Maui as a hosted service

How it fits together, and why, is in `docs/plan/hosting_plan.md`.

- **Caddy** is the only part facing the internet: `Caddyfile`.
- **oauth2-proxy** does the GitHub sign-in: `oauth2-proxy.cfg`.
- **Maui** listens on 127.0.0.1 only.
- **MongoDB** gets its collections and indexes from Maui's own setup, which runs
  at every start.

## First time

1. Copy `linux/maui.env.example` or `windows/maui.env.example` to `maui.env`
   beside it, and fill it in:
   - where Maui's code and data are;
   - its port;
   - the MongoDB connection string, with the user name and password of an
     account that may create collections and indexes, and the database name
     (default `maui`).

   The file holds that password, so only Maui's account and admins should be
   able to read it.
2. Set `MAUI_SIGN_IN_URL` to the signed-in site's address (`MAUI_SITE` in
   the Caddyfile): the Sign in card sends people there, to GitHub.
3. Start Maui. The first start with no admins makes one, `admin`, and
   writes its password to `MAUI_DATA/initial-admin-password`. Sign in with it
   on the Sign in page (the Admin box), then name your own admins and delete
   that file. To name an admin, or give one a new password, the script asks
   for it twice, at least 12 characters, and does not show it:
   - Linux: `./create-admin.sh NAME`
   - Windows: `.\create-admin.ps1 NAME`

   An admin signs in with that name and password on the Sign in page. If the
   name is also their GitHub name, they may sign in with GitHub instead, and
   Compute, Database and Users then ask for the password.

## Every day

| | Linux | Windows |
|---|---|---|
| Start | `./start.sh` | `.\start.ps1` |
| Stop | `./stop.sh` | `.\stop.ps1` |
| Admin, or a new password | `./create-admin.sh NAME` | `.\create-admin.ps1 NAME` |

**Start** does three things:

1. It makes the MongoDB database ready: `sprt`, `spsa`, `tournament`, `users`
   and `configuration`, with their indexes. It is safe to repeat: what is there
   already is kept.
2. It starts Maui in the background.
3. It writes Maui's token to `MAUI_DATA/token`. Caddy needs it as
   `MAUI_TOKEN`. It stays the same from one start to the next.

The log is `MAUI_DATA/maui.log`.

**Stop** ends Maui. Runs being played stop where they are, and carry on at
the next start.

**Create-admin** works while Maui runs, and takes effect at once.

On Linux, `linux/maui.service` runs the same start script under systemd:
`sudo systemctl enable --now maui`.

The MongoDB setup can also be run alone: `MAUI_MONGO_URI=... eta run -- setup
[--mongo-db maui]`. The connection string is read from the environment, never
from the command line, where any user of the machine could see it.

## Opening books

Runs choose their book from the Books page, by name. Admins add books there,
up to 1 MB each. A bigger book is copied by hand into `MAUI_DATA/books`, the
books folder beside the database, and is listed the same way.

## Not yet

Runs, settings and people are still kept in DuckDB, in `MAUI_DATA/maui.duckdb`.
MongoDB is made ready, but Maui does not use it yet: moving the store to
MongoDB is the next step.
