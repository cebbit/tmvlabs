#!/usr/bin/env python3
"""Deterministic 1920x1080/30fps demo renderer with native audio mixing."""
import argparse
import json
import math
import subprocess
import sys
import tempfile
import wave
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
FPS = 30
SLUGS = ('01-tmv-hub', '02-valyx', '03-ai-bot', 'ru-01-tmv-hub', 'ru-02-valyx', 'ru-03-ai-bot')
CHECKPOINTS = (2.0, 10.2, 15.8)


def run(cmd):
    p = subprocess.run(cmd, text=True, capture_output=True)
    if p.returncode:
        raise RuntimeError(f"{' '.join(map(str, cmd))}\n{p.stderr[-3000:]}")
    return p.stdout


def tone(path, duration, freq, gain, click=False):
    rate = 48000
    count = int(rate * duration)
    with wave.open(str(path), 'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(rate)
        values = bytearray()
        for n in range(count):
            t = n / rate
            if click:
                env = math.exp(-t * 76) * min(1.0, t * 10000)
                signal = (math.sin(2 * math.pi * 620 * t) * .55 + math.sin(2 * math.pi * 1100 * t) * .2 + math.sin(2 * math.pi * 240 * t) * .25) * env
            else:
                env = (1-math.exp(-t*40)) * math.exp(-t*5.5)
                signal = (math.sin(2*math.pi*freq*t) * .65 + math.sin(2*math.pi*freq*1.25*t) * .35) * env
            sample = max(-32767, min(32767, round(signal * gain * 32767)))
            values += int(sample).to_bytes(2, 'little', signed=True)
        f.writeframes(values)


def render(slug, browser, click_wav, alert_wav):
    page = browser.new_page(viewport={'width': 1920, 'height': 1080}, device_scale_factor=1)
    errors = []
    page.on('console', lambda message: errors.append(f'console: {message.text}') if message.type == 'error' else None)
    page.on('pageerror', lambda error: errors.append(f'pageerror: {error}'))
    page.goto((ROOT / 'demos' / f'{slug}.html').as_uri(), wait_until='load')
    meta = page.evaluate('window.DEMO_META')
    if not meta or not isinstance(meta.get('duration'), (int, float)):
        raise RuntimeError(f'{slug}: DEMO_META missing')
    frames = round(meta['duration'] * FPS)
    output = ROOT / 'out' / f'{slug}.mp4'
    output.parent.mkdir(exist_ok=True)
    (ROOT / 'frames').mkdir(exist_ok=True)
    cp_times = meta.get('checkpoints') or CHECKPOINTS
    checkpoints = [round(t*FPS) for t in (*cp_times, meta['duration']-1)]
    raw_video = ROOT / 'out' / f'{slug}.silent.mp4'
    cmd = ['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',str(FPS),'-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(raw_video)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        for frame in range(frames):
            page.evaluate('(t) => window.setDemoTime(t)', frame/FPS)
            if frame in checkpoints:
                index = checkpoints.index(frame)+1
                page.screenshot(path=str(ROOT/'frames'/f'{slug}_{index:02}.png'), animations='disabled')
            shot = page.screenshot(type='jpeg', quality=92, animations='disabled')
            proc.stdin.write(shot)
            if frame % 150 == 0:
                print(f'{slug}: {frame}/{frames}', flush=True)
        proc.stdin.close()
        stderr = proc.stderr.read().decode(errors='replace')
        if proc.wait():
            raise RuntimeError(f'ffmpeg video failed: {stderr[-3000:]}')
    finally:
        page.close()
        if proc.poll() is None:
            proc.kill()
    if errors:
        raise RuntimeError(f'{slug}: Playwright errors: {errors[:10]}')
    with tempfile.TemporaryDirectory() as temp:
        cues = []
        for timestamp in meta['clickTimes']:
            cues.append((float(timestamp), click_wav))
        for timestamp in meta['alertTimes']:
            cues.append((float(timestamp), alert_wav))
        audio = ROOT/'audio'/f'{slug}.mp3'
        inputs = ['-i', str(raw_video), '-i', str(audio)]
        for _, wav in cues:
            inputs.extend(['-i', str(wav)])
        filters = ['[1:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-2:LRA=7[voice]']
        mixed = ['[voice]']
        for i, (timestamp, _) in enumerate(cues, start=2):
            ms = round(timestamp*1000)
            label = f'cue{i}'
            filters.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={ms}|{ms}[{label}]')
            mixed.append(f'[{label}]')
        filters.append(''.join(mixed)+f'amix=inputs={len(mixed)}:duration=first:dropout_transition=0,apad=pad_dur=3,atrim=duration={meta["duration"]}[mix]')
        cmd = ['ffmpeg','-hide_banner','-loglevel','error','-y',*inputs,'-filter_complex',';'.join(filters),'-map','0:v:0','-map','[mix]','-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000','-ac','2','-movflags','+faststart','-t',str(meta['duration']),str(output)]
        run(cmd)
    raw_video.unlink()
    print(f'{slug}: done, {output.stat().st_size/1024/1024:.1f} MiB, 0 browser errors', flush=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('slugs',nargs='*')
    args=parser.parse_args()
    if any(slug not in SLUGS for slug in args.slugs):
        parser.error('unknown demo slug')
    with tempfile.TemporaryDirectory() as temp:
        click_wav=Path(temp)/'click.wav'
        alert_wav=Path(temp)/'alert.wav'
        tone(click_wav,.085,620,.126,click=True)
        tone(alert_wav,.58,660,.126)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=True, args=['--disable-gpu'])
            try:
                for slug in args.slugs or SLUGS:
                    render(slug,browser,click_wav,alert_wav)
            finally:
                browser.close()

if __name__=='__main__':
    main()
