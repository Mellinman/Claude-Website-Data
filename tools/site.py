"""Site-wide edits and checks. Run from anywhere; needs only Python 3 (and Node for the script check).

python3 tools/site.py nav     write the header and nav below into every page
python3 tools/site.py check   find broken links, nav drift, stale builds and other mistakes (run before every push)
"""
import glob, json, os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, 'public')

# ---- The nav. Change it here, then run `python3 tools/site.py nav`.
NAV = [('Projects', '/'), ('Tools', '/tools'), ('Simulators', '/simulators')]
PROJECTS = ['index', 'gokart', 'baja', 'onewheel', 'drones', 'spline', 'amradio', 'metalwork']  # mark Projects as current
NO_CURRENT = ['about', '404']            # mark nothing; simulators marks itself; every other page marks Tools
GENERATED = ['kart', 'drone-sim']        # built from tools/kart and tools/drone-sim; they have no site header
HEADER = re.compile(r'<header class="hd">.*?</header>', re.S)
MAX_FILE = 25 * 1024 * 1024              # Cloudflare won't serve larger files


def pages():
    names = sorted(os.path.basename(f)[:-5] for f in glob.glob(os.path.join(PUBLIC, '*.html')))
    return [n for n in names if n not in GENERATED]


def read(*path):
    with open(os.path.join(ROOT, *path), encoding='utf-8') as f:
        return f.read()


def header(page):
    current = 'Projects' if page in PROJECTS else 'Simulators' if page == 'simulators' else None if page in NO_CURRENT else 'Tools'
    links = ''.join(
        f'<a href="{url}"' + (' class="on" aria-current="page"' if name == current else '') + f'>{name}</a>'
        for name, url in NAV)
    here = ' aria-current="page"' if page == 'about' else ''
    return (f'<header class="hd"><div>\n<a href="/about" class="nm"{here}>Jared Mellinger</a>\n'
            f'<nav aria-label="Site">{links}</nav>\n</div></header>')


def write_nav():
    changed = 0
    for page in pages():
        html = read('public', page + '.html')
        new, n = HEADER.subn(lambda m: header(page), html, count=1)
        if not n:
            sys.exit(f'{page}.html has no <header class="hd">')
        if new != html:
            changed += 1
            with open(os.path.join(PUBLIC, page + '.html'), 'w', encoding='utf-8') as f:
                f.write(new)
    print(f'nav written; {changed} pages changed')


# ---- Checks. Each returns a list of problems.
def check_nav():
    out = []
    for page in pages():
        m = HEADER.search(read('public', page + '.html'))
        if not m or m.group(0) != header(page):
            out.append(f'{page}.html: header differs from tools/site.py (run: python3 tools/site.py nav)')
    return out


def check_links():
    """Every /path in an href, src or poster must exist. /api/* and /chess are separate Workers."""
    out = []
    for page in pages():
        html = read('public', page + '.html')
        for url in set(re.findall(r'(?:href|src|poster)="(/[^"$]*)"', html)):
            path = re.split(r'[?#]', url)[0]
            if path in ('/', '/chess') or path.startswith(('/api/', '//')):
                continue
            f = os.path.join(PUBLIC, path.lstrip('/'))
            if not os.path.isfile(f) and not os.path.isfile(f + '.html'):
                out.append(f'{page}.html: {url} does not exist')
    return out


def check_shared():
    """Pages link the shared stylesheets in order; a page doesn't repeat a shared rule or redeclare a shared helper."""
    out = []
    helpers = re.findall(r'^const (\S+?)=', read('public', 'js', 'tool.js'), re.M)
    rules = {s: set(read('public', 'css', s + '.css').split('\n')) for s in ('site', 'tool', 'calc', 'project')}
    for page in pages():
        html = read('public', page + '.html')
        sheets = re.findall(r'href="/css/(\w+)\.css"', html)
        if sheets not in (['site'], ['site', 'tool'], ['site', 'tool', 'calc'], ['site', 'project']):
            out.append(f'{page}.html: stylesheets are {sheets}; see "Styles" in CLAUDE.md')
        own = {l for block in re.findall(r'<style>(.*?)</style>', html, re.S) for l in block.split('\n') if l.strip()}
        for s in sheets:
            for rule in own & rules.get(s, set()):
                out.append(f'{page}.html: repeats a rule from css/{s}.css: {rule[:60]}')
        if '/js/tool.js' in html:
            for h in helpers:
                if re.search(r'^(?:const|let|function) ' + re.escape(h) + r'\b', html, re.M) or f'\nconst {h}=' in html:
                    out.append(f'{page}.html: declares {h}, which js/tool.js already defines')
    return out


