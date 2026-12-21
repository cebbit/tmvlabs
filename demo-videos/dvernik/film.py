"""Render TMV Labs' English showroom demo with Pillow and FFmpeg."""
import argparse
import bisect
import hashlib
import json
import math
import os
import re
import subprocess as sp
import tempfile
import wave
from contextlib import contextmanager
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
DEFAULT_ASSETS_DIR = Path(os.environ.get('DVERNIK_ASSETS_DIR') or HERE / 'assets')
OUT = HERE.parent / 'out' / '07-dvernik.mp4'
LOGO = HERE.parents[1] / 'assets/logo/wordmark-tmv.svg'
SIZE, VIEW, FPS, RATE = (1080, 1350), (952, 570), 30, 24000
PAPER, INK, MUTED, RED = '#f2f5f3', '#101917', '#5a6764', '#c83e2b'
LINE, DARK, WHITE = '#d6dcd8', '#1b1f22', '#ffffff'
LZ = Image.Resampling.LANCZOS
FF = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-nostdin']
SHOTS = [
    ('Still quoting in', 'WhatsApp & Excel?', 'OLD WORKFLOW', 'MANUAL CHAOS'),
    ('One custom system.', 'Real door showroom.', 'dvernik23.ru', 'LIVE SITE'),
    ('Live storefront.', 'Full door catalog.', 'dvernik23.ru/#doors', 'CATALOG'),
    ('Live storefront.', 'Interactive cutaway.', 'dvernik23.ru/#inside', '3D CUTAWAY'),
    ('Live storefront.', 'Photo doorway picker.', 'dvernik23.ru/#pick', 'PHOTO PICKER'),
    ('Real showroom.', 'Live FPV room tour.', 'dvernik23.ru/#tour', 'LIVE FPV TOUR'),
    ('Web, Telegram & chat', 'in one mini CRM.', 'dvernik23.ru/cabinet', 'MINI CRM · DEMO'),
    ('Specs, stages & route', 'in one clean view.', 'dvernik23.ru/cabinet/leads/2', 'LEAD CARD'),
    ('Branded PDF quotes.', 'Costs hidden by design.', 'KP_DV-0002.pdf', 'INSTANT PDF'),
    ('What messy workflow', 'would you replace first?', 'TMV LABS', 'PRODUCTION SYSTEM'),
]
# Phrase boundaries in the approved script. The ASR gives timing, not spelling.
GROUPS = [(6, 6), (6, 5), (4, 6, 5), (5, 6, 4, 4), (5, 4, 4),
          (5, 5, 4), (5, 4, 6), (5, 5, 5)]
STILLS = {1: ('site_hero', .055), 2: ('site_catalog', .032),
          3: ('site_cutaway', .045), 4: ('site_picker', 0),
          6: ('crm_queue', .04), 7: ('crm_lead', .045)}


def ease(t):
    t = max(0., min(1., t))
    return t*t*(3-2*t)


def faces(name):
    path = '/System/Library/Fonts/' + name + '.ttc'
    found = {}
    for i in range(40):
        try:
            style = ImageFont.truetype(path, 20, index=i).getname()[1]
        except OSError:
            break
        found[style] = (path, i)
    if not found:
        raise RuntimeError(f'Cannot read {path}')
    return found


hn, mono = faces('HelveticaNeue'), faces('Menlo')
FACES = dict(regular=hn['Regular'], bold=hn.get('Bold', hn['Regular']),
             medium=hn.get('Medium', hn['Regular']), mono=mono['Regular'])


@lru_cache(None)
def font(size, weight):
    path, index = FACES[weight]
    return ImageFont.truetype(path, size, index=index)


def label(draw, x, y, text, size, color=INK, weight='medium', anchor='lm', limit=952):
    f = font(size, weight)
    if f.getlength(text) > limit:
        raise ValueError(f'Text outside column: {text}')
    draw.text((x, y), text, font=f, fill=color, anchor=anchor)


def rounded(size, radius, fill, edge=None):
    w, h = size
    mask = Image.new('RGBA', (4*w, 4*h))
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 4*w-1, 4*h-1), 4*radius,
                                         fill, edge, width=4)
    return mask.resize(size, LZ)


def dot(draw, x, y, radius, color):
    draw.ellipse((x-radius, y-radius, x+radius-1, y+radius-1), color)


