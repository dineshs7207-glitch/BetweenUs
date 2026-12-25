"""Keeps every GitHub repo of one owner mirrored in an Obsidian vault as linked notes.

Each source file becomes a note (Code/<repo>/<path>.md) with the full code in it, linked to its
folder, the files it imports and its language, so the code shows up in search and in the graph.
Code/ is a mirror: edits there are overwritten.

It also tidies Media/: a file dropped there moves to Images, Videos, Songs or Files, and each of those
gets a list of what is in it. Links keep working, because Obsidian finds a file by its name.
"""
import io, json, os, posixpath, re, shutil, sys, tarfile, time, urllib.error, urllib.request

OWNER = os.environ["GITHUB_OWNER"]
TOKEN = os.environ.get("GITHUB_TOKEN", "").strip()
API = os.environ.get("GITHUB_API", "https://api.github.com")
VAULT = os.environ.get("VAULT", "/vault")
EVERY = int(os.environ.get("SYNC_MINUTES", "30")) * 60
CODE = os.path.join(VAULT, "Code")
STATE = os.path.join(os.environ.get("STATE_DIR", "/app"), "state.json")
FORMAT = 2  # raise it to rewrite every repo on the next run
MAX = 300_000  # bytes; bigger text files are generated or data

LANG = dict(ts="TypeScript", tsx="TypeScript", js="JavaScript", jsx="JavaScript", mjs="JavaScript",
            cjs="JavaScript", py="Python", ipynb="Jupyter", sql="SQL", css="CSS", scss="CSS", html="HTML",
            sh="Shell", command="Shell", ps1="PowerShell", bat="Batch", cmd="Batch", json="JSON",
            yml="YAML", yaml="YAML", toml="TOML", java="Java", kt="Kotlin", swift="Swift", go="Go",
            rs="Rust", c="C", h="C", cpp="C++", cs="C#", rb="Ruby", php="PHP", prisma="Prisma",
            graphql="GraphQL", txt="Text", csv="CSV", xml="XML", dockerfile="Docker", tf="Terraform")
SKIP_DIRS = {"node_modules", ".git", "dist", "build", ".next", "out", "vendor", "__pycache__", ".venv",
             "venv", "coverage", ".expo", ".turbo"}
SKIP_FILES = re.compile(r"(^|/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lock|uv\.lock|"
                        r"poetry\.lock|deno\.lock|\.DS_Store)$|\.min\.(js|css)$|\.map$")
SECRET = re.compile(r"(^|/)(\.env(\.(?!example|sample|template)[^/]*)?|[^/]*\.(pem|key|p12|pfx|keystore|jks)|"
                    r"id_(rsa|ed25519|ecdsa)|\.npmrc|\.netrc|credentials\.json)$", re.I)
SECRET_VALUE = re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----|"
                          r"\b(?:gh[pousr]_|github_pat_|sk-|sk_live_|sb_secret_|AKIA|AIza|xox[abp]-)[\w-]{16,}")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "obsidian-brain",
                                               "Accept": "application/vnd.github+json"})
    if TOKEN:
        # Not sent on to the download host GitHub redirects to.
        req.add_unredirected_header("Authorization", "Bearer " + TOKEN)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def api(path):
    return json.loads(get(API + path))


def repos():
    path = "/user/repos?affiliation=owner&" if TOKEN else f"/users/{OWNER}/repos?"
    found, page = [], 1
    while True:
        got = api(f"{path}per_page=100&page={page}")
        found += [r for r in got if r["owner"]["login"].lower() == OWNER.lower()]
        if len(got) < 100:
            return found
        page += 1


def safe(path):
    """Characters that Obsidian links or phones can't have in a name ([slug].tsx), and the leading dot that Obsidian hides."""
    path = re.sub(r"(^|/)\.", r"\1_.", path)
    return re.sub(r'[\[\]#^|\\:*?"<>]', lambda m: {"[": "(", "]": ")"}.get(m[0], "-"), path)


