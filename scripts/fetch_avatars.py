"""Resolve every repo owner to an avatar and copy it into the static bundle.

Remote GitHub avatars are a second origin, often slow or blocked on mobile
networks in China, so a refreshed page waits on avatars after the cards are
already painted. Resolve each owner once, cache the image itself under
state/avatar-images/, and publish the bytes at /avatars/<owner>.<ext> in the
same Cloudflare Pages deployment.

state/avatars.json still caches the resolved GitHub CDN URL (used as fallback
when the image could not be downloaded and so a later run can retry).
"""
import concurrent.futures
import json
import os
import re
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, 'state')
OUT = os.path.join(ROOT, 'dist', 'data')
OUT_AVATARS = os.path.join(ROOT, 'dist', 'avatars')
CACHE = os.path.join(STATE, 'avatars.json')
IMAGES = os.path.join(STATE, 'avatar-images')
SIZE = 144
UA = 'surge-modules-avatar-resolver/1.0'


def resolve(owner):
    url = f'https://github.com/{owner}.png?size={SIZE}'
    try:
        req = urllib.request.Request(url, headers={'User-Agent': UA})
        with urllib.request.urlopen(req, timeout=12) as r:
            final = r.geturl()
            if 'avatars.githubusercontent.com' in final:
                return final
    except Exception:
        pass
    # Some owners (e.g. BiliUniverse) have a direct CDN endpoint even though
    # github.com/<owner>.png answers 404.
    direct = f'https://avatars.githubusercontent.com/{owner}?size={SIZE}'
    try:
        req = urllib.request.Request(direct, headers={'User-Agent': UA})
        with urllib.request.urlopen(req, timeout=12) as r:
            if r.status == 200:
                return r.geturl()
    except Exception:
        pass
    return None


def safe_name(owner):
    return re.sub(r'[^A-Za-z0-9._-]+', '_', owner)


def sized(url):
    if re.search(r'([?&](?:s|size)=)\d+', url):
        return re.sub(r'([?&](?:s|size)=)\d+', rf'\g<1>{SIZE}', url)
    return url + ('&' if '?' in url else '?') + f's={SIZE}'


def image_ext(data):
    if data.startswith(b'\x89PNG\r\n\x1a\n'):
        return 'png'
    if data.startswith(b'\xff\xd8\xff'):
        return 'jpg'
    if data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        return 'webp'
    return None


def find_image(owner):
    base = os.path.join(IMAGES, safe_name(owner))
    for ext in ('png', 'jpg', 'webp'):
        path = f'{base}.{ext}'
        if os.path.isfile(path) and os.path.getsize(path) > 200:
            return path
    return None


def download(owner, url):
    req = urllib.request.Request(sized(url), headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=20) as r:
        data = r.read()
    ext = image_ext(data)
    if not ext or len(data) < 200:
        return None
    os.makedirs(IMAGES, exist_ok=True)
    path = os.path.join(IMAGES, f'{safe_name(owner)}.{ext}')
    tmp = path + '.tmp'
    with open(tmp, 'wb') as f:
        f.write(data)
    os.replace(tmp, path)
    return path


def main():
    catalogue = json.load(open(os.path.join(STATE, 'catalogue.json'), encoding='utf-8'))
    owners = {(rec.get('repo') or '').split('/')[0] for rec in catalogue.values()}
    # Rule set cards show their upstream source's GitHub avatar too.
    rulesets_path = os.path.join(STATE, 'rulesets.json')
    if os.path.exists(rulesets_path):
        try:
            rulesets = json.load(open(rulesets_path, encoding='utf-8'))
            for source in rulesets.get('sources') or []:
                url = source.get('url') or ''
                if 'github.com/' in url:
                    owner = url.split('github.com/', 1)[1].split('/', 1)[0]
                    if owner:
                        owners.add(owner)
        except (ValueError, AttributeError):
            pass
    owners = sorted(owners - {''})

    cache = {}
    if os.path.exists(CACHE):
        try:
            cache = json.load(open(CACHE, encoding='utf-8'))
        except ValueError:
            cache = {}

    todo = [o for o in owners if not cache.get(o)]
    print(f'作者 {len(owners)} 个 · 已缓存 {len(owners) - len(todo)} · 待解析 {len(todo)}', flush=True)

    if todo:
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
            futures = {pool.submit(resolve, o): o for o in todo}
            for future in concurrent.futures.as_completed(futures):
                owner = futures[future]
                try:
                    url = future.result()
                except Exception:
                    continue
                if url:
                    cache[owner] = url

        with open(CACHE, 'w', encoding='utf-8') as f:
            json.dump(cache, f, ensure_ascii=False, indent=1, sort_keys=True)

    # Download any avatar image not already cached locally.
    need_download = []
    for owner in owners:
        path = find_image(owner)
        if path:
            continue
        url = cache.get(owner)
        if url:
            need_download.append((owner, url))
    if need_download:
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
            futures = {pool.submit(download, o, u): o for o, u in need_download}
            for future in concurrent.futures.as_completed(futures):
                try:
                    future.result()
                except Exception:
                    continue

    os.makedirs(OUT, exist_ok=True)
    os.makedirs(OUT_AVATARS, exist_ok=True)
    published = {}
    local_count = 0
    for owner in owners:
        path = find_image(owner)
        if path:
            filename = os.path.basename(path)
            with open(path, 'rb') as fi, open(os.path.join(OUT_AVATARS, filename), 'wb') as fo:
                fo.write(fi.read())
            published[owner] = f'/avatars/{filename}'
            local_count += 1
        elif cache.get(owner):
            published[owner] = cache[owner]

    with open(os.path.join(OUT, 'avatars.json'), 'w', encoding='utf-8') as f:
        json.dump(published, f, ensure_ascii=False, separators=(',', ':'))

    # Inline the tiny map into index.html so the first render already knows the
    # avatar URL: otherwise cards draw fallback letters until avatars.json
    # finishes a separate round trip, then start the image requests.
    index_path = os.path.join(ROOT, 'dist', 'index.html')
    if os.path.exists(index_path):
        html = open(index_path, encoding='utf-8').read()
        tag = ('<script id="surge-avatar-map">window.__SURGE_AVATAR_MAP__='
               + json.dumps(published, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
               + '</script>')
        html = re.sub(r'<script id="surge-avatar-map">.*?</script>', '', html, flags=re.S)
        if '</head>' in html:
            html = html.replace('</head>', tag + '</head>', 1)
            with open(index_path, 'w', encoding='utf-8') as f:
                f.write(html)

    missing = [o for o in owners if o not in published]
    print(f'已发布 {len(published)} 个头像（本地 {local_count}）' + (f'，未解析 {missing[:3]}' if missing else ''))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