def base_frame():
    im = Image.new('RGB', SIZE, PAPER)
    d = ImageDraw.Draw(im)
    mark = Image.new('RGB', (576, 188), PAPER)
    pen = ImageDraw.Draw(mark)
    for path in re.findall(' d="([^"]+)', LOGO.read_text()):
        v = [float(x) for x in re.findall('[.0-9]+', path)]
        pen.polygon([(4+x*.88, 4+y*.88) for x, y in zip(v[::2], v[1::2])], INK)
    pen.rectangle((538, 4, 556, 22), '#d93829')
    im.paste(mark.resize((144, 47), LZ), (63, 60))
    label(d, 221, 83, 'Labs', 42, INK, 'bold')
    label(d, 1016, 83, 'CLIENT SYSTEM  /  07', 23, MUTED, 'mono', 'rm')
    d.line((64, 146, 1016, 146), INK, 2)
    shadow = Image.new('L', SIZE)
    ImageDraw.Draw(shadow).rounded_rectangle((64, 399, 1015, 1010), 20, 30)
    im.paste(INK, mask=shadow.filter(ImageFilter.GaussianBlur(16)))
    d.rectangle((64, 1278, 1015, 1282), '#d4dad6')
    label(d, 64, 1314, 'labs.tmvshot.app', 21, MUTED, 'mono')
    label(d, 1016, 1314, '@cebbit', 21, MUTED, 'mono', 'rm')
    return im