def write(path, text):
    data = text.encode("utf-8", "replace")
    try:
        with open(path, "rb") as f:
            if f.read() == data:
                return
    except OSError:
        pass
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + ".tmp", "wb") as f:
        f.write(data)
    os.replace(path + ".tmp", path)


def language(path):
    name = path.rsplit("/", 1)[-1].lower()
    return LANG.get("dockerfile" if name.startswith("dockerfile") else name.rsplit(".", 1)[-1])


def props(**fields):
    """The note's properties. Every note in the vault has type, summary and up; see Index.base."""
    return "\n".join(["---", *(f"{k}: {json.dumps(v, ensure_ascii=False)}" for k, v in fields.items() if v not in (None, "", [])), "---"])


def summary(path, text):
    """What a file says about itself: the first sentence of a document, or of the comment at the top of code."""
    if path.lower().endswith((".md", ".mdx")):
        text = re.sub(r"\A---\n[\s\S]*?\n---\n|```[\s\S]*?```|<!--[\s\S]*?-->|<[^>\n]+>", "", text)
        text = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", text)
        text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
        first = next((b for b in re.split(r"\n\s*\n", text) if re.match(r"\s*[*_`]*\w", b) and len(b.split()) > 3), "")
        first = re.sub(r"[*_`]", "", first)
    else:
        top = re.match(r"""(?:#!.*\n|\s+|['"]use \w+['"];?)*(/\*[\s\S]*?\*/|<!--[\s\S]*?-->|\"{3}[\s\S]*?\"{3}|"""
                       r"""'{3}[\s\S]*?'{3}|(?:[ \t]*(?://|\#|--).*\n?)+)""", text)
        first = "\n".join(re.sub(r"""^[\s/*#<!"'-]+|[\s*/>"'-]+$""", "", l) for l in top[1].split("\n")) if top else ""
        first = re.sub(r"[-=#*]{4,}|^https?://\S+$", "", first, flags=re.M).strip().split("\n\n")[0]
        if re.match(r"(eslint|prettier|ts-|include|define|region)", first):
            first = ""
    first = re.split(r"(?<=[.!?])\s+(?=[A-Z])", " ".join(first.split()))[0]
    return first if len(first) <= 200 else first[:197].rsplit(" ", 1)[0] + "..."


def imports(path, text, files):
    """Files of the same repo that this one uses."""
    here, found = posixpath.dirname(path), []
    if re.search(r"\.(tsx?|jsx?|mjs|cjs)$", path):
        tries = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".json", "/index.ts", "/index.tsx", "/index.js"]
        for m in re.findall(r"""(?:from|import|require\()\s*\(?['"]([^'"\n]+)['"]""", text):
            if m.startswith("."):
                roots = [posixpath.join(here, m)]
            elif m.startswith("@/"):
                parts = here.split("/")
                roots = [posixpath.join(*parts[:i], s, m[2:]) for i in range(len(parts), -1, -1) for s in ("", "src")]
            else:
                continue
            for root in roots:
                root = posixpath.normpath(root)
                hit = next((root + t for t in tries if root + t in files), None)
                hit = hit or next((re.sub(r"\.js$", t, root) for t in (".ts", ".tsx")
                                   if re.sub(r"\.js$", t, root) in files), None)
                if hit:
                    found.append(hit)
                    break
    elif path.endswith(".py"):
        for a, b in re.findall(r"^\s*(?:from\s+(\.*[\w.]*)\s+import|import\s+([\w.]+))", text, re.M):
            mod = (a or b).lstrip(".").replace(".", "/")
            for base in (here, ""):
                hit = next((posixpath.join(base, mod + t) for t in (".py", "/__init__.py")
                            if mod and posixpath.join(base, mod + t) in files), None)
                if hit:
                    found.append(hit)
                    break
    return [f for f in dict.fromkeys(found) if f != path]


def notebook(text):
    out = []
    for cell in json.loads(text).get("cells", []):
        src = "".join(cell.get("source", []))
        out.append(src if cell.get("cell_type") == "markdown" else fence(src, "python"))
    return "\n\n".join(out)