def check_tools_page():
    """The "More tools" count matches, and every tool page is on /tools or listed as hidden."""
    html = read('public', 'tools.html')
    more = html[html.index('id="moreTools"'):]
    count = len(re.findall(r'<div class="tool">', more))
    button = re.search(r'id="moreBtn".*?</button>', html, re.S).group(0)
    typed = re.search(r'(\d+)', re.sub(r'<[^>]*>', '', button))
    out = []
    if not typed or int(typed.group(1)) != count:
        out.append(f'tools.html: the More tools card says {typed and typed.group(1)}, but there are {count} cards')
    hidden = {'crunch', 'tools', 'simulators'} | set(NO_CURRENT) | set(PROJECTS)
    for page in pages():
        if page not in hidden and f'href="/{page}"' not in html:
            out.append(f'tools.html: no card for /{page} (add one, or add it to `hidden` in tools/site.py)')
    return out


def check_docs():
    """Every page is named in the page map, and every doc CLAUDE.md points to exists."""
    page_map = read('docs', 'pages.md')
    out = [f'docs/pages.md: /{p} is missing' for p in pages() + GENERATED
           if p not in ('index', '404') and not re.search(rf'\b{p}\.html', page_map)]
    for doc in ['CLAUDE.md'] + ['docs/' + os.path.basename(f) for f in glob.glob(os.path.join(ROOT, 'docs', '*.md'))]:
        for path in re.findall(r'`((?:docs|tools|workers|public)/[\w./-]+\.\w+)`', read(doc)):
            if not os.path.exists(os.path.join(ROOT, path)) and 'yourproject' not in path and '/dist/' not in path:
                out.append(f'{doc}: {path} does not exist')
    return out


def check_files():
    out = []
    for d, _, files in os.walk(PUBLIC):
        for name in files:
            f = os.path.join(d, name)
            if os.path.getsize(f) > MAX_FILE:
                out.append(f'{os.path.relpath(f, ROOT)}: over 25 MiB, Cloudflare will not serve it')
            if name.endswith('.json'):
                try:
                    with open(f, encoding='utf-8') as fh:
                        json.load(fh)
                except ValueError as e:
                    out.append(f'{os.path.relpath(f, ROOT)}: bad JSON: {e}')
    return out


def check_builds():
    """kart.html and drone-sim.html must equal a fresh build. Builds in a temporary copy, so nothing here changes."""
    out = []
    with tempfile.TemporaryDirectory() as tmp:
        os.mkdir(os.path.join(tmp, 'public'))
        for name, script in (('kart', 'tosite.py'), ('drone-sim', 'build.py')):
            shutil.copytree(os.path.join(ROOT, 'tools', name), os.path.join(tmp, 'tools', name))
            subprocess.run([sys.executable, os.path.join(tmp, 'tools', name, script)], check=True)
            with open(os.path.join(tmp, 'public', name + '.html'), encoding='utf-8') as f:
                if f.read() != read('public', name + '.html'):
                    out.append(f'public/{name}.html is not what tools/{name}/{script} builds: edit the source, then run it')
    return out


def check_scripts():
    """Syntax-check the inline scripts and shared JS with Node."""
    if not shutil.which('node'):
        print('  (Node not found: script check skipped)')
        return []
    out, jobs = [], []
    for page in pages():
        jobs += [(page + '.html', s) for s in re.findall(r'<script>(.*?)</script>', read('public', page + '.html'), re.S)]
    jobs += [('js/' + os.path.basename(f), read(f)) for f in glob.glob(os.path.join(PUBLIC, 'js', '*.js'))]
    code = ('const vm=require("vm");for(const [n,s] of JSON.parse(require("fs").readFileSync(0)))'
            'try{new vm.Script(s,{filename:n})}catch(e){console.log(n+": "+e.message)}')
    r = subprocess.run(['node', '-e', code], input=json.dumps(jobs), capture_output=True, text=True)
    if r.returncode:
        out.append('script check failed to run: ' + r.stderr[-300:])
    return out + r.stdout.splitlines()


CHECKS = [check_nav, check_links, check_shared, check_tools_page, check_docs, check_files, check_builds, check_scripts]


def check():
    with ThreadPoolExecutor() as pool:
        results = list(pool.map(lambda c: c(), CHECKS))
    bad = 0
    for c, problems in zip(CHECKS, results):
        print(('ok    ' if not problems else 'FAIL  ') + c.__name__[6:])
        for p in problems:
            print('        ' + p)
        bad += len(problems)
    print(f'{bad} problems' if bad else 'all good')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    {'nav': write_nav, 'check': check}.get(sys.argv[1] if len(sys.argv) > 1 else '', lambda: sys.exit(__doc__))()
