#!/usr/bin/env python3
"""Turn an upstream commit message into a one-line "what changed".

Most publishers write what they did ("蛋蛋不语: MITM 域名补全"); some tooling
writes only "Update X to v1.2.3". The latter tells a reader nothing, so it is
dropped rather than shown as if it were a summary.
"""
import re

# Messages that appear on every allowlist repo and say nothing about content.
NOISE = re.compile(
    r'^(sync|source sync|docs|chore|merge|revert|bump)\b'
    r'|^update .{0,60}? to v?[\d.]+\s*$'
    r'|^更新模块\b'
    r'|^更新(版本|到)\b',
    re.I,
)

MAX_LEN = 140


def note_from_message(message):
    if not message:
        return ''
    # First non-empty line; the body is a description, not a summary.
    for raw in str(message).splitlines():
        line = raw.strip().lstrip('-*# ').strip()
        if not line:
            continue
        if len(line) > MAX_LEN:
            line = line[:MAX_LEN].rstrip() + '…'
        if len(line) < 4 or NOISE.search(line):
            return ''
        return line
    return ''
