#!/usr/bin/env python3
"""Regenerates app/src/main/assets/www/slink-data.js (Social Link schedule and answers).

    git clone https://github.com/imcrazytwkr/persona-guide
    python3 -I tools/gen_slink_data.py persona-guide

The source files are an adaptation of Megami Tensei Wiki articles, CC BY-SA 3.0, so the generated file is
CC BY-SA 3.0 too (not the MIT licence of the rest of this repository). Keep the notice in the output.

The TypeScript files are read as text with the small literal parser below; nothing from the clone is run.
Output is keyed by the source file name. `ids` are the save file's Social Link ids (p4g-core.js).
"""
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WWW = ROOT / 'app/src/main/assets/www'
DATA = 'src/lib/data/p4g/slinks'
WIKI = 'https://megamitensei.fandom.com/wiki/Social_Link/'

# source file -> (save ids, plain id first and romance id second)
IDS = {
    'fool': [1], 'magician': [7], 'priestess': [5, 6], 'empress': [20], 'emperor': [10], 'hierophant': [8],
    'lovers': [3, 4], 'chariot': [11, 12], 'justice': [2], 'hermit': [13], 'fortune': [14, 15],
    'strength-basketball': [16], 'strength-soccer': [17], 'hanged': [18], 'death': [19], 'temperance': [29],
    'devil': [9], 'tower': [23], 'star': [24], 'moon': [21, 22], 'sun-drama': [25, 26], 'sun-band': [27, 28],
    'judgement': [30], 'aeon': [33, 34], 'jester': [31, 32],
}
ROMANCE = {6, 4, 12, 15, 22, 26, 28, 34}

DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
EVERY_DAY = list(range(7))
# availability sentences that are not a list of weekdays; the whole sentence must match
SPECIAL = {
    'Ranks up automatically with story events. Points cannot be earned.': {'story': 1},
    'Ranks up automatically with story events. Dialogue does not grant points.': {'story': 1},
    'Any time the Velvet Room is accessible. Advancing the link does not spend time.':
        {'when': [['day', EVERY_DAY]]},
    'Every afternoon. Accepting a wish does not spend the day; reporting it does.': {'when': [['day', EVERY_DAY]]},
    'Ranks 1–2 daytime, ranks 3–5 nighttime, rank 6 daytime. After rank 6, progresses with the story.':
        {'byRank': {'1': 'day', '2': 'day', '3': 'night', '4': 'night', '5': 'night', '6': 'day'}},
}
WEEKLY = re.compile(r'(Daytime|Nighttime) on ([A-Za-z, ]+?)(; day and night on rainy days)?\.')


# ------------------------------------------------------------------ literal parser
TOKEN = re.compile(r"""\s+|//[^\n]*|/\*.*?\*/|(?P<str>'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")
    |(?P<num>-?\d+)|(?P<name>[A-Za-z_]\w*)|(?P<punct>[{}\[\]:,])""", re.X | re.S)
ESCAPES = {'n': '\n', 't': '\t', '\\': '\\', "'": "'", '"': '"'}


def unquote(text):
    def one(m):
        code = m.group(1)
        if len(code) > 1:
            return chr(int(code[1:], 16))
        if code not in ESCAPES:
            sys.exit('unknown escape \\%s' % code)
        return ESCAPES[code]
    return re.sub(r'\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)', one, text[1:-1])


def parse_literal(source, start):
    """Parses the object literal that begins at source[start]. Anything else is an error."""
    pos = start

    def token():
        nonlocal pos
        while True:
            m = TOKEN.match(source, pos)
            if not m:
                sys.exit('cannot read the source near: %r' % source[pos:pos + 40])
            pos = m.end()
            if m.lastgroup:
                return m.lastgroup, m.group()

    def value(tok):
        kind, text = tok
        if kind == 'str':
            return unquote(text)
        if kind == 'num':
            return int(text)
        if text == '[':
            out = []
            while True:
                tok = token()
                if tok[1] == ']':
                    return out
                out.append(value(tok))
                sep = token()[1]
                if sep == ']':
                    return out
                if sep != ',':
                    sys.exit('expected "," in a list, found %r' % sep)
        if text == '{':
            out = {}
            while True:
                kind, key = token()
                if key == '}':
                    return out
                if kind not in ('name', 'str') or token()[1] != ':':
                    sys.exit('expected "key:" in an object, found %r' % key)
                out[unquote(key) if kind == 'str' else key] = value(token())
                sep = token()[1]
                if sep == '}':
                    return out
                if sep != ',':
                    sys.exit('expected "," in an object, found %r' % sep)
        sys.exit('unexpected %r in the source' % text)

    return value(token())


# ------------------------------------------------------------------ conversion
def schedule(name, sentence):
    if sentence in SPECIAL:
        return dict(SPECIAL[sentence])
    m = WEEKLY.fullmatch(sentence)
    if not m:
        sys.exit('%s: availability sentence not understood: %s' % (name, sentence))
    words = [w for w in re.split(r',\s*|\s+and\s+|\s+', m.group(2)) if w and w != 'and']
    bad = [w for w in words if w not in DAYS]
    if bad:
        sys.exit('%s: unknown weekday %s' % (name, bad))
    out = {'when': [['day' if m.group(1) == 'Daytime' else 'night', sorted(DAYS.index(w) for w in words)]]}
    if m.group(3):
        out['rain'] = 1
    return out