def chrome(shot):
    _, _, url, status = SHOTS[shot]
    bar = Image.new('RGB', (952, 42), DARK)
    d = ImageDraw.Draw(bar)
    for x, color in zip((26, 45, 64), ('#fa655d', '#f7bd4e', '#57c979')):
        dot(d, x, 21, 5, color)
    w = max(220, math.ceil(font(15, 'mono').getlength(url)) + 40)
    d.rounded_rectangle((476-w//2, 7, 476+w//2, 34), 13, '#32383b')
    label(d, 476, 20, url, 15, '#f3f6f5', 'mono', 'mm')
    x = 936 - math.ceil(font(14, 'mono').getlength(status)) - 36
    d.rounded_rectangle((x, 8, 936, 33), 13, '#303637')
    dot(d, x+13, 21, 4, '#e04f3d' if shot == 5 else '#52d198')
    label(d, x+24, 20, status, 14, '#eef3f0', 'mono')
    return bar


def pain_cards():
    chat = rounded((734, 148), 19, WHITE, LINE)
    d = ImageDraw.Draw(chat)
    label(d, 26, 32, 'WhatsApp', 25, INK, 'bold')
    label(d, 706, 32, '09:12', 18, MUTED, 'mono', 'rm')
    d.rounded_rectangle((25, 62, 686, 123), 18, '#e9f2ec')
    d.polygon([(25, 96), (19, 122), (51, 122)], '#e9f2ec')
    label(d, 46, 92, 'Any update on the 960x2050 door price?', 30, limit=620)

    book = rounded((756, 205), 18, WHITE, LINE)
    d = ImageDraw.Draw(book)
    label(d, 26, 34, 'prices_final_v7_NEW.xlsx', 24, INK, 'mono')
    cells = [('Opening (mm)', 'Unit price', 'Install', 'Quote'),
             ('960x2050', '#REF!', '6 500', '#VALUE!'),
             ('880x2050', '74 900', '6 500', '81 400')]
    edges = [1, 234, 410, 566, 754]
    d.rectangle((1, 66, 754, 105), '#f2f5f3')
    for x in edges[1:-1]:
        d.line((x, 66, x, 203), LINE)
    for y in [65, 105, 155]:
        d.line((1, y, 754, y), LINE)
    for r, row in enumerate(cells):
        for c, text in enumerate(row):
            color = RED if text.startswith('#') else (INK if r else MUTED)
            label(d, edges[c]+24, (85, 129, 178)[r], text, 23 if r else 19,
                  color, 'mono' if r else 'medium')

    timer = rounded((464, 80), 40, DARK)
    d = ImageDraw.Draw(timer)
    d.ellipse((28, 22, 64, 58), outline='#ff7966', width=3)
    d.line((46, 28, 46, 40, 55, 45), '#ff7966', 3)
    label(d, 87, 39, '4h waiting · no PDF', 35, WHITE, 'bold', limit=360)
    return chat, book, timer


def before(cards, t):
    im = Image.new('RGB', VIEW, '#f7f9f8')
    for card, (x, y, delay) in zip(cards, [(48, 37, -.24), (148, 208, .29), (244, 448, .74)]):
        a = ease((t-delay)/.49)
        if a:
            im.paste(card, (x, y+round(28*(1-a))), card.getchannel('A').point(lambda v: v*a))
    return im


def flow():
    im = Image.new('RGB', VIEW, WHITE)
    d = ImageDraw.Draw(im)
    for x in (303, 611):
        d.line((x, 166, x+38, 166), '#9ea9a5', 2)
        d.line((x+30, 160, x+36, 166, x+30, 172), MUTED, 2)
    for j, title in enumerate(('Storefront + FPV Tour', 'Custom Mini CRM', '1-Click PDF Quotes')):
        x = 34+j*308
        card = rounded((268, 202), 16, '#f7f9f8', LINE)
        im.paste(card, (x, 65), card)
        cx = x+134
        # Small diagrams of the three actual interfaces.
        if j < 2:
            d.rounded_rectangle((cx-53, 103, cx+53, 176), 6, WHITE, INK, 2)
            d.line((cx-52, 119, cx+52, 119), INK, 2)
            for offset in (-43, -36, -29):
                dot(d, cx+offset, 111, 2, MUTED)
        if j == 0:
            d.rectangle((cx-41, 129, cx-13, 175), outline=INK, width=2)
            dot(d, cx-19, 154, 2, INK)
            d.rectangle((cx, 133, cx+40, 136), INK)
            d.rectangle((cx, 142, cx+29, 144), MUTED)
            d.rounded_rectangle((cx, 154, cx+33, 163), 3, RED)
        elif j == 1:
            for i in range(3):
                y = 133+15*i
                dot(d, cx-39, y, 4, RED if i == 1 else MUTED)
                d.line((cx-28, y, cx+4, y), INK, 2)
                d.rounded_rectangle((cx+19, y-4, cx+41, y+4), 4, outline=MUTED)
        else:
            d.rounded_rectangle((cx-33, 94, cx+33, 183), 4, WHITE, INK, 2)
            d.rectangle((cx-23, 105, cx-4, 111), RED)
            for i in (-23, 3):
                d.rectangle((cx+i, 121, cx+i+20, 147), outline=INK, width=2)
                d.line((cx+i, 154, cx+i+17, 154), MUTED, 2)
            d.line((cx-23, 167, cx+23, 167), INK, 2)
        label(d, cx, 224, title, 23, INK, 'bold', 'mm', 254)
    d.line((36, 319, 916, 319), LINE, 2)
    label(d, 476, 396, 'Built solo in weeks. Live in production.', 45, INK, 'bold', 'mm', 890)
    label(d, 476, 478, 'labs.tmvshot.app   ·   @cebbit', 32, RED, 'mono', 'mm')
    return im


def timeline():
    audio = bytearray(round(.18*RATE)*2)
    starts, captions, cuts = [], [], []
    lines = (HERE/'en.txt').read_text().splitlines()
    if len(lines) != 8:
        raise ValueError('Expected eight script lines')
    for i, (line, groups) in enumerate(zip(lines, GROUPS)):
        if i:
            audio.extend(bytes(round(.22*RATE)*2))
        start = len(audio)/(2*RATE)
        starts.append(start)
        with wave.open(str(HERE/f'v{i}.wav')) as src:
            if src.getparams()[:3] != (1, 2, RATE):
                raise ValueError('Expected 24 kHz mono PCM16')
            audio.extend(src.readframes(src.getnframes()))
        words = json.loads((HERE/f'v{i}.wav.json').read_text())
        script = line.split()
        if len(script) != len(words) or sum(groups) != len(words):
            raise ValueError(f'Check timing alignment for beat {i}')
        if i == 2:
            for cue in ('interactive', 'photo'):
                cuts.append(start+next(w['start'] for w in words if w['word'].strip() == cue))
        pos = 0
        for count in groups:
            captions.append((start+words[pos]['start'], ' '.join(script[pos:pos+count])))
            pos += count
    audio.extend(bytes(round(.9*RATE)*2))
    end = len(audio)/(2*RATE)
    return audio, starts[:3]+cuts+starts[3:], captions, end


def caption_lines(text):
    f = font(45, 'medium')
    if f.getlength(text) <= 918:
        return [text]
    words = text.split()
    options = [(' '.join(words[:i]), ' '.join(words[i:])) for i in range(2, len(words)-1)]
    return min(options, key=lambda pair: abs(f.getlength(pair[0])-f.getlength(pair[1])))


def read_still(directory, name):
    with Image.open(directory/(name+'.png')) as src:
        if name == 'site_picker':
            src = src.crop((0, 0, src.width, round(src.height*.89)))
        image = src.convert('RGB')
        if name == 'site_hero':
            # Hide storefront phone numbers before any scaling or animation.
            w, h = image.size
            background = image.getpixel((int(w * .68), int(h * .078)))
            ImageDraw.Draw(image).rectangle(
                (int(w * .72), int(h * .075), int(w * .98), int(h * .115)),
                fill=background,
            )
        return image


def screenshot(src, shot, u):
    w, h = src.size
    scale = 1+STILLS[shot][1]*ease(u)
    # Keep the complete CRM navigation, list, and sidebar in view.
    if shot in (6, 7):
        dx = (w-w/scale)*.5
        im = src.resize(VIEW, LZ, box=(dx, 0, w-dx, w*570/(952*scale)))
        return im.filter(ImageFilter.UnsharpMask(1, 52, 3))
    if shot == 4:
        # The 89% source ends six pixels into the submit button at display size.
        # Fit above that sliver, extending the same dark canvas on all sides.
        panel = Image.new('RGB', VIEW, src.getpixel((0, 0)))
        panel.paste(src.resize((952, 554), LZ, box=(0, 0, w, h*554/563)), (0, 7))
        return panel
    if shot == 3:
        scale *= 1.065
    sw = min(w, h*952/570)/scale
    sh = sw*570/952
    x = (w-sw)*.5
    # Crop on empty margins, avoiding both floating controls and clipped CTAs.
    y = (h-sh)*{1: 0, 2: .15, 3: .44}[shot]
    return src.resize(VIEW, LZ, box=(x, y, x+sw, y+sh))


class Document:
    def __init__(self, directory):
        self.page = read_still(directory, 'quote_pdf_p1')
        self.bg = Image.new('RGB', VIEW, '#e7ece9')
        shadow = Image.new('L', VIEW)
        ImageDraw.Draw(shadow).rectangle((166, -1, 785, 571), 57)
        self.bg.paste(INK, mask=shadow.filter(ImageFilter.GaussianBlur(9)))
        self.badge = rounded((192, 40), 20, DARK)
        d = ImageDraw.Draw(self.badge)
        dot(d, 15, 20, 4, '#e04f3d')
        label(d, 23, 20, 'WHOLESALE COST HIDDEN', 12, WHITE, 'bold', limit=165)

    def frame(self, t):
        im = self.bg.copy()
        # Leave the outer margin to the badge, clear of both option columns.
        y = 12+295*ease((t-1.15)/3.95)
        ratio = self.page.width/620
        box = (0, y*ratio, self.page.width, (y+570)*ratio)
        page = self.page.resize((620, 570), LZ, box=box)
        im.paste(page.filter(ImageFilter.UnsharpMask(1, 48, 3)), (166, 0))
        im.paste(self.badge, (748, 515), self.badge)
        return im


@contextmanager
def tour(directory, count):
    vf = 'scale=-2:570:flags=lanczos,crop=952:570'
    cmd = FF+['-i', str(directory/'showroom_clip.mp4'), '-an', '-vf', vf,
              '-frames:v', str(count), '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']
    proc = sp.Popen(cmd, stdout=sp.PIPE)
    def frames():
        for _ in range(count):
            data = proc.stdout.read(952*570*3)
            if len(data) != 952*570*3:
                raise RuntimeError('Unexpected end of FPV clip')
            yield Image.frombytes('RGB', VIEW, data)
    try:
        yield frames()
    finally:
        proc.stdout.close()
        if proc.wait():
            raise RuntimeError('FPV decoder failed')


class Film:
    def __init__(self, directory):
        self.directory = directory
        self.audio, self.starts, self.captions, self.end = timeline()
        self.times = [t for t, _ in self.captions]
        self.count = math.ceil(self.end*FPS)
        self.base = base_frame()
        self.mask = rounded((952, 612), 20, WHITE).getchannel('A')
        self.rim = rounded((952, 612), 20, None, '#cfd6d2')
        self.bars = [chrome(j) for j in range(len(SHOTS))]
        self.frames = {j: read_still(directory, name) for j, (name, _) in STILLS.items()}
        for j in (6, 7):
            src = self.frames[j]
            padded = Image.new('RGB', (src.width, math.ceil(src.width*570/952)), WHITE)
            padded.paste(src)
            # The supplied captures end mid-chart and mid-form. Feather only
            # the lowest fragment into the white browser surface.
            fade = Image.new('L', (1, 32))
            fade.putdata([round(255*ease(i/31)) for i in range(32)])
            padded.paste(WHITE, (0, src.height-32, src.width, src.height),
                         fade.resize((src.width, 32)))
            self.frames[j] = padded
        self.cards, self.last = pain_cards(), flow()
        self.pdf = Document(directory)
        self.paper = Image.new('RGB', SIZE, PAPER)
        self.previous = None

    def content(self, j, t, clip):
        local = t-self.starts[j]
        if j == 0:
            return before(self.cards, local)
        if j in STILLS:
            u = local/(self.starts[j+1]-self.starts[j])
            return screenshot(self.frames[j], j, u)
        if j == 5:
            return next(clip)
        if j == 8:
            return self.pdf.frame(local)
        return self.last

    def frame(self, n, clip):
        t = n/FPS
        j = max(0, bisect.bisect_right(self.starts, t)-1)
        a = ease((t-self.starts[j])/.25) if j else 1
        body = self.content(j, t, clip)
        if a < 1:
            body = Image.blend(self.previous, body, a)
        else:
            self.previous = body
        im = self.base.copy()
        window = Image.new('RGB', (952, 612), DARK)
        bar = self.bars[j]
        if a < 1:
            bar = Image.blend(self.bars[j-1], bar, a)
        window.paste(bar)
        window.paste(body, (0, 42))
        im.paste(window, (64, 388), self.mask)
        im.paste(self.rim, (64, 388), self.rim)

        d = ImageDraw.Draw(im)
        for k, color in enumerate((INK, RED)):
            y = 217+84*k
            if a == 1 or SHOTS[j-1][k] == SHOTS[j][k]:
                label(d, 64, y, SHOTS[j][k], 74, color, 'bold')
            else:
                # Two short, non-overlapping type fades keep letters readable.
                old = a < .5
                alpha = min(1., abs(a-.5)*2.4)
                tile = Image.new('RGB', (952, 84), PAPER)
                label(ImageDraw.Draw(tile), 0, 42+round((-7 if old else 7)*(1-alpha)),
                      SHOTS[j-int(old)][k], 74, color, 'bold')
                im.paste(tile, (64, y-42), Image.new('L', tile.size, round(alpha*255)))

        idx = bisect.bisect_right(self.times, t)-1
        if idx >= 0:
            lines = caption_lines(self.captions[idx][1])
            for k, s in enumerate(lines):
                label(d, 540, 1145+56*k-28*(len(lines)-1), s, 45, INK, 'medium', 'mm', 920)
        filled = round(952*min(1., t/(self.end-.65)))
        if filled:
            d.rectangle((64, 1278, 63+filled, 1282), RED)
        if t > self.end-.65:
            return Image.blend(im, self.paper, ease((t-self.end+.65)/.65))
        return im

    def render(self, work):
        wav = work/'narration.wav'
        with wave.open(str(wav), 'wb') as out:
            out.setparams((1, 2, RATE, 0, 'NONE', 'none'))
            out.writeframes(self.audio)
        # Rebuild continuous PTS from samples: loudnorm can introduce a gap
        # at the start of its final block even with the right sample count.
        samples = len(self.audio)//2 * 48000//RATE
        audio_filter = f'loudnorm=I=-16:TP=-2:LRA=7,aresample=48000,atrim=end_sample={samples},asetpts=N/SR/TB'
        cmd = FF+['-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1080x1350',
                  '-r', str(FPS), '-i', '-', '-i', str(wav),
                  '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
                  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                  '-c:v', 'libx264', '-preset', 'fast', '-crf', '15', '-threads', '6',
                  '-af', audio_filter, '-ar', '48000', '-c:a', 'aac',
                  '-b:a', '160k', '-movflags', '+faststart', str(OUT)]
        count = math.ceil(self.starts[6]*FPS)-math.ceil(self.starts[5]*FPS)
        with tour(self.directory, count) as clip, sp.Popen(cmd, stdin=sp.PIPE) as proc:
            for n in range(self.count):
                proc.stdin.write(self.frame(n, clip).tobytes())
                if n % 150 == 0:
                    print(f'{n}/{self.count}', flush=True)
        if proc.returncode:
            raise RuntimeError('Video encoding failed')


def export_frames(starts, output):
    # Decode the delivery file, including its final color conversion and compression.
    picks = [(0, 1.65), (0, 3.77), (1, 1.52), (2, 2.08),
             (3, .94), (4, .73), (5, 1.02), (5, 3.39),
             (5, 5.45), (6, 2.04), (7, 2.31), (8, .92),
             (8, 3.27), (8, 5.12), (9, 1.69), (9, 4.25)]
    keys = {1: 'beat0_chaos', 4: 'beat2_cutaway', 7: 'beat3_fpv',
            11: 'beat6_pdf', 15: 'beat7_outro'}
    select = '+'.join(f'eq(n,{round((starts[j]+dt)*FPS)})' for j, dt in picks)
    cmd = FF+['-i', str(OUT), '-vf', f"select='{select}'", '-fps_mode', 'passthrough',
              '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    sheet = Image.new('RGB', (1440, 1800))
    frames = {}
    with sp.Popen(cmd, stdout=sp.PIPE) as proc:
        for i in range(len(picks)):
            im = Image.frombytes('RGB', SIZE, proc.stdout.read(1080*1350*3))
            sheet.paste(im.resize((360, 450), LZ), (i%4*360, i//4*450))
            if i in keys:
                frames[keys[i]] = im
    if proc.returncode:
        raise RuntimeError('Frame extraction failed')
    def save(folder):
        folder.mkdir(exist_ok=True, parents=True)
        sheet.save(folder/'sheet_07_dvernik.jpg', quality=96, subsampling=0)
        for name, image in frames.items():
            image.save(folder/(name+'.png'))
        print('Frames:', folder)
    try:
        save(output)
    except PermissionError as exc:
        print(exc)
        save(Path(tempfile.mkdtemp(prefix='tmv-07-dvernik-', dir='/private/tmp')))


def verify(end):
    data = json.loads(sp.check_output([
        'ffprobe', '-v', 'error', '-show_entries',
        'stream=codec_name,width,height,avg_frame_rate,r_frame_rate,sample_rate,duration,nb_frames:format=duration,size',
        '-of', 'json', str(OUT)]))
    v, a = data['streams']
    if (v['codec_name'], v['width'], v['height'], v['avg_frame_rate'], v['r_frame_rate'],
        a['codec_name'], a['sample_rate']) != ('h264', 1080, 1350, '30/1', '30/1', 'aac', '48000'):
        raise RuntimeError(data)
    if int(v['nb_frames']) != math.ceil(end*FPS) or abs(float(a['duration'])-end) > .002:
        raise RuntimeError(data)
    print(data, 'MD5', hashlib.md5(OUT.read_bytes()).hexdigest(), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets-dir', type=Path, default=DEFAULT_ASSETS_DIR)
    parser.add_argument('--frames-dir', type=Path)
    parser.add_argument('--frames-only', action='store_true')
    args = parser.parse_args()
    if not args.assets_dir.is_dir():
        parser.error(f'Assets directory not found: {args.assets_dir}. '
                     'Set DVERNIK_ASSETS_DIR or pass --assets-dir PATH.')
    _, starts, captions, end = timeline()
    print('Shot starts:', starts, 'End:', end, flush=True)
    if not args.frames_only:
        movie = Film(args.assets_dir)
        with tempfile.TemporaryDirectory() as directory:
            movie.render(Path(directory))
    verify(end)
    export_frames(starts, args.frames_dir or args.assets_dir)
