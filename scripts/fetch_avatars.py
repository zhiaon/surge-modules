"""Resolve every repo owner to the avatar URL GitHub redirects to.

`https://github.com/<owner>.png` is a 302 to avatars.githubusercontent.com, so
each card used to pay two round trips — and on a phone in China both hops are
slow. Owners are few (about 40) and their avatar URLs are stable, so resolve
them once here and ship the map as dist/data/avatars.json; the browser then
connects straight to the CDN.

Cached in state/avatars.json: a resolved owner is never looked up again. A
failure is simply not cached, so the next run retries it.
"""
import concurrent.futures
import json
import os
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, 'state')
OUT = os.path.join(ROOT, 'dist', 'data')
CACHE = os.path.join(STATE, 'avatars.json')
SIZE = 72
UA = 'surge-modules-avatar-resolver/1.0'


def resolve(owner):
    url = f'https://github.com/{owner}.png?size={SIZE}'
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=12) as r:
        final = r.geturl()
        if 'avatars.githubusercontent.com' not in final:
            return None
        return final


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

    published = {o: cache[o] for o in owners if cache.get(o)}
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'avatars.json'), 'w', encoding='utf-8') as f:
        json.dump(published, f, ensure_ascii=False, separators=(',', ':'))

    missing = [o for o in owners if o not in published]
    print(f'已发布 {len(published)} 个作者头像地址' + (f'，未解析 {missing[:3]}' if missing else ''))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
