#!/usr/bin/env python3
"""Render the social preview cards from template.html.

This is a manual tool, not part of the site build. Run it after changing the
wordmark, the palette, or any page's one-line description:

    python3 tools/og/generate.py

It writes 1200x630 PNGs into assets/og/.
"""

from __future__ import annotations

import html
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TEMPLATE = Path(__file__).with_name("template.html")
OUT = ROOT / "assets" / "og"

CARDS = [
    {
        "file": "og-home.png",
        "eyebrow": "Computer engineering · India",
        "title": "Vedant Deshmukh",
        "desc": "My projects and notes on physics simulations, Linux tools and machine learning.",
    },
    {
        "file": "og-work.png",
        "eyebrow": "Vedant Deshmukh",
        "title": "Projects",
        "desc": "Seven public projects and a few things I’m still working on.",
    },
    {
        "file": "og-about.png",
        "eyebrow": "Vedant Deshmukh",
        "title": "About",
        "desc": "I write Rust, C++, and Python, and rebuild systems to see how they work.",
    },
    {
        "file": "og-contact.png",
        "eyebrow": "Vedant Deshmukh",
        "title": "Contact",
        "desc": "Telegram is the fastest way to reach me. I read everything, and I reply when I can.",
    },
    {
        "file": "og-linn.png",
        "eyebrow": "Vedant Deshmukh · Chess",
        "title": "Lily Flash",
        "desc": "A 740,061-parameter chess transformer that solves 77.99% of DeepMind’s puzzles without search.",
    },
    {
        "file": "og-glassbox.png",
        "eyebrow": "Vedant Deshmukh · Discovery",
        "title": "Glassbox",
        "desc": "Can I recover an equation from just the numbers it produced?",
    },
    {
        "file": "og-hark.png",
        "eyebrow": "Vedant Deshmukh · Tooling",
        "title": "Hark",
        "desc": "A native Linux command palette in Rust, with a resident daemon and a GTK4 overlay.",
    },
    {
        "file": "og-openlmlib.png",
        "eyebrow": "Vedant Deshmukh · Memory",
        "title": "OpenLMlib",
        "desc": "Persistent, searchable memory for coding agents over SQLite.",
    },
    {
        "file": "og-fmms.png",
        "eyebrow": "Vedant Deshmukh · Simulation",
        "title": "FMMS",
        "desc": "A fast-multipole N-body solver in Rust, with verified O(N) scaling.",
    },
    {
        "file": "og-freeze-bench.png",
        "eyebrow": "Vedant Deshmukh · Measurement",
        "title": "freeze-bench",
        "desc": "Execution-graded benchmark for coding models. No fix, rubric, or network.",
    },
]


def find_chrome() -> Path:
    env = os.environ.get("CHROME")
    if env and Path(env).is_file():
        return Path(env)

    for pattern in (
        ".cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell",
        ".cache/ms-playwright/chromium-*/chrome-linux/chrome",
    ):
        found = sorted(Path.home().glob(pattern))
        if found:
            return found[-1]

    for name in ("chromium", "chromium-browser", "google-chrome", "google-chrome-stable"):
        path = shutil.which(name)
        if path:
            return Path(path)

    raise SystemExit("Chrome not found. Set CHROME=/path/to/chrome.")


def render(card: dict[str, object], chrome: Path, work: Path) -> None:
    page = TEMPLATE.read_text(encoding="utf-8")
    for token, value in {
        "{{EYEBROW}}": html.escape(str(card["eyebrow"])),
        "{{TITLE}}": html.escape(str(card["title"])),
        "{{DESC}}": html.escape(str(card["desc"])),
    }.items():
        page = page.replace(token, value)

    page = page.replace("../../", ROOT.as_uri() + "/")
    source = work / f"{card['file']}.html"
    source.write_text(page, encoding="utf-8")

    subprocess.run(
        [
            str(chrome),
            "--headless",
            "--disable-gpu",
            "--no-sandbox",
            "--allow-file-access-from-files",
            "--hide-scrollbars",
            "--force-device-scale-factor=1",
            "--virtual-time-budget=2000",
            "--window-size=1200,630",
            f"--user-data-dir={work / 'profile'}",
            f"--screenshot={OUT / card['file']}",
            source.as_uri(),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def main() -> None:
    chrome = find_chrome()
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="og-cards-") as tmp:
        work = Path(tmp)
        for card in CARDS:
            render(card, chrome, work)
            print(f"wrote {OUT / card['file']}")


if __name__ == "__main__":
    main()
