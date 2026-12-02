#!/usr/bin/env python3
"""Structural diff for a Surge module file.

The changelog page has to answer "what actually changed in this version", not
repeat the module's one-line description. A module file is a flat list of
[Section] blocks, so a per-section line diff is both cheap and meaningful:
"+2 rules, -1 MITM host, a new script".

Used by sync_upstream.py (which still has the previous file on disk when it
overwrites it) and by backfill_changelog.py (which reads older revisions from
the upstream repository).
"""
import re

_SECTION = re.compile(r'^\[([^\]]+)\]$')

# Order sections the way a reader scans a module file. Anything else is kept
# after these, alphabetically, so an unusual section is never dropped.
SECTION_ORDER = [
    'General', 'Rule', 'URL Rewrite', 'Map Local', 'Host',
    'Header Rewrite', 'Body Rewrite', 'Script', 'MITM', 'Panel',
]


def parse_sections(text):
    """Section name -> set of significant (non-comment, non-blank) lines."""
    out = {}
    cur = None
    for raw in (text or '').replace('\r\n', '\n').split('\n'):
        line = raw.strip()
        m = _SECTION.match(line)
        if m:
            cur = m.group(1).strip()
            out.setdefault(cur, set())
            continue
        if not line or line.startswith('#') or line.startswith(';'):
            continue
        if cur is not None:
            out[cur].add(line)
    return out


def diff_sections(old_text, new_text):
    """{'added': n, 'removed': n, 'sections': {name: {'added': a, 'removed': r}}}."""
    a, b = parse_sections(old_text), parse_sections(new_text)
    by_section = {}
    added = removed = 0
    for section in sorted(set(a) | set(b), key=_sort_key):
        plus = len(b.get(section, set()) - a.get(section, set()))
        minus = len(a.get(section, set()) - b.get(section, set()))
        if plus or minus:
            by_section[section] = {'added': plus, 'removed': minus}
            added += plus
            removed += minus
    return {'added': added, 'removed': removed, 'sections': by_section}


def _sort_key(name):
    try:
        return (SECTION_ORDER.index(name), '')
    except ValueError:
        return (len(SECTION_ORDER), name)


def parse_version(text):
    m = re.search(r'^#!\s*version\s*=\s*(.+)$', text or '', re.M | re.I)
    return m.group(1).strip()[:32] if m else ''


def change_record(old_text, new_text, old_version=None, new_version=None):
    """A compact, JSON-serialisable record of one module revision."""
    diff = diff_sections(old_text, new_text)
    rec = {
        'version': (new_version if new_version is not None else parse_version(new_text)) or '',
        'fromVersion': (old_version if old_version is not None else parse_version(old_text)) or '',
        'added': diff['added'],
        'removed': diff['removed'],
        'sections': diff['sections'],
    }
    # A version bump with an identical body still counts as an update, but the
    # UI should say so instead of showing an empty change list.
    if not diff['sections']:
        if old_version and new_version and old_version != new_version:
            rec['kind'] = 'version-only'
        else:
            rec['kind'] = 'no-visible-change'
    else:
        rec['kind'] = 'content'
    return rec
