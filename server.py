"""Local-only TopSight LaTeX v0.5.1. Requires macOS, Python 3.9+, MacTeX."""
import base64, concurrent.futures, hashlib, io, json, os, re, resource, http.client
import secrets, signal, stat, subprocess, sys, tempfile, threading, time
import unicodedata, urllib.parse, zipfile
from collections import OrderedDict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parent
import importlib.util


def load_gateway():
    spec = importlib.util.spec_from_file_location("ts_assistant", ROOT / "assistant.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


assistant = load_gateway()

PREFIX = "/" + secrets.token_urlsafe(24) + "/"
LIMIT = 32 * 1024**2
MAX_ENTRIES = 450
TEXT = {
    ".tex",
    ".bib",
    ".sty",
    ".cls",
    ".bst",
    ".bbx",
    ".cbx",
    ".lbx",
    ".clo",
    ".def",
    ".csv",
    ".dat",
    ".txt",
    ".tikz",
    ".pgf",
    ".ltx",
    ".bbl",
    ".cfg",
    ".tikzstyle",
    ".md",
    ".json",
}
BINARY = {".png", ".jpg", ".jpeg", ".pdf", ".otf", ".ttf", ".eps", ".svg"}
IGNORE = {
    ".aux",
    ".out",
    ".toc",
    ".snm",
    ".nav",
    ".fls",
    ".log",
    ".gz",
    ".fdb_latexmk",
    ".blg",
    ".vrb",
    ".synctex",
}
TEXBIN = "/Library/TeX/texbin"
CACHE = OrderedDict()
SLOTS = threading.BoundedSemaphore(2)
CACHE_LOCK = threading.Lock()


class Problem(Exception):
    def __init__(self, key, detail="", line=0, file=""):
        self.data = dict(error=key, detail=detail, line=line, file=file)


def clean_name(raw):
    name = unicodedata.normalize("NFC", raw)
    if (
        not name
        or len(name) > 280
        or len(name.split("/")) > 12
        or any(x in ("", ".", "..") or x.startswith(".") for x in name.split("/"))
        or re.search(r'[\x00-\x1f\x7f\\:*?"<>|]', name)
        or name.startswith("/")
        or any(
            x.casefold().startswith("ts-result.")
            or x.lower() in ("texmf.cnf", "latexmkrc")
            for x in name.split("/")
        )
    ):
        raise Problem("path")
    return name


def decode(raw):
    for fmt in ("utf-8-sig", "gb18030"):
        try:
            s = raw.decode(fmt)
            if "\0" in s:
                break
            return s
        except UnicodeDecodeError:
            pass
    raise Problem("encoding")


def unpack(raw, requested="", importing=False):
    files = {}
    names = set()
    total = 0
    ignored = []
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            if len(z.infolist()) > MAX_ENTRIES * 2:
                raise Problem("limit")
            for info in z.infolist():
                if info.is_dir():
                    continue
                name = info.filename
                if any(
                    c == "__MACOSX"
                    or c == ".git"
                    or c in (".DS_Store", ".gitignore", ".latexmkrc")
                    or c.startswith("._")
                    for c in name.split("/")
                ):
                    continue
                if info.flag_bits & 1 or stat.S_IFMT(info.external_attr >> 16) not in (
                    0,
                    stat.S_IFREG,
                ):
                    raise Problem("path")
                if not info.flag_bits & 2048 and not name.isascii():
                    for codec in ["utf8", "gb18030"]:
                        try:
                            name = name.encode("cp437").decode(codec)
                            break
                        except UnicodeError:
                            pass
                name = clean_name(name)
                ext = PurePosixPath(name).suffix.lower()
                if ext in IGNORE:
                    continue
                if ext not in TEXT | BINARY:
                    if not importing:
                        raise Problem("unsupported", name)
                    ignored.append(name)
                    continue
                if name.casefold() in names:
                    raise Problem("duplicate", name)
                names.add(name.casefold())
                total += info.file_size
                if (
                    len(files) >= MAX_ENTRIES
                    or total > LIMIT
                    or (ext in TEXT and info.file_size > 2500000)
                ):
                    raise Problem("limit")
                data = z.read(info)
                if ext in TEXT:
                    data = decode(data).encode("utf-8")
                files[name] = data
    except (
        zipfile.BadZipFile,
        RuntimeError,
        UnicodeError,
        ValueError,
        NotImplementedError,
        EOFError,
    ):
        raise Problem("archive")
    for f in files:
        if any(str(parent).casefold() in names for parent in PurePosixPath(f).parents):
            raise Problem("duplicate", f)
    # Remove only a wrapper that encloses every file in the archive.
    if importing:
        while (
            files
            and all("/" in n for n in files)
            and len({n.split("/")[0] for n in files}) == 1
        ):
            files = {n.split("/", 1)[1]: d for n, d in files.items()}
    tex = [n for n in files if n.lower().endswith(".tex")]
    if not tex:
        raise Problem("noTex")
    if requested:
        if requested not in tex:
            raise Problem("noTex")
        main = requested
    else:

        def rank(n):
            has_class = (
                re.search(rb"(?m)^[ \t]*\\documentclass\b", files[n]) is not None
            )
            return (
                not has_class,
                PurePosixPath(n).name.lower() != "main.tex",
                n.count("/"),
                n,
            )

        main = min(tex, key=rank)
    return main, files, ignored


def import_project(blob):
    main, files, ignored = unpack(blob, importing=True)
    items = []
    for n, v in files.items():
        binary = PurePosixPath(n).suffix.lower() in BINARY
        items.append(
            dict(
                name=n,
                binary=binary,
                data=base64.b64encode(v).decode() if binary else v.decode("utf-8"),
            )
        )
    return dict(main=main, files=items, ignored=ignored)


def limits():
    resource.setrlimit(resource.RLIMIT_FSIZE, (64 * 1024**2, 64 * 1024**2))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))


