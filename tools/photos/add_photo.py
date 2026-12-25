"""
Adds one photo from Wikimedia Commons to a car.

    python tools/photos/add_photo.py byd-seal front34 "File:BYD Seal 001.jpg" --facing left

It checks the licence, saves the photo in two sizes, cuts the car out, measures the colour of its paint,
and writes the credit into data/photos.json. Needs Python 3.11 or newer and tools/photos/requirements.txt.
The first cut-out downloads a model of about 470 MB.
"""
import argparse, html, io, json, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

import numpy as np
import pillow_avif  # noqa: F401  teaches Pillow to write AVIF
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
PHOTOS, CUTS, LIST = ROOT / 'public/photos', ROOT / 'public/cut', ROOT / 'data/photos.json'
OUTSIDE = ['front34', 'front', 'side', 'rear34', 'rear']
ANGLES = ['front34', 'side', 'rear34', 'front', 'rear', 'dash', 'front-seats', 'rear-seats', 'third-row', 'boot', 'screen', 'wheel', 'light', 'charge-port', 'engine', 'detail']
AGENT = {'User-Agent': 'car-photo-tool/1.0 (python-urllib)'}


def fetch(url: str) -> bytes:
    """Commons sometimes answers "too many requests" and says how long to wait."""
    for last in (False, False, False, True):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or last:
                raise
            time.sleep(min(int(e.headers.get('Retry-After') or 15), 120) + 1)