def fence(text, lang):
    ticks = "`" * max(3, 1 + max((len(t) for t in re.findall(r"`+", text)), default=0))
    return f"{ticks}{lang}\n{text.rstrip()}\n{ticks}"


def link(target, label):
    return f"[[{target}|{re.sub(r'[|]', '-', label).replace('[', '(').replace(']', ')')}]]"


def mirror(repo):
    name, branch = repo["name"], repo["default_branch"]
    base = f"Code/{safe(name)}"
    hub = f"{base}/{safe(name)} (repo)"
    files, left_out = {}, []
    with tarfile.open(fileobj=io.BytesIO(get(f"{API}/repos/{OWNER}/{name}/tarball/{branch}"))) as tar:
        for m in tar:
            if not m.isfile() or "/" not in m.name:
                continue
            path = m.name.split("/", 1)[1]
            if SKIP_DIRS & set(path.split("/")[:-1]) or SKIP_FILES.search(path):
                continue
            if SECRET.search(path):
                left_out.append((path, "may hold secrets"))
                continue
            data = tar.extractfile(m).read() if m.size <= MAX else None
            if data is None or b"\0" in data[:8000]:
                left_out.append((path, f"{m.size // 1024 + 1} KB"))
                continue
            text = SECRET_VALUE.sub("[secret removed]", data.decode("utf-8", "replace"))
            if len(text) > 20_000 and len(text) / (text.count("\n") + 1) > 400:
                left_out.append((path, "generated"))
                continue
            files[path] = text

    want, folders = {}, {}
    note = lambda p: f"{base}/{safe(p)}"
    folder = lambda d: hub if d == "" else f"{base}/{safe(d)}/{safe(posixpath.basename(d))} (folder)"
    for path, text in files.items():
        d = posixpath.dirname(path)
        folders.setdefault(d, []).append(path)
        while d:
            up = posixpath.dirname(d)
            folders.setdefault(up, [])
            if d + "/" not in folders[up]:
                folders[up].append(d + "/")
            d = up
        parent = link(folder(posixpath.dirname(path)), posixpath.dirname(path) or name)
        up = f"Up: {parent}"
        url = f"https://github.com/{OWNER}/{name}/blob/{branch}/{urllib.request.quote(path)}"
        if path.lower().endswith((".md", ".mdx")):
            target = safe(re.sub(r"\.mdx?$", "", path, flags=re.I))
            top = "" if text.startswith("---\n") else props(
                type="document", summary=summary(path, text), up=parent, repo=name, path=path) + "\n"
            want[f"{base}/{target}.md"] = f"{top}{text.rstrip()}\n\n---\n{up} · [GitHub]({url})\n"
            continue
        lang = language(path)
        try:
            body = notebook(text) if path.endswith(".ipynb") else fence(text, path.rsplit(".", 1)[-1])
        except ValueError:
            body = fence(text, "json")
        uses = imports(path, text, files)
        lines = [props(type="code", summary=summary(path, text), up=parent, repo=name, path=path, language=lang,
                       lines=text.count("\n") + 1), f"{up} · [GitHub]({url})"]
        if uses:
            lines.append("Uses: " + ", ".join(link(note(u), posixpath.basename(u)) for u in uses))
        want[note(path) + ".md"] = "\n".join(lines) + "\n\n" + body + "\n"

    def listing(d):
        out = []
        for p in sorted(folders.get(d, []), key=lambda p: (not p.endswith("/"), p.lower())):
            if p.endswith("/"):
                out.append(f"- {link(folder(p[:-1]), posixpath.basename(p[:-1]) + '/')}")
            else:
                target = re.sub(r"\.mdx?$", "", p, flags=re.I)
                out.append(f"- {link(note(target), posixpath.basename(p))}")
        return "\n".join(out)

    for d in folders:
        if d:
            up = posixpath.dirname(d)
            want[folder(d) + ".md"] = (props(type="folder", up=link(folder(up), up or name), repo=name, path=d) +
                                       f"\nUp: {link(folder(up), up or name)}\n\n{listing(d)}\n")
    try:
        commits = api(f"/repos/{OWNER}/{name}/commits?per_page=100")
    except urllib.error.HTTPError:
        commits = []
    days = {}
    for c in commits:
        first, _, rest = c["commit"]["message"].partition("\n")
        days.setdefault(c["commit"]["author"]["date"][:10], []).append((first, rest, c["html_url"]))
    if days:
        text = props(type="history", summary=f"What changed in {name}", up=link(hub, name), repo=name) + f"\nThe last {len(commits)} commits of {link(hub, name)}.\n"
        for day, items in days.items():
            text += f"\n## {day}\n"
            for first, rest, url in items:
                text += f"- {first.replace('[[', '[ [')} ([commit]({url}))\n"
        want[f"{base}/{safe(name)} (history).md"] = text

    langs = sorted({language(p) for p in files if language(p)})
    readme = next((p for p in files if p.lower() == "readme.md"), None)
    about = repo.get("description") or (summary(readme, files[readme]) if readme else "")
    text = [props(type="repo", summary=about, up="[[Projects]]", languages=langs, files=len(files), private=repo["private"],
                  last_push=repo["pushed_at"][:10], github=repo["html_url"]), f"# {name}", repo.get("description") or "", "",
            f"Part of [[Projects]]. Written in {', '.join(f'[[{x}]]' for x in langs) or 'plain text'}.", ""]
    if readme:
        text.append(f"Start with {link(note(readme[:-3]), 'the README')}.")
    if days:
        text.append(f"What changed: {link(f'{base}/{safe(name)} (history)', 'history')}.")
    text += ["", "## Files", listing("")]
    if left_out:
        text += ["", "## Only on GitHub", "Pictures, films, big or generated files, and anything that may hold a secret."]
        text += [f"- `{p}` ({why})" for p, why in sorted(left_out)[:300]]
        if len(left_out) > 300:
            text.append(f"- and {len(left_out) - 300} more")
    want[hub + ".md"] = "\n".join(text) + "\n"
    save(base, want)
    return len(files), days


