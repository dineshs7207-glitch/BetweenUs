# Obsidian brain

Not part of the café site. Dinesh's own Obsidian, on their Hostinger server beside the other sites.

| Service | What it does |
|---|---|
| `obsidian` | Obsidian in the browser, behind a login |
| `couchdb` | What the Obsidian apps sync with, through the Self-hosted LiveSync plugin |
| `github` | `brain.py`: every 30 minutes, copies the code of every repo into the vault as linked notes |
| `setup` | Runs once per deploy: first settings, and downloads `brain.py` |

Deploy: paste `docker-compose.yml` into Hostinger's Docker Manager as the project `brain`, with the values from `.env.example`.

After changing `brain.py`: push it, then put the new commit and its `sha256sum` in `docker-compose.yml`, and deploy again. The setup stops if they don't match.

The notes live in the Docker volume `brain-vault`. Deleting the project in Hostinger deletes them.

Try it without a server: `GITHUB_OWNER=someone VAULT=./vault STATE_DIR=. python brain.py --once`
