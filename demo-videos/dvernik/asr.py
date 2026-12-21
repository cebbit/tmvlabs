#!/usr/bin/python3
"""Align all takes, or pass one or more names such as v4.wav."""
import argparse
import json
import os
from pathlib import Path
import re
import wave

os.environ["HF_HUB_OFFLINE"] = "1"
root = Path(__file__).resolve().parent
lines = (root / "en.txt").read_text().splitlines()
names = [f"v{i}.wav" for i in range(len(lines))]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("files", nargs="*")
files = parser.parse_args().files or names
for name in files:
    if name not in names or not (root / name).is_file():
        parser.error(f"Missing or invalid take: {name}")

import mlx_whisper

snapshot = Path.home() / ".cache/huggingface/hub/models--mlx-community--whisper-large-v3-turbo/snapshots"
model = str(next(snapshot.glob("*/config.json")).parent)


def tokens(text):
    text = re.sub(r"\bc\.?\s*r\.?\s*m\b", "crm", text.lower())
    text = re.sub(r"\bp\.?\s*d\.?\s*f\b", "pdf", text)
    return re.findall("[a-z0-9]+", text)


failed = False
for name in files:
    path = root / name
    with wave.open(str(path)) as wav:
        duration = wav.getnframes() / wav.getframerate()
    result = mlx_whisper.transcribe(
        str(path), path_or_hf_repo=model, language="en",
        word_timestamps=True, condition_on_previous_text=False)
    words = [w for segment in result["segments"] for w in segment["words"]]
    if not words:
        raise ValueError(f"{name}: no words detected")
    temp = path.with_suffix(".wav.json.tmp")
    temp.write_text(json.dumps(words, ensure_ascii=False, indent=2) + "\n")
    temp.replace(str(path) + ".json")
    gaps = [words[0]["start"], duration - words[-1]["end"]]
    gaps.extend(b["start"] - a["end"] for a, b in zip(words, words[1:]))
    issues = []
    if tokens(result["text"]) != tokens(lines[names.index(name)]):
        issues.append("text mismatch")
    if max(gaps) > 1.2:
        issues.append(f"gap {max(gaps):.2f}s")
    failed |= bool(issues)
    print(name, f"{duration:.2f}s", result["text"].strip(), *issues, flush=True)
raise SystemExit(int(failed))