def save(base, want):
    for path, text in want.items():
        write(os.path.join(VAULT, path), text)
    keep = {os.path.join(VAULT, p) for p in want}
    for root, _, names in os.walk(os.path.join(VAULT, base), topdown=False):
        for n in names:
            if os.path.join(root, n) not in keep:
                os.remove(os.path.join(root, n))
        if not os.listdir(root):
            os.rmdir(root)


def fork(repo):
    """Someone else's code: one note with a link, not a copy."""
    name, parent = safe(repo["name"]), api(f"/repos/{OWNER}/{repo['name']}").get("parent") or {}
    save(f"Code/{name}", {f"Code/{name}/{name} (repo).md":
         props(type="fork", summary=repo.get("description"), up="[[Projects]]", last_push=repo["pushed_at"][:10],
               github=repo["html_url"]) + f"\n# {repo['name']}\n"
         f"{repo.get('description') or ''}\n\nPart of [[Projects]]. My fork of "
         f"[{parent.get('full_name', 'another project')}]({parent.get('html_url', repo['html_url'])}).\n"})
    return 0, {}


MEDIA = dict(Images="png jpg jpeg webp gif svg avif bmp heic", Videos="mp4 mov webm mkv ogv m4v avi",
             Songs="mp3 m4a wav flac ogg opus aac 3gp")


