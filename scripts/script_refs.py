#!/usr/bin/env python3
"""Track the script files a module points at.

Plenty of modules are thin wrappers: their .sgmodule body is a [Script] block
whose real logic lives in a separate .js. Bumping only that file leaves the
module file untouched, and a diff of the module file alone would report
"version bump only" for an update that actually changed behaviour.

So the sync run also hashes each referenced script and remembers it. A hash
change is reported as a script update; the first sighting only records the
hash, because claiming a change we never compared would be a guess.
"""
import difflib
import hashlib
import re
import urllib.request

SCRIPT_PATH = re.compile(r'script-path\s*=\s*([^\s,]+)', re.I)
MAX_SCRIPTS = 4
MAX_BYTES = 512 * 1024


def urls(text):
    """Absolute script URLs referenced by the module, de-duplicated, capped."""
    out = []
    for match in SCRIPT_PATH.finditer(text or ''):
        url = match.group(1).strip().strip('"\'')
        if url.startswith(('http://', 'https://')) and url not in out:
            out.append(url)
    return out[:MAX_SCRIPTS]


def _digest(url, timeout=20):
    req = urllib.request.Request(url, headers={'User-Agent': 'surge-modules-sync'})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return hashlib.sha256(resp.read(MAX_BYTES)).hexdigest()


def changed(text, cache, fetch=None):
    """Return [{name, url}] whose bytes differ from the recorded hash.

    `cache` is mutated in place; the caller persists it only when the run is
    allowed to write.
    """
    fetch = fetch or _digest
    out = []
    for url in urls(text):
        try:
            digest = fetch(url)
        except Exception:
            # A script that cannot be read is unknown, not unchanged.
            continue
        previous = cache.get(url)
        cache[url] = digest
        if previous and previous != digest:
            out.append({'name': url.rsplit('/', 1)[-1], 'url': url})
    return out


RAW = re.compile(r'^https://raw\.githubusercontent\.com/([^/]+)/([^/]+)/[^/]+/(.+)$')


def _read(url, timeout=20):
    req = urllib.request.Request(url, headers={'User-Agent': 'surge-modules-sync'})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read(MAX_BYTES).decode('utf-8', 'replace')


def _raw_at(repo, sha, path):
    from urllib.parse import quote
    return f'https://raw.githubusercontent.com/{repo}/{sha}/{quote(path, safe="/")}'


def line_diff(old, new, max_samples=3, width=160):
    """What one script revision changed: counts plus a few changed lines.

    A hash says "something moved"; the lines are what a reader can actually use
    ("subtitle: '签到成功' -> ''").
    """
    a = (old or '').splitlines()
    b = (new or '').splitlines()
    added = removed = 0
    samples = []
    pending = []
    for line in difflib.unified_diff(a, b, n=0, lineterm=''):
        if line.startswith('---') or line.startswith('+++') or line.startswith('@@'):
            continue
        if line.startswith('-'):
            pending.append(line[1:].strip()[:width])
            removed += 1
        elif line.startswith('+'):
            added += 1
            if len(samples) < max_samples:
                samples.append({
                    'old': pending.pop(0) if pending else '',
                    'new': line[1:].strip()[:width],
                })
        if len(pending) > 3:
            pending = pending[1:]
    return {'added': added, 'removed': removed, 'samples': samples}


def diff_between(text, repo, older_sha, newer_sha, read=_read):
    """Diff each referenced script at two revisions of the same repository.

    Scripts hosted elsewhere are skipped here; the hash cache still notices that
    they changed, it just cannot show the lines.
    """
    if not (older_sha and newer_sha):
        return []
    out = []
    for url in urls(text):
        m = RAW.match(url)
        if not m or f'{m.group(1)}/{m.group(2)}'.lower() != repo.lower():
            continue
        path = m.group(3)
        try:
            old = read(_raw_at(repo, older_sha, path))
            new = read(_raw_at(repo, newer_sha, path))
        except Exception:
            continue
        d = line_diff(old, new)
        if d['added'] or d['removed']:
            out.append({'name': path.rsplit('/', 1)[-1], 'url': url, **d})
    return out