def engine_error(text, main, files):
    matched = re.findall(
        r"(?m)^(?:\./)?([^:\n]+?\.(?:tex|sty|cls|tikz)):(\d+):\s*([^\n]*)", text
    )
    line = 0
    file = main
    if matched:
        path, num, msg = matched[0]
        if path in files:
            file = path
            line = int(num)
        else:
            rel = str(PurePosixPath(main).parent / path)
            if rel in files:
                file = rel
                line = int(num)
    else:
        lin = re.search(r"(?m)^l\.(\d+)", text)
        if lin:
            line = int(lin[1])
        msg = next((l[2:] for l in text.splitlines() if l.startswith("! ")), "")
    if "Undefined control sequence" in msg:
        cmd = re.search(
            r"\\[A-Za-z@]+", text.split("Undefined control sequence.", 1)[-1][:240]
        )
        if cmd:
            msg += " " + cmd[0]
    if not msg or msg.startswith("/"):
        msg = "XeLaTeX could not complete the document."
    return Problem(
        "compile",
        re.sub(r"/(?:Users|private|usr|var|opt)/[^\s]+", "…", msg[:330]),
        line,
        file,
    )


def compile_project(blob, main):
    main, files, _ = unpack(blob, main)
    if sys.platform != "darwin" or not Path("/usr/bin/sandbox-exec").is_file():
        raise Problem("sandbox")
    tex = Path(TEXBIN) / "xelatex"
    if not tex.is_file():
        raise Problem("missingTex")
    with tempfile.TemporaryDirectory(dir="/private/tmp", prefix="ts-latex-") as td:
        work = Path(td).resolve()
        for name, data in files.items():
            dest = work / name
            dest.parent.mkdir(exist_ok=True, parents=True)
            with dest.open("xb") as f:
                f.write(data)
        local = work / main
        cwd = local.parent
        env = dict(
            PATH=TEXBIN + ":/usr/bin:/bin",
            LANG="en_US.UTF-8",
            HOME=str(work),
            TMPDIR=str(work),
            openin_any="p",
            openout_any="p",
            TEXMFHOME=str(work / ".home"),
            TEXMFVAR=str(work / ".var"),
            TEXMFCONFIG=str(work / ".config"),
            TEXMFOUTPUT=str(cwd),
            SOURCE_DATE_EPOCH="1704067200",
        )

        def run(args):
            command = [
                "/usr/bin/sandbox-exec",
                "-D",
                "BUILD=" + str(work),
                "-f",
                str(ROOT / "compile.sb"),
                *args,
            ]
            with tempfile.TemporaryFile() as capture:
                proc = subprocess.Popen(
                    command,
                    stdin=subprocess.DEVNULL,
                    stdout=capture,
                    stderr=subprocess.STDOUT,
                    cwd=cwd,
                    env=env,
                    start_new_session=True,
                )
                try:
                    proc.wait(timeout=35)
                except subprocess.TimeoutExpired:
                    try:
                        os.killpg(proc.pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
                    proc.wait()
                    raise Problem("timeout")
                length = capture.tell()
                capture.seek(max(length - 256000, 0))
                log = capture.read().decode("utf-8", "replace")
                if proc.returncode:
                    raise engine_error(log, main, files)
                return log

        # A private working directory and fixed executable/arguments per build.
        texcmd = [
            str(tex),
            "-no-shell-escape",
            "-file-line-error",
            "-halt-on-error",
            "-interaction=nonstopmode",
            "-synctex=1",
            "-jobname=ts-result",
            "./" + local.name,
        ]
        run(texcmd)
        aux = cwd / "ts-result.aux"
        if (
            aux.is_file()
            and b"\\bibdata{" in aux.read_bytes()
            and any(n.lower().endswith(".bib") for n in files)
        ):
            run([TEXBIN + "/bibtex", "ts-result"])
            run(texcmd)
        log = run(texcmd)
        pdf = cwd / "ts-result.pdf"
        if not pdf.is_file() or pdf.is_symlink() or pdf.stat().st_size > LIMIT:
            raise Problem("output")
        warnings = []
        for word, code in [
            ("Overfull", "overflow"),
            ("Missing character", "glyph"),
            ("TOPSIGHT-FALLBACK-zh", "zh"),
            ("TOPSIGHT-FALLBACK-en", "en"),
            ("undefined references", "refs"),
            ("undefined citations", "refs"),
        ]:
            if word in log and code not in warnings:
                warnings.append(code)
        # SyncTeX refers to the build directory. Store a bounded sidecar and
        # an exact input allowlist, never expose compiler paths to the browser.
        sync = pdf.with_suffix(".synctex.gz")
        mapping = b""
        if (
            sync.is_file()
            and not sync.is_symlink()
            and 0 < sync.stat().st_size <= 16000000
        ):
            mapping = sync.read_bytes()
        inputs = {
            str((work / n).resolve()): (n, data.count(b"\n") + 1)
            for n, data in files.items()
            if n.lower().endswith((".tex", ".ltx", ".tikz"))
        }
        return pdf.read_bytes(), warnings, mapping, str(cwd), inputs


def compile_limited(blob, main):
    # Workers have file limits; each compiler process group also has a wall time limit.
    limits()
    return compile_project(blob, main)


def position(result, page, x, y):
    pdf, _, mapping, folder, inputs = result
    if not mapping or not (
        1 <= page <= 100000 and 0 <= x <= 100000 and 0 <= y <= 100000
    ):
        return {}
    with tempfile.TemporaryDirectory(dir="/private/tmp", prefix="ts-sync-") as td:
        base = Path(td).resolve()
        target = base / "ts-result.pdf"
        target.write_bytes(pdf)
        target.with_suffix(".synctex.gz").write_bytes(mapping)
        cmd = [
            "/usr/bin/sandbox-exec",
            "-D",
            "BUILD=" + str(base),
            "-f",
            str(ROOT / "compile.sb"),
            TEXBIN + "/synctex",
            "edit",
            "-o",
            f"{page}:{x:.4f}:{y:.4f}:{target}",
        ]
        try:
            query = subprocess.run(
                cmd,
                cwd=base,
                env=dict(
                    PATH=TEXBIN + ":/usr/bin:/bin",
                    SYNCTEX_EDITOR="",
                    LANG="en_US.UTF-8",
                    HOME=str(base),
                    TMPDIR=str(base),
                ),
                stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                timeout=4,
            )
        except (OSError, subprocess.TimeoutExpired):
            return {}
    text = query.stdout[:128000].decode("utf-8", "replace")
    for match in re.finditer(r"(?m)^Input:(.+)\r?\nLine:(\d+)", text):
        name = unicodedata.normalize(
            "NFC", os.path.normpath(os.path.join(folder, match[1].strip()))
        )
        entry = inputs.get(name)
        if entry and 1 <= int(match[2]) <= entry[1]:
            return dict(file=entry[0], line=int(match[2]))
    return {}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def respond(self, status, content, mime="application/json", extra=None):
        if isinstance(content, dict):
            content = json.dumps(content, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cache-Control", "no-store")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob:; base-uri 'none'; frame-ancestors 'none'; object-src 'none'",
        )
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(content)

    def endpoint(self):
        path = self.path.split("?")[0]
        if not path.startswith(PREFIX) or self.headers.get("Host") != self.server.host:
            return None
        return path[len(PREFIX) :]

    def do_GET(self):
        name = self.endpoint()
        if name == "":
            return self.respond(
                200, (ROOT / "studio.html").read_bytes(), "text/html; charset=utf-8"
            )
        if name and name in self.server.resources:
            path, mime = self.server.resources[name]
            return self.respond(200, path.read_bytes(), mime)
        self.respond(404, {})

    def do_POST(self):
        op = self.endpoint()
        if op and op.startswith("ai/"):
            return assistant.handle(self, op[3:])
        if op == "locate":
            if (
                self.headers.get("Origin") != "http://" + self.server.host
                or self.headers.get("Content-Type") != "application/json"
            ):
                return self.respond(403, {})
            try:
                n = int(self.headers.get("Content-Length", -1))
                if not 0 < n <= 1024:
                    return self.respond(400, {})
                self.connection.settimeout(10)
                q = json.loads(self.rfile.read(n))
                with CACHE_LOCK:
                    result = CACHE.get(bytes.fromhex(q["build"]))
                if not result:
                    return self.respond(410, {"expired": True})
                point = position(result, int(q["page"]), float(q["x"]), float(q["y"]))
                return self.respond(200, point)
            except (KeyError, ValueError, TypeError, OverflowError, OSError):
                return self.respond(400, {})
        if (
            op not in ("compile", "open")
            or self.headers.get("Origin") != "http://" + self.server.host
            or self.headers.get("Content-Type") != "application/zip"
        ):
            return self.respond(403, {})
        try:
            size = int(self.headers.get("Content-Length", -1))
            if not 0 < size <= LIMIT + 1024 * 1024:
                raise Problem("limit")
            self.connection.settimeout(15)
            blob = self.rfile.read(size)
            if len(blob) != size:
                raise Problem("archive")
            if op == "open":
                return self.respond(200, import_project(blob))
            main = clean_name(
                urllib.parse.unquote(self.headers.get("X-Main", "main.tex"))
            )
            key = hashlib.sha256(main.encode() + b"\0" + blob).digest()
            start = time.monotonic()
            with CACHE_LOCK:
                result = CACHE.get(key)
            hit = bool(result)
            if not hit:
                if not SLOTS.acquire(False):
                    return self.respond(429, dict(error="busy"))
                try:
                    result = self.server.pool.submit(worker, blob, main).result(
                        timeout=155
                    )
                    if isinstance(result, dict):
                        return self.respond(422, result)
                    with CACHE_LOCK:
                        CACHE[key] = result
                        while (
                            len(CACHE) > 12
                            or sum(len(v[0]) + len(v[2]) for v in CACHE.values())
                            > 64 * 1024**2
                        ):
                            CACHE.popitem(last=False)
                finally:
                    SLOTS.release()
            pdf, notes = result[:2]
            return self.respond(
                200,
                pdf,
                "application/pdf",
                {
                    "X-Build": key.hex(),
                    "X-Notes": ",".join(notes),
                    "X-Cache": str(int(hit)),
                    "X-Time": str(round(1000 * (time.monotonic() - start))),
                },
            )
        except Problem as e:
            self.respond(422, e.data)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception:
            self.respond(422, dict(error="failed"))


def worker(blob, main):
    try:
        return compile_limited(blob, main)
    except Problem as ex:
        return ex.data
    except Exception:
        return dict(error="failed")


def announce(url):
    if "--demo" in sys.argv:
        url += "?demo=english"
    print(url, flush=True)
    if "--open" in sys.argv:
        subprocess.Popen(["/usr/bin/open", url])


def reuse(record):
    # Reopen the same origin so that existing browser drafts remain available.
    try:
        url = record.read_text().strip()
        if not re.fullmatch(
            r"http://127[.]0[.]0[.]1:[0-9]{1,5}/[A-Za-z0-9_-]{32}/", url
        ):
            return False
        target = urllib.parse.urlsplit(url)
        conn = http.client.HTTPConnection("127.0.0.1", target.port, timeout=1.5)
        conn.request("GET", target.path)
        response = conn.getresponse()
        good = (
            response.status == 200
            and response.read(512) == (ROOT / "studio.html").read_bytes()[:512]
        )
        conn.close()
        if not good:
            return False
        announce(url)
        return True
    except (ValueError, OSError, http.client.HTTPException):
        return False


def serve():
    os.umask(0o077)
    record = (
        Path.home()
        / "Library"
        / "Caches"
        / "TopSight-LaTeX"
        / ("v051-" + hashlib.sha256(os.fsencode(ROOT)).hexdigest()[:16])
    )
    record.parent.mkdir(exist_ok=True, parents=True, mode=0o700)
    if reuse(record):
        return

    def expire():
        while True:
            time.sleep(30)
            assistant.purge()

    threading.Thread(target=expire, daemon=True).start()
    ThreadingHTTPServer.request_queue_size = 64
    # Stable origin allows browser drafts to be reopened after a restart.
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 48975), Handler)
    except OSError:
        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    server.host = "127.0.0.1:" + str(server.server_port)
    server.resources = {}
    for p in (ROOT / "vendor").rglob("*"):
        if p.is_file() and not p.is_symlink():
            mime = {
                ".js": "application/javascript",
                ".mjs": "application/javascript",
                ".css": "text/css",
            }.get(p.suffix, "application/octet-stream")
            server.resources[p.relative_to(ROOT).as_posix()] = (p, mime)
    url = "http://" + server.host + PREFIX
    with concurrent.futures.ProcessPoolExecutor(max_workers=2) as pool:
        server.pool = pool
        record.write_text(url)
        announce(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            server.server_close()
            if record.is_file() and record.read_text() == url:
                record.unlink()


if __name__ == "__main__":
    serve()