def tidy():
    top = os.path.join(VAULT, "Media")
    if not os.path.isdir(top):
        return
    kinds = {e: k for k, v in MEDIA.items() for e in v.split()}
    for n in os.listdir(top):
        old, ext = os.path.join(top, n), n.rsplit(".", 1)[-1].lower()
        # A minute old at least: it may still be uploading.
        if n.startswith(".") or ext == "md" or not os.path.isfile(old) or time.time() - os.path.getmtime(old) < 60:
            continue
        new = os.path.join(top, kinds.get(ext, "Files"), n)
        os.makedirs(os.path.dirname(new), exist_ok=True)
        if not os.path.exists(new):
            os.rename(old, new)
    for kind in [*MEDIA, "Files"]:
        folder = os.path.join(top, kind)
        os.makedirs(folder, exist_ok=True)
        names = sorted((n for n in os.listdir(folder) if n[0] != "." and not n.endswith((".md", ".tmp"))), key=str.lower)
        write(os.path.join(folder, f"{kind}.md"), props(type="hub", summary=f"The {kind.lower()} I saved", up="[[Media]]") + "\nPart of [[Media]]. This list writes itself.\n\n"
              + ("\n".join(f"- [[{n}]]" for n in names) or "Nothing here yet.") + "\n")


def run():
    try:
        with open(STATE) as f:
            state = json.load(f)
    except (OSError, ValueError):
        state = {}
    found, failed = repos(), []
    for repo in found:
        key, old = str(repo["id"]), state.get(str(repo["id"]), {})
        if old.get("pushed") == repo["pushed_at"] and old.get("format") == FORMAT and old.get("name") == repo["name"]:
            continue
        try:
            count, days = (fork if repo["fork"] else mirror)(repo)
        except urllib.error.HTTPError as e:
            if e.code not in (404, 409):  # an empty repo has nothing to copy yet
                failed.append(repo["name"])
                print(repo["name"], "failed:", e, flush=True)
                continue
            count, days = 0, {}
        if old.get("name", repo["name"]) != repo["name"]:
            shutil.rmtree(os.path.join(CODE, safe(old["name"])), ignore_errors=True)
        state[key] = dict(name=repo["name"], pushed=repo["pushed_at"], format=FORMAT, files=count, private=repo["private"],
                          fork=repo["fork"], days={d: [i[0] for i in v] for d, v in days.items()})
        print(repo["name"], count, "files", flush=True)
        write(STATE, json.dumps(state))
    # Without a token the private ones can't be seen; what is already here stays.
    rows = sorted(state.values(), key=lambda r: r["pushed"], reverse=True)
    text = [props(type="hub", summary="All my code, newest work first", up="[[Home]]"), "Every repo, newest work first. Written by the sync, so edits here are lost.", ""]
    text += [f"- {r['pushed'][:10]} {link('Code/' + safe(r['name']) + '/' + safe(r['name']) + ' (repo)', r['name'])}"
             + (" (fork)" if r["fork"] else f", {r['files']} files") + (", private" if r["private"] else "") for r in rows]
    if not TOKEN:
        text += ["", "> [!warning] Private repos are missing", "> Add `GITHUB_TOKEN` to the project's environment. See [[How this brain works]]."]
    write(os.path.join(CODE, "All repos.md"), "\n".join(text) + "\n")
    log = {}
    for r in rows:
        for day, items in r.get("days", {}).items():
            log.setdefault(day, []).append((r["name"], items))
    text = [props(type="hub", summary="What I built each day", up="[[Home]]"), "What I built, day by day, from my commits. Written by the sync.", ""]
    for day in sorted(log, reverse=True):
        text.append(f"## {day}")
        for name, items in log[day]:
            text.append(f"- {link('Code/' + safe(name) + '/' + safe(name) + ' (repo)', name)}")
            text += [f"    - {i.replace('[[', '[ [')}" for i in items]
    write(os.path.join(CODE, "Work log.md"), "\n".join(text) + "\n")
    print(time.strftime("%F %T"), len(found), "repos seen", "failed: " + ", ".join(failed) if failed else "ok", flush=True)


if __name__ == "__main__":
    last = None
    while True:
        for job in (tidy, run):
            if job is run and last is not None and time.monotonic() - last < EVERY:
                continue
            try:
                job()
            except Exception as e:  # keep going: the network or GitHub may be back next time
                print(job.__name__, "failed:", repr(e), flush=True)
                if "--once" in sys.argv:
                    raise
            if job is run:
                last = time.monotonic()
        if "--once" in sys.argv:
            break
        time.sleep(60)