def commons(title: str) -> dict:
    """The picture's address, size, author and licence."""
    q = {'action': 'query', 'titles': title, 'prop': 'imageinfo', 'iiprop': 'url|extmetadata', 'iiurlwidth': 1280, 'format': 'json', 'formatversion': 2}
    page = json.loads(fetch('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(q)))['query']['pages'][0]
    if 'imageinfo' not in page:
        sys.exit(f'Commons has no file called {title}')
    info, meta = page['imageinfo'][0], page['imageinfo'][0]['extmetadata']
    text = lambda k: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', meta.get(k, {}).get('value', '')))).strip()
    return {'image': info.get('thumburl') or info['url'], 'source': info['descriptionurl'], 'author': text('Artist')[:80] or 'Author named on the source page',
            'license': text('LicenseShortName'), 'license_url': text('LicenseUrl').replace('http://', 'https://')}


def licence_name(short: str) -> str:
    """Only licences that allow changes and any use. Everything else stops here."""
    low = short.lower()
    if low.startswith('cc0'):
        return 'CC0'
    if low.startswith(('public domain', 'pd')):
        return 'Public domain'
    m = re.match(r'cc[ -]by(-sa)?[ -]([\d.]+)', low)
    if not m or 'nc' in low or 'nd' in low:
        sys.exit(f'We cannot use a photo with this licence: {short}')
    return f"CC BY{(m[1] or '').upper()} {m[2]}"


def save(im: Image.Image, path: Path, quality: int):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, format='AVIF', quality=quality, speed=5)


def mask(im: Image.Image) -> Image.Image:
    """BiRefNet draws the outline of the car."""
    import cv2, onnxruntime
    from huggingface_hub import hf_hub_download
    onnxruntime.set_default_logger_severity(3)
    net = onnxruntime.InferenceSession(hf_hub_download('onnx-community/BiRefNet-ONNX', 'onnx/model_fp16.onnx'), providers=onnxruntime.get_available_providers())
    x = np.asarray(im.resize((1024, 1024), Image.BICUBIC), dtype=np.float32) / 255
    x = ((x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).transpose(2, 0, 1)[None]
    inp = net.get_inputs()[0]
    out = net.run(None, {inp.name: x.astype(np.float16 if 'float16' in inp.type else np.float32)})[-1][0, 0].astype(np.float32)
    if out.min() < 0 or out.max() > 1.01:
        out = 1 / (1 + np.exp(-out))
    a = np.asarray(Image.fromarray((out * 255).astype(np.uint8)).resize(im.size, Image.BICUBIC)).astype(np.float32)
    a = np.clip((a - 18) / 220, 0, 1) * 255
    # keep the car itself, drop specks and other cars
    n, label, stats, _ = cv2.connectedComponentsWithStats((a > 110).astype(np.uint8), connectivity=8)
    if n > 2:
        big = 1 + int(np.argmax(stats[1:, 4]))
        a = a * cv2.dilate((label == big).astype(np.uint8), np.ones((9, 9), np.uint8))
    return Image.fromarray(a.astype(np.uint8))


def paint(car: Image.Image) -> list[float]:
    """Hue and strength of the bodywork, for the colour of the page. Glass, tyres and highlights are left out."""
    im = car.copy(); im.thumbnail((260, 260))
    x = np.asarray(im, dtype=np.float32) / 255
    y = np.arange(x.shape[0])[:, None] / x.shape[0]
    p = x[..., :3][(x[..., 3] > 0.9) & (y > 0.18) & (y < 0.82)]
    if len(p) < 200:
        return [227, 0.024]
    lin = np.where(p <= 0.04045, p / 12.92, ((p + 0.055) / 1.055) ** 2.4)
    lms = np.cbrt(lin @ np.array([[0.4122214708, 0.2119034982, 0.0883024619], [0.5363325363, 0.6806995451, 0.2817188376], [0.0514459929, 0.1073969566, 0.6299787005]]))
    L, a, b = (lms @ np.array([[0.2104542553, 1.9779984951, 0.0259040371], [0.7936177850, -2.4285922050, 0.7827717662], [-0.0040720468, 0.4505937099, -0.8086757660]])).T
    ok = (L > 0.24) & (L < 0.97); a, b = a[ok], b[ok]
    chroma = np.hypot(a, b); strong = chroma > max(0.035, np.quantile(chroma, 0.55))
    if strong.mean() > 0.16 and np.median(chroma[strong]) > 0.045:   # a coloured car: take its most common colour
        grid = np.histogram2d(a[strong], b[strong], bins=24, range=[[-0.3, 0.3]] * 2)[0]
        i, j = np.unravel_index(grid.argmax(), grid.shape)
        near = np.hypot(a + 0.3 - (i + 0.5) * 0.025, b + 0.3 - (j + 0.5) * 0.025) < 0.05
        a, b = a[near], b[near]
    a, b = float(np.median(a)), float(np.median(b))
    return [round(float(np.degrees(np.arctan2(b, a))) % 360), round(float(np.interp(np.hypot(a, b), [0, 0.01, 0.04, 0.12, 0.22], [0.024, 0.027, 0.036, 0.046, 0.05])), 4)]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('car', help='the file name in data/cars, without .json'); ap.add_argument('angle', choices=ANGLES); ap.add_argument('title', help='the name of the file on Wikimedia Commons')
    ap.add_argument('--facing', choices=['left', 'right'], help='which way the front of the car points in the photo')
    ap.add_argument('--note', help='shown with the photo, such as "The Chinese model"'); ap.add_argument('--shows', choices=['older', 'newer', 'sister', 'trim'], help='set it when the picture clearly shows another car than the one sold here'); ap.add_argument('--no-cut', action='store_true', help='keep the photo whole')
    o = ap.parse_args()
    if not (ROOT / f'data/cars/{o.car}.json').exists():
        sys.exit(f'There is no car called {o.car}')
    photos = json.loads(LIST.read_text('utf-8')); mine = photos.get(o.car, [])
    info = commons(o.title if o.title.startswith('File:') else f'File:{o.title}'); licence = licence_name(info['license'])
    if any(p['source'] == info['source'] for p in mine):
        sys.exit('This car already has that photo')
    im = Image.open(io.BytesIO(fetch(info['image']))).convert('RGB'); im.thumbnail((1280, 1100), Image.LANCZOS)
    n = 1 + sum(p['angle'] == o.angle for p in mine); name = f'{o.car}-{o.angle}{"" if n == 1 else f"-{n}"}'
    while (PHOTOS / f'{name}.avif').exists():
        name += 'b'
    rec = {'file': name, 'w': im.width, 'h': im.height}; middle = im.width / 2, im.height / 2
    if o.angle in OUTSIDE and not o.no_cut:
        car = im.convert('RGBA'); car.putalpha(mask(im)); box = car.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()
        rec['box'] = [round(v / s, 3) for v, s in zip(box, im.size * 2)]; middle = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
        car = car.crop(box); car.thumbnail((1100, 1100), Image.LANCZOS); save(car, CUTS / f'{name}.avif', 58)
        rec['cut'] = list(car.size); rec['paint'] = paint(car); small = car.copy(); small.thumbnail((560, 560), Image.LANCZOS); save(small, CUTS / f'{name}-s.avif', 56)
    save(im, PHOTOS / f'{name}.avif', 47)
    w = min(im.width, im.height * 1.5); h = w / 1.5; x = min(max(0, middle[0] - w / 2), im.width - w); y = min(max(0, middle[1] - h / 2), im.height - h)
    save(im.crop((int(x), int(y), int(x + w), int(y + h))).resize((480, 320), Image.LANCZOS), PHOTOS / f'{name}-s.avif', 50)
    rec |= {'angle': o.angle, 'facing': o.facing, 'author': info['author'], 'license': licence, 'source': info['source']}
    if licence.startswith('CC BY') and info['license_url'].startswith('https://creativecommons.org/licenses/'):
        rec['license_url'] = info['license_url']
    if o.note:
        rec['note'] = o.note
    if o.shows:
        rec['shows'] = o.shows
    photos[o.car] = sorted([*mine, rec], key=lambda p: ANGLES.index(p['angle']))
    LIST.write_text(json.dumps(dict(sorted(photos.items())), ensure_ascii=False, indent=1) + '\n', 'utf-8', newline='\n')
    print(f'Added {name}. Look at public/cut/{name}.avif: if something sticks to the car, take the entry out of data/photos.json and run this again with --no-cut.')


if __name__ == '__main__':
    main()
