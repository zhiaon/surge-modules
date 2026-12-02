#!/usr/bin/env python3
"""Fill in "what changed" for versions that were synced before we recorded it.

The sync run now stores a per-section diff for every update it sees. Everything
that happened earlier only has a timestamp, so this script walks the upstream
repository's history for a module file and rebuilds the same records:

    commits API (1 request per module, no per-file requests)
      -> raw.githubusercontent.com/<repo>/<sha>/<path>  (no API quota)
      -> module_diff.change_record()

Only versions that really exist upstream are written. A module whose upstream
history cannot be read is left untouched instead of being given a made-up
summary.

Usage:
  python3 scripts/backfill_changelog.py --limit 40
  python3 scripts/backfill_changelog.py --slugs a,b --limit 2 --dry-run
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from urllib.parse import quote  # noqa: E402

from module_diff import change_record, parse_version  # noqa: E402
import commit_note  # noqa: E402
import script_refs  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, 'state')
CATALOGUE = os.path.join(STATE, 'catalogue.json')
HISTORY = os.path.join(STATE, 'history.json')
TOKEN = os.environ.get('GITHUB_TOKEN') or os.environ.get('SYNC_TOKEN') or ''
MAX_VERSIONS = 6


def get(url, binary=False):
    headers = {'User-Agent': 'surge-modules-backfill', 'Accept': 'application/vnd.github+json'}
    if TOKEN and 'api.github.com' in url:
        headers['Authorization'] = f'Bearer {TOKEN}'
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as r:
        data = r.read()
    return data if binary else data.decode('utf-8', 'replace')


def commit_history(repo, path, branch):
    """Newest-first commits that touched one file, without their patches."""
    q = urllib.parse.urlencode({'path': path, 'per_page': MAX_VERSIONS, 'sha': branch or 'main'})
    rows = json.loads(get(f'https://api.github.com/repos/{repo}/commits?{q}'))
    out = []
    for row in rows:
        sha = row.get('sha')
        date = ((row.get('commit') or {}).get('committer') or {}).get('date')
        if sha and date:
            out.append({'sha': sha, 'date': date,
                        'message': (row.get('commit') or {}).get('message') or ''})
    return out


def file_at(repo, sha, path):
    # Paths can contain Chinese names or spaces; the raw host needs them
    # percent-encoded, unlike the API's query parameter.
    url = f'https://raw.githubusercontent.com/{repo}/{sha}/{quote(path, safe="/")}'
    return get(url)


def rebuild(repo, path, branch, slug, current_version, current_date):
    commits = commit_history(repo, path, branch)
    if not commits:
        return None, 'no-history'
    if len(commits) == 1:
        # One revision upstream: the module has never been updated since it was
        # published, so "first listed" is the honest label.
        return [{'at': current_date, 'type': 'added', 'version': current_version}], 'added'

    def fetch(c):
        try:
            return (c, file_at(repo, c['sha'], path))
        except urllib.error.HTTPError as e:
            if e.code == 404:          # file was moved/renamed at that revision
                return (c, None)
            raise

    with ThreadPoolExecutor(max_workers=4) as pool:
        texts = list(pool.map(fetch, commits))
    # texts[0] is the newest commit. The change a commit introduced is the diff
    # against its own previous revision, so compare it with texts[i + 1].
    events = []
    for i, (c, text) in enumerate(texts):
        if text is None:
            continue
        older = texts[i + 1][1] if i + 1 < len(texts) else None
        if older is None:
            # Oldest revision we could read: no previous file to compare with.
            events.append({'at': c['date'], 'type': 'content',
                           'version': parse_version(text), 'change': None})
            continue
        change = change_record(older, text, parse_version(older), parse_version(text))
        if not change.get('sections'):
            # The body did not move: the real work happened in a referenced
            # script. Compare that file at the same two revisions.
            try:
                scripts = script_refs.diff_between(
                    text, repo, texts[i + 1][0]['sha'], c['sha'])
            except Exception:
                scripts = []
            if scripts:
                change['scripts'] = scripts
                change['kind'] = 'script-updated'
        note = commit_note.note_from_message(c.get('message'))
        events.append({'at': c['date'], 'type': 'content',
                       'version': parse_version(text), 'change': change,
                       **({'note': note} if note else {})})
    events = [e for e in events if e.get('at')]
    if not events:
        return None, 'no-events'
    # The catalogue is authoritative for the head of the list. A module without
    # a #!version= header parses as '' upstream, which is not a mismatch.
    head = events[0]
    if not head.get('version'):
        head['version'] = current_version
        head['at'] = current_date
    elif head['version'] == current_version:
        head['at'] = current_date
    # Otherwise the upstream head is simply newer than the last sync snapshot;
    # keep the real revision rather than inventing a placeholder row.
    events = [e for e in events if e.get('change') or e.get('version')][:MAX_VERSIONS]
    events.reverse()                                    # back to oldest-first, as stored
    return events, 'ok'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--limit', type=int, default=60)
    ap.add_argument('--slugs', default='')
    ap.add_argument('--missing', action='store_true',
                    help='only modules whose history has no recorded diff yet')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--sleep', type=float, default=0.15)
    args = ap.parse_args()

    catalogue = json.load(open(CATALOGUE))
    history = json.load(open(HISTORY)) if os.path.exists(HISTORY) else {}

    wanted = [s for s in args.slugs.split(',') if s]
    if wanted:
        records = [catalogue[s] for s in wanted if s in catalogue]
    else:
        records = sorted(catalogue.values(), key=lambda r: r.get('updatedAt') or '', reverse=True)
        if args.missing:
            records = [r for r in records
                       if not any(e.get('change') for e in (history.get(r['slug']) or []))]
        records = records[:args.limit]

    stats = {'ok': 0, 'skipped': 0, 'error': 0}
    for rec in records:
        slug = rec['slug']
        if rec.get('branch') == 'release' or not rec.get('path', '').endswith('.sgmodule'):
            stats['skipped'] += 1          # direct release assets have no git history
            continue
        try:
            events, why = rebuild(rec['repo'], rec['path'], rec.get('branch'),
                                  slug, rec['version'], rec['updatedAt'])
        except Exception as exc:           # network, rate limit, deleted repo
            stats['error'] += 1
            print(f'! {slug}: {str(exc)[:90]}')
            time.sleep(1.0)
            continue
        if not events:
            stats['skipped'] += 1
            continue
        stats['ok'] += 1
        history[slug] = events[-20:]
        print(f'✓ {slug}: {len(events)} 个版本')
        time.sleep(args.sleep)

    if not args.dry_run:
        json.dump(history, open(HISTORY, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f"补全 {stats['ok']} · 跳过 {stats['skipped']} · 出错 {stats['error']}")
    return 0


if __name__ == '__main__':
    sys.exit(main())
