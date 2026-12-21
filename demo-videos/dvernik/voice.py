#!/Users/tmv1301/Documents/Codex/2026-09-27/new-chat/work/xtts-venv/bin/python
"""Generate all takes, or retry e.g. ./voice.py 4 --seed 101."""
import argparse
import os
import tempfile
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ.setdefault("NUMBA_CACHE_DIR", str(Path(tempfile.gettempdir()) / "dvernik-numba"))
root = Path(__file__).resolve().parent
lines = (root / "en.txt").read_text().splitlines()
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("index", type=int, nargs="?", choices=range(len(lines)))
parser.add_argument("--seed", type=int)
args = parser.parse_args()
ref = root.parent / "one-app/atlas/ref.wav"
if not ref.exists():
    ref = Path("/Users/tmv1301/Documents/Claude/Projects/tmvlabs/demo-videos/one-app/atlas/ref.wav")
snapshot = Path.home() / ".cache/huggingface/hub/models--Qwen--Qwen3-TTS-12Hz-0.6B-Base/snapshots"

import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel

torch.set_num_threads(5)
model = Qwen3TTSModel.from_pretrained(
    str(next(snapshot.glob("*/config.json")).parent), device_map="cpu", dtype=torch.float32)
prompt = model.create_voice_clone_prompt(
    ref_audio=str(ref),
    ref_text="Default router admin panels are painful to use on a phone, especially when your connection drops.")
for i, line in enumerate(lines):
    if args.index is not None and i != args.index:
        continue
    seed = args.seed if args.seed is not None else {6: 107}.get(i, 42 + i)
    torch.manual_seed(seed)
    samples, rate = model.generate_voice_clone(
        text=line, language="English", voice_clone_prompt=prompt,
        temperature=0.62, max_new_tokens=260)
    target = root / f"v{i}.wav"
    temp = target.with_suffix(".tmp.wav")
    sf.write(temp, samples[0], rate)
    alignment = target.with_suffix(".wav.json")
    if alignment.exists():
        alignment.rename(target.with_suffix(f".wav.json.previous-{alignment.stat().st_mtime_ns}"))
    temp.replace(target)
    print(target.name, seed, len(samples[0]) / rate, flush=True)
