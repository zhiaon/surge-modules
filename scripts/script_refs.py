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
