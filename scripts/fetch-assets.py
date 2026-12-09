import concurrent.futures
import html
import io
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SPECIES = {
    'tiger': 'Siberian tiger',
    'orangutan': 'Bornean orangutan',
    'elephant': 'African bush elephant',
    'whale': 'Blue whale',
    'turtle': 'Hawksbill sea turtle',
    'panda': 'Red panda',
    'gorilla': 'Mountain gorilla',
    'leopard': 'Snow leopard',
    'rhino': 'Black rhinoceros',
    'axolotl': 'Axolotl',
    'lynx': 'Iberian lynx',
    'penguin': 'Southern rockhopper penguin',
}

def request(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'NaturaSchoolProject/1.0 (educational wildlife website)'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=35) as response:
                return response.read()
        except Exception:
            if attempt == 3:
                raise
            time.sleep(3 * (attempt + 1))

def api(domain, params):
    return json.loads(request(f'https://{domain}/w/api.php?' + urllib.parse.urlencode(params)))

def clean(text):
    return html.unescape(re.sub('<[^>]+>', '', text)).strip()

def fetch_species(item):
    name, title = item
    info = api('en.wikipedia.org', {'action': 'query', 'titles': title, 'prop': 'pageimages', 'format': 'json', 'pithumbsize': 1600, 'redirects': 1})
    page = next(iter(info['query']['pages'].values()))
    source = page['thumbnail']['source']
    raw = request(source)
    image = Image.open(io.BytesIO(raw)).convert('RGB')
    image.thumbnail((1800, 1800))
    image.save(ROOT / 'assets' / f'{name}.jpg', quality=88, optimize=True)
    filename = page['pageimage']
    metadata = api('commons.wikimedia.org', {'action': 'query', 'titles': f'File:{filename}', 'prop': 'imageinfo', 'iiprop': 'extmetadata|url', 'format': 'json'})
    detail = next(iter(metadata['query']['pages'].values()))['imageinfo'][0]
    ext = detail.get('extmetadata', {})
    credit = {'file': f'{name}.jpg', 'title': filename, 'source': detail['descriptionurl'], 'original': detail['url'], 'author': clean(ext.get('Artist', {}).get('value', 'See original file page')), 'license': clean(ext.get('LicenseShortName', {}).get('value', 'See original file page')), 'licenseUrl': ext.get('LicenseUrl', {}).get('value', ''), 'changes': 'Resized and converted to JPEG for the website.'}
    print(name + ': ' + credit['license'], flush=True)
    return credit

if __name__ == '__main__':
    credit_file = ROOT / 'assets' / 'credits.json'
    credits = json.loads(credit_file.read_text(encoding='utf-8')) if credit_file.exists() else []
    fetched = {credit['file'] for credit in credits}
    pending = {name: title for name, title in SPECIES.items() if f'{name}.jpg' not in fetched}
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
        futures = {pool.submit(fetch_species, item): item[0] for item in pending.items()}
        for future in concurrent.futures.as_completed(futures):
            try:
                credits.append(future.result())
            except Exception as error:
                print(f'FAILED {futures[future]}: {error}', flush=True)
    for name, photo in {'forest': 'photo-1441974231531-c6227db76b6e', 'hero': 'photo-1561731216-c3a4d99437d5'}.items():
        source = 'https://images.unsplash.com/' + photo
        if not (ROOT / 'assets' / f'{name}.jpg').exists():
            (ROOT / 'assets' / f'{name}.jpg').write_bytes(request(source + '?auto=format&fit=crop&w=1800&q=85'))
        if f'{name}.jpg' not in fetched:
            credits.append({'file': f'{name}.jpg', 'source': source, 'author': 'See Unsplash original image', 'license': 'Unsplash License', 'licenseUrl': 'https://unsplash.com/license'})
    serialized = json.dumps(credits, indent=2, ensure_ascii=False)
    credit_file.write_text(serialized, encoding='utf-8')
    (ROOT / 'js' / 'credits.js').write_text('NATURA.photoCredits = ' + serialized + ';\n', encoding='utf-8')
