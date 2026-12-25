# Obsidian brain

Not part of the café site. Dinesh's own Obsidian, on their Hostinger server beside the other sites.

| Service | What it does |
|---|---|
| `obsidian` | Obsidian in the browser, behind a login |
| `couchdb` | What the Obsidian apps sync with, through the Self-hosted LiveSync plugin |
| `github` | `brain.py`: every 30 minutes, copies the code of every repo into the vault as linked notes. Every minute, sorts what was dropped in Media |
| `setup` | Runs once per deploy: first settings, and downloads `brain.py` |

Deploy: paste `docker-compose.yml` into Hostinger's Docker Manager as the project `brain`, with the values from `.env.example`.

After changing `brain.py`: push it, then put the new commit and its `sha256sum` in `docker-compose.yml`, and deploy again. The setup stops if they don't match.

To change the first settings (folders, map colours): change them in `setup` and raise `LAYOUT`, or they are left as they are in the vault.

`passwords.yml` is the password app (Vaultwarden), a project of its own called `passwords`. Set `PASSWORDS_HOST` and a long random `ADMIN_TOKEN`. Sign-up is closed: invite an email at `/admin`, then create the account with it.

Every note has the properties `type`, `summary` and `up`. `Index.base` in the vault shows them as tables.

The notes live in the Docker volume `brain-vault`. Deleting the project in Hostinger deletes them.

Try it without a server: `GITHUB_OWNER=someone VAULT=./vault STATE_DIR=. python brain.py --once`
