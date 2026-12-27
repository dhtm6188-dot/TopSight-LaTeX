"""Generate a self-contained multi-file project from test data."""
import os, zipfile, struct, zlib
from pathlib import Path


def chunk(kind, data):
    return (
        struct.pack(">I", len(data))
        + kind
        + data
        + struct.pack(">I", zlib.crc32(kind + data))
    )


banner = b"\x89PNG\r\n\x1a\n" + chunk(
    b"IHDR", struct.pack(">IIBBBBB", 120, 30, 8, 2, 0, 0, 0)
)
row = b"\x00" + b"".join(
    bytes.fromhex(c) * 30 for c in ["7d2233", "23538b", "266b56", "6e207c"]
)
banner += chunk(b"IDAT", zlib.compress(row * 30)) + chunk(b"IEND", b"")
with zipfile.ZipFile(
    Path(os.environ["V"]) / "multi.zip", "w", compression=zipfile.ZIP_DEFLATED
) as z:
    z.writestr(
        "目录/main.tex",
        r"""\documentclass{ctexart}
\usepackage{graphicx}
\begin{document}
\input{章节/结果.tex}
\includegraphics[width=3cm]{pic.png}
\end{document}
""",
    )
    z.writestr("目录/章节/结果.tex", "测试附件。")
    z.writestr("目录/pic.png", banner)
