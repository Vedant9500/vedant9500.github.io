"""Rebuild the self-contained, searchless browser demo.

Run python3 tools/linn/build.py /path/to/LiNN with the wasm32-unknown-unknown
Rust target installed and the published lily_v5_flash.bin in LiNN/nets.
The build only reads the checkout. It uses a fixed revision and weights.
"""
import hashlib
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEST = HERE.parents[1] / "work/linn/flash.wasm"
REV = "ff92d05157ad9b182569eb957eaefbe37b1dc87d"
SHA = "3d60e55e8d40d8e3c0e71a93ac0a3740c9e6782472263f76f137223e4013816e"


def portable(source):
    # Single-board inference in a worker. Use the scalar fallbacks in LiNN.
    source = source.replace("use rayon::prelude::*;", "")
    source = source.replace("rayon::current_num_threads() > 1", "false")
    source = source.replace(".par_chunks_mut(", ".chunks_mut(")
    # x86 kernels are cfg(target_arch = "x86_64")-guarded in this revision and
    # avx512f_available() is already false off x86_64. Force the calls to false
    # so the scalar else-branches run; the cfg(not(x86)) unreachable!() arms sit
    # in dead branches. Negative lookbehind keeps the fn definitions intact.
    source = re.sub(r"(?<!fn )avx512f_available\(\)", "false", source)
    source = re.sub(r"(?<!fn )avx512bf16_available\(\)", "false", source)
    # wasm32-unknown-unknown has no filesystem, environment or native clock.
    source = source.replace('std::env::var_os("LINN_NO_INT8").is_none()', 'false')
    source = re.sub(r"let b = std::fs::read\(path\).*?;", 'let b = include_bytes!("flash.bin");', source)
    source = re.sub(r"        struct SecProf .*?        let mut x = vec!", "        let mut x = vec!", source, flags=re.S)
    source = re.sub(r"        if prof.on \{.*?\n        \}", "", source, flags=re.S)
    return re.sub(r"prof.beat\(\d+\);", "", source)


def build(repo, root):
    weights = repo / "nets/lily_v5_flash.bin"
    if hashlib.sha256(weights.read_bytes()).hexdigest() != SHA:
        raise ValueError("Expected the published Lily Flash v5 weights")
    shutil.copyfile(weights, root / "flash.bin")
    for name in ("net.rs", "pawn_net.rs", "board.rs", "prep_v2.rs"):
        data = subprocess.check_output(["git", "-C", repo, "show", f"{REV}:src/{name}"], text=True)
        (root / name).write_text(portable(data))
    shutil.copyfile(HERE / "lib.rs", root / "lib.rs")
    (root / "Cargo.toml").write_text("""[package]
name = "flash"
version = "0.1.0"
edition = "2021"
[lib]
path = "lib.rs"
crate-type = ["cdylib"]
[dependencies]
cozy-chess = "=0.3.4"
[profile.release]
lto = true
codegen-units = 1
strip = true
panic = "abort"
""")
    target = "wasm32-unknown-unknown"
    subprocess.run(["cargo", "build", "--release", "--target", target, *sys.argv[2:]], cwd=root, check=True)
    shutil.copyfile(root / "target" / target / "release/flash.wasm", DEST)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        build(Path(sys.argv[1]).resolve(), Path(tmp))
