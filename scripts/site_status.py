"""Public run snapshots for the static Updates page; no per-repo data leaves CI.

Workflow integration: run sync_upstream.py and check_health.py with
--record-site-status. Publish dist/data/status.json via the existing static
build. Each completed run publishes its own timestamp, even with no changes.
Health commits state/script-link-check.json alongside its health snapshot.
"""
from datetime import datetime, timezone
import json
from pathlib import Path
from tempfile import NamedTemporaryFile

SCAN_FILE = 'upstream-scan.json'
RULESET_SCAN_FILE = 'ruleset-scan.json'
LINK_FILE = 'script-link-check.json'
STAMP = '%Y-%m-%dT%H:%M:%SZ'


def utc_now():
    return datetime.now(timezone.utc).strftime(STAMP)


def write_json(path, payload):
    path = Path(path)
    with NamedTemporaryFile(mode='w', encoding='utf-8', dir=path.parent,
                           prefix=f'.{path.name}.', delete=False) as f:
        temp = Path(f.name)
        try:
            json.dump(payload, f, separators=(',', ':'))
            f.write('\n')
            f.close()
            temp.replace(path)
        finally:
            temp.unlink(missing_ok=True)


def read_json(path):
    try:
        with path.open(encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def timestamp(value):
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.strptime(value, STAMP)
    except ValueError:
        return None
    return value if parsed.strftime(STAMP) == value else None


def counts(data, *keys):
    if not all(type(data.get(key)) is int and 0 <= data[key] <= 2**53 - 1 for key in keys):
        return None
    return {key: data[key] for key in keys}


def public_scan(data):
    if not isinstance(data, dict):
        return None
    at = timestamp(data.get('attemptedAt'))
    if not at or type(data.get('hadErrors')) is not bool:
        return None
    success = data.get('lastSuccess')
    previous = None
    if isinstance(success, dict):
        completed = timestamp(success.get('completedAt'))
        totals = counts(success, 'added', 'updated', 'removed')
        if completed and totals is not None and completed <= at:
            previous = {'completedAt': completed, **totals}
    if not data['hadErrors'] and (previous is None or previous['completedAt'] != at):
        return None
    return {'attemptedAt': at, 'hadErrors': data['hadErrors'], 'lastSuccess': previous}


def public_links(data):
    if not isinstance(data, dict):
        return None
    at = timestamp(data.get('completedAt'))
    totals = counts(data, 'checked', 'missing', 'inconclusive', 'relativeRefs', 'missingFiles')
    if not at or totals is None or totals['missing'] + totals['inconclusive'] > totals['checked']:
        return None
    # Dead scripts that belong to modules already hidden from the site. They are
    # reported separately so the headline numbers only describe what a visitor can
    # actually install. Snapshots written before this field existed default to 0.
    hidden = data.get('hiddenMissing', 0)
    if type(hidden) is not int or not 0 <= hidden <= 2**53 - 1:
        hidden = 0
    return {'completedAt': at, **totals, 'hiddenMissing': hidden}


def record_scan(state, report, at):
    path = Path(state) / SCAN_FILE
    previous = public_scan(read_json(path))
    totals = {public: len(report[internal]) for public, internal in
              [('added', 'new'), ('updated', 'updated'), ('removed', 'removed')]}
    success = {'completedAt': at, **totals}
    had_errors = bool(report['errors'])
    write_json(path, {'attemptedAt': at, 'hadErrors': had_errors,
                     'lastSuccess': (previous or {}).get('lastSuccess') if had_errors else success})


def public_ruleset_scan(data):
    if not isinstance(data, dict):
        return None
    at = timestamp(data.get('attemptedAt'))
    if not at or type(data.get('hadErrors')) is not bool:
        return None
    success = data.get('lastSuccess')
    previous = None
    if isinstance(success, dict):
        completed = timestamp(success.get('completedAt'))
        totals = counts(success, 'added', 'updated', 'removed', 'total', 'sources')
        if completed and totals is not None and completed <= at:
            previous = {'completedAt': completed, **totals}
    if not data['hadErrors'] and (previous is None or previous['completedAt'] != at):
        return None
    return {'attemptedAt': at, 'hadErrors': data['hadErrors'], 'lastSuccess': previous}


def record_ruleset_scan(state, report, at, *, total, sources):
    """Ruleset sync snapshot. `report` uses the sync_rulesets.py shape
    (added/updated/removed/errors lists); same failure semantics as modules."""
    path = Path(state) / RULESET_SCAN_FILE
    previous = public_ruleset_scan(read_json(path))
    success = {
        'completedAt': at,
        'added': len(report.get('added') or []),
        'updated': len(report.get('updated') or []),
        'removed': len(report.get('removed') or []),
        'total': total,
        'sources': sources,
    }
    had_errors = bool(report.get('errors'))
    write_json(path, {'attemptedAt': at, 'hadErrors': had_errors,
                      'lastSuccess': (previous or {}).get('lastSuccess') if had_errors else success})


def record_links(state, verdicts, *, at, relative_refs, missing_files, hidden_missing=0):
    write_json(Path(state) / LINK_FILE, {
        'completedAt': at,
        'checked': len(verdicts),
        'missing': sum(verdict == 'gone' for verdict in verdicts.values()),
        'inconclusive': sum(verdict == 'unknown' for verdict in verdicts.values()),
        'relativeRefs': relative_refs,
        'missingFiles': missing_files,
        'hiddenMissing': hidden_missing,
    })


def write_public_status(state, output):
    state = Path(state)
    write_json(output, {'schemaVersion': 1,
                        'upstream': public_scan(read_json(state / SCAN_FILE)),
                        'rulesets': public_ruleset_scan(read_json(state / RULESET_SCAN_FILE)),
                        'links': public_links(read_json(state / LINK_FILE))})