def convert_option(o):
    extra = set(o) - {'text', 'points', 'routeFlag', 'effect'}
    if extra:
        sys.exit('unknown option fields %s' % extra)
    out = [o['text'], o['points']]
    if o.get('routeFlag') or o.get('effect'):
        out.append(o.get('routeFlag', ''))
    if o.get('effect'):
        out.append(o['effect'])
    return out


def convert_rank(r):
    extra = set(r) - {'rank', 'requirements', 'route', 'choices', 'unlocks'}
    if extra:
        sys.exit('unknown rank fields %s' % extra)
    out = {'n': r['rank']}
    if r.get('requirements'):
        out['req'] = r['requirements']
    if r.get('route'):
        out['route'] = r['route']
    if r.get('unlocks'):
        out['gets'] = r['unlocks']
    choices = []
    for c in r['choices']:
        extra = set(c) - {'prompt', 'options', 'route'}
        if extra:
            sys.exit('unknown choice fields %s' % extra)
        choice = {'q': c['prompt'], 'a': [convert_option(o) for o in c['options']]}
        if c.get('route'):
            choice['route'] = c['route']
        choices.append(choice)
    if choices:
        out['c'] = choices
    return out


def main(clone):
    folder = pathlib.Path(clone) / DATA
    found = sorted(p.stem for p in folder.glob('*.ts'))
    if found != sorted(IDS):
        sys.exit('source files changed: %s' % sorted(set(found) ^ set(IDS)))
    pages = re.findall(r'\((%s([^)]+))\)' % re.escape(WIKI), (folder / 'README.md').read_text(encoding='utf-8'))
    pages = [slug for _, slug in pages]

    links = {}
    for name in IDS:
        source = (folder / (name + '.ts')).read_text(encoding='utf-8')
        head = re.search(r'defineSocialLink<\w+>\(', source)
        if not head:
            sys.exit('%s: no defineSocialLink() call' % name)
        raw = parse_literal(source, head.end())
        # wiki page: by the character's name, which every page title starts with
        title = raw['name'].replace(' ', '_')
        if title not in pages:
            sys.exit('%s: no wiki page listed for %s' % (name, raw['name']))
        out = {
            'ids': IDS[name], 'arcana': raw['arcana']['label'], 'name': raw['name'], 'page': title,
            'place': raw['location'], 'unlock': raw['unlock'], 'avail': raw['availability'],
        }
        out.update(schedule(name, raw['availability']))
        out['ranks'] = [convert_rank(r) for r in raw['ranks']]
        links[name] = out

    commit = subprocess.run(['git', '-C', str(clone), 'rev-parse', '--short', 'HEAD'],
                            capture_output=True, text=True).stdout.strip()
    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    body = ',\n'.join('%s:%s' % (dump(k), dump(v)) for k, v in links.items())
    target = WWW / 'slink-data.js'
    target.write_text(
        '/* Generated by tools/gen_slink_data.py - do not edit.\n'
        ' * Social Link data: adapted from articles of the Megami Tensei Wiki (https://megamitensei.fandom.com)\n'
        ' * by its contributors, through https://github.com/imcrazytwkr/persona-guide %s.\n'
        ' * Changes: converted to compact JSON, save-file ids added, weekdays read from the availability text.\n'
        ' * THIS FILE is licensed CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/),\n'
        ' * not under the licence of the rest of the repository. See LICENSE-slink-data.md. */\n'
        '(function(d){if(typeof module==="object"&&module.exports)module.exports=d;else window.P4G_SLINK_DATA=d;})({\n'
        '"romance":%s,\n"wiki":%s,\n"links":{\n%s\n}});\n'
        % (commit, dump(sorted(ROMANCE)), dump(WIKI), body), encoding='utf-8')
    (ROOT / 'LICENSE-slink-data.md').write_text(
        '# Social Link data licence\n\n'
        '`app/src/main/assets/www/slink-data.js` is an adaptation of articles from the\n'
        '[Megami Tensei Wiki](https://megamitensei.fandom.com) by its contributors, taken from\n'
        '[imcrazytwkr/persona-guide](https://github.com/imcrazytwkr/persona-guide) (commit `%s`).\n\n'
        'That file is licensed under\n'
        '[Creative Commons Attribution-ShareAlike 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/)\n'
        '([legal code](https://creativecommons.org/licenses/by-sa/3.0/legalcode)). The licence of the rest of this\n'
        'repository does not apply to it. Dialogue lines quoted in it come from the game Persona 4 Golden, whose\n'
        'rights belong to its owners.\n\n'
        'Changes made: converted to compact JSON, save-file ids added, weekdays read from the availability text.\n\n'
        'Source articles:\n\n%s\n'
        % (commit, '\n'.join('- <%s%s>' % (WIKI, v['page']) for v in links.values())), encoding='utf-8')
    print('%d Social Links, %d ranks -> %s' % (len(links), sum(len(v['ranks']) for v in links.values()), target))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
