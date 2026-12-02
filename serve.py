"""Threaded static server for local playtesting.

`python -m http.server` is single-threaded: one browser keep-alive connection
blocks every other request, so a second tab (or a second browser) hangs with
ERR_EMPTY_RESPONSE. This serves the same folder with a thread per connection.

    python serve.py [port]        # default 8931
"""
import base64
import html
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

# Same paths as the Netlify redirects. ZeroEval does not send CORS headers, so a
# local playtest has to fetch it from this origin or the bench panel stays empty.
DEV_PROXIES = (
    ('/api/zeroeval/', 'https://api.zeroeval.com/'),
    ('/api/arena/', 'https://datasets-server.huggingface.co/'),
)

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8931
ROOT = os.path.dirname(os.path.abspath(__file__))   # serve this folder, whatever the cwd
SHOTS = os.path.join(ROOT, '.shots')                # dev-only screenshot drop (gitignored)

# /api/rss mirrors netlify/functions/rss.mjs so local playtests get headlines.
# One allowlist for both: the quoted https URLs in _shared/rss-feeds.mjs.
with open(os.path.join(ROOT, 'netlify', 'functions', '_shared', 'rss-feeds.mjs'), encoding='utf-8') as _f:
    RSS_FEEDS = set(re.findall(r"'(https://[^']+)'", _f.read()))
_rss_cache = {}
_rss_lock = threading.Lock()

# /api/arxiv mirrors netlify/functions/arxiv.mjs (rss.arxiv.org Atom primary,
# Hugging Face Daily Papers fallback for weekends/holidays/outages).
_ARXIV_ATOM_URL = 'https://rss.arxiv.org/atom/cs.AI+cs.LG+cs.CL'
_HF_PAPERS_URL = 'https://huggingface.co/api/daily_papers?limit=40'
_ARXIV_CATS = ('cs.AI', 'cs.LG', 'cs.CL')
_ARXIV_TTL = 1800
_arxiv_cache = {'ts': 0.0, 'source': '', 'papers': []}
_arxiv_lock = threading.Lock()


def _rss_text(raw):
    """Element body -> markup: CDATA literal, the rest entity-decoded."""
    if not raw:
        return ''
    parts = re.split(r'<!\[CDATA\[(.*?)\]\]>', raw, flags=re.S)
    return ''.join(p if i % 2 else html.unescape(p) for i, p in enumerate(parts))


def _rss_plain(markup):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]*>', ' ', markup or ''))).strip()


def _rss_inner(block, name):
    n = re.escape(name)
    m = re.search(r'<%s(?:\s[^>]*)?>(.*?)</%s\s*>' % (n, n), block, re.S | re.I)
    return m.group(1) if m else None


def _rss_date(s):
    s = (s or '').strip()
    if not s:
        return ''
    try:
        d = parsedate_to_datetime(s)
    except (TypeError, ValueError, IndexError):
        try:
            d = datetime.fromisoformat(s.replace('Z', '+00:00'))
        except ValueError:
            return ''
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return d.astimezone(timezone.utc).strftime('%Y-%m-%d %H:%M:%S')


def _rss_parse(xml, url, max_items=30):
    """Minimal RSS 2.0 / Atom -> rss2json-shaped dict (fields the city reads)."""
    atom = re.search(r'<feed[\s>]', xml[:4000], re.I) and not re.search(r'<rss[\s>]', xml[:4000], re.I)
    tag = 'entry' if atom else 'item'
    items = []
    for m in re.finditer(r'<%s(?:\s[^>]*)?>(.*?)</%s\s*>' % (tag, tag), xml, re.S | re.I):
        b = m.group(1)
        title = _rss_plain(_rss_text(_rss_inner(b, 'title')))
        if atom:
            links = re.findall(r'<link\b([^>]*)>', b, re.I)
            alt = [l for l in links if 'href' in l and ('rel=' not in l or 'alternate' in l)] or links
            lm = re.search(r'href\s*=\s*["\']([^"\']+)', alt[0]) if alt else None
            link = html.unescape(lm.group(1)) if lm else ''
            date = _rss_inner(b, 'published') or _rss_inner(b, 'updated')
            desc = _rss_text(_rss_inner(b, 'summary') or _rss_inner(b, 'content') or '')
        else:
            link = _rss_plain(_rss_text(_rss_inner(b, 'link')))
            date = _rss_inner(b, 'pubDate') or _rss_inner(b, 'dc:date')
            desc = _rss_text(_rss_inner(b, 'description') or _rss_inner(b, 'content:encoded') or '')
        if not title or not link.startswith('http'):
            continue
        desc = desc.strip()
        if len(desc) > 1200:
            desc = re.sub(r'<[^>]*$', '', desc[:1200]) + '…'
        items.append({'title': title, 'pubDate': _rss_date(_rss_plain(date or '')), 'link': link,
                      'guid': link, 'author': '', 'thumbnail': '', 'description': desc,
                      'content': '', 'enclosure': {}, 'categories': []})
        if len(items) >= max_items:
            break
    return {'status': 'ok', 'feed': {'url': url}, 'items': items}


class _SameHostRedirect(urllib.request.HTTPRedirectHandler):
    """Follow a feed's redirects only within its own host (Tom's Hardware 301s)."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if urlparse(newurl).hostname != urlparse(req.full_url).hostname:
            raise urllib.error.HTTPError(newurl, code, 'redirect off-host', headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl.replace('http://', 'https://', 1))


_rss_opener = urllib.request.build_opener(_SameHostRedirect)


def _arxiv_infer_cat(title, summary=''):
    hay = f'{title or ""} {summary or ""}'.lower()
    if re.search(r'\b(language models?|llms?|tokens?|prompts?|prompting|translations?|dialogues?|nlp|speech|chat|rag|instructions?|decoding|summarization|multilingual)\b', hay):
        return 'cs.CL'
    if re.search(r'\b(gradients?|training|diffusion|reinforcement|optimization|neural|scaling|transformers?|quantization|representations?|loss|generalization|rlhf|pretrain(?:ing)?|fine-tun(?:ing|ed)?|distillation)\b', hay):
        return 'cs.LG'
    return 'cs.AI'


def _arxiv_extract_id(link_href, raw_id):
    for cand in (link_href, raw_id):
        if not cand:
            continue
        s = str(cand).strip()
        m = re.search(r'arxiv\.org/abs/([^\s?#]+)', s, re.I)
        if m:
            return re.sub(r'v\d+$', '', m.group(1), flags=re.I)
        m = re.search(r'oai:arXiv\.org:([^\s]+)', s, re.I)
        if m:
            return re.sub(r'v\d+$', '', m.group(1), flags=re.I)
        if re.match(r'^\d{4}\.\d{4,5}(?:v\d+)?$', s, re.I):
            return re.sub(r'v\d+$', '', s, flags=re.I)
    return ''


def _arxiv_format_authors(names):
    clean = [re.sub(r'\s+', ' ', str(n or '')).strip() for n in names if str(n or '').strip()]
    if not clean:
        return ''
    if len(clean) <= 5:
        return ', '.join(clean)
    return ', '.join(clean[:5]) + ' et al.'


def _arxiv_parse_atom(xml):
    seen = set()
    papers = []
    for m in re.finditer(r'<entry(?:\s[^>]*)?>(.*?)</entry\s*>', xml, re.S | re.I):
        b = m.group(1)
        title = _rss_plain(_rss_text(_rss_inner(b, 'title')))
        if not title:
            continue
        lm = re.search(r'<link\b[^>]*\bhref\s*=\s*["\']([^"\']+)["\']', b, re.I)
        link_href = html.unescape(lm.group(1)) if lm else ''
        raw_id = _rss_plain(_rss_text(_rss_inner(b, 'id')))
        aid = _arxiv_extract_id(link_href, raw_id)
        if not aid or aid in seen:
            continue
        seen.add(aid)

        pub_raw = _rss_plain(_rss_text(_rss_inner(b, 'published') or _rss_inner(b, 'updated') or ''))
        published = pub_raw[:10] if pub_raw else ''

        cats = []
        for cm in re.finditer(r'<category\b[^>]*\bterm\s*=\s*["\']([^"\']+)["\']', b, re.I):
            c = html.unescape(cm.group(1)).strip()
            if c and c not in cats:
                cats.append(c)
        summary = _rss_plain(_rss_text(_rss_inner(b, 'summary') or ''))
        primary = next((c for c in cats if c in _ARXIV_CATS), None) or (cats[0] if cats else _arxiv_infer_cat(title, summary))

        creator = _rss_plain(_rss_text(_rss_inner(b, 'dc:creator') or ''))
        if creator:
            authors = _arxiv_format_authors(re.split(r'\s*,\s*', creator))
        else:
            author_names = [
                _rss_plain(_rss_text(am.group(1)))
                for am in re.finditer(r'<author\b[^>]*>.*?<name[^>]*>(.*?)</name>.*?</author>', b, re.S | re.I)
            ]
            authors = _arxiv_format_authors(author_names)

        announce = _rss_plain(_rss_text(_rss_inner(b, 'arxiv:announce_type') or '')).lower() or 'new'
        papers.append({
            'id': aid,
            'title': title,
            'published': published,
            'authors': authors,
            'category': primary,
            'categories': cats if cats else [primary],
            'url': f'https://arxiv.org/abs/{aid}',
            '_announce': announce,
        })
    return papers


def _arxiv_balance(papers, limit=50):
    ordered = [p for p in papers if p.get('_announce') == 'new'] + [p for p in papers if p.get('_announce') != 'new']
    buckets = {c: [] for c in _ARXIV_CATS}
    overflow = []
    for p in ordered:
        if p['category'] in buckets:
            buckets[p['category']].append(p)
        else:
            overflow.append(p)
    picked = []
    used = set()
    progressed = True
    while len(picked) < limit and progressed:
        progressed = False
        for cat in _ARXIV_CATS:
            q = buckets[cat]
            while q and q[0]['id'] in used:
                q.pop(0)
            if q and len(picked) < limit:
                item = q.pop(0)
                used.add(item['id'])
                picked.append({k: v for k, v in item.items() if not k.startswith('_')})
                progressed = True
    for item in overflow:
        if len(picked) >= limit:
            break
        if item['id'] not in used:
            used.add(item['id'])
            picked.append({k: v for k, v in item.items() if not k.startswith('_')})
    return picked


def _arxiv_fetch_hf(limit=50):
    req = urllib.request.Request(
        _HF_PAPERS_URL,
        headers={'User-Agent': 'SingularityCity-dev (+https://singularitycity.net)', 'Accept': 'application/json'},
    )
    with urllib.request.urlopen(req, timeout=10) as res:
        data = json.loads(res.read(2 * 1024 * 1024).decode('utf-8', errors='replace'))
    if not isinstance(data, list):
        return []
    seen = set()
    out = []
    for item in data:
        p = (item or {}).get('paper') or {}
        aid = _arxiv_extract_id('', p.get('id'))
        if not aid or aid in seen:
            continue
        title = re.sub(r'\s+', ' ', str((item or {}).get('title') or p.get('title') or '')).strip()
        if not title:
            continue
        seen.add(aid)
        pub_raw = str((item or {}).get('publishedAt') or p.get('publishedAt') or '').strip()
        summary = re.sub(r'\s+', ' ', str(p.get('summary') or (item or {}).get('summary') or '')).strip()
        keywords = ' '.join(p.get('ai_keywords') or []) if isinstance(p.get('ai_keywords'), list) else ''
        cat = _arxiv_infer_cat(title, f'{summary} {keywords}')
        authors = _arxiv_format_authors([
            a.get('name') for a in (p.get('authors') or [])
            if isinstance(a, dict) and not a.get('hidden') and a.get('name')
        ])
        out.append({
            'id': aid,
            'title': title,
            'published': pub_raw[:10],
            'authors': authors,
            'category': cat,
            'categories': [cat],
            'url': f'https://arxiv.org/abs/{aid}',
        })
        if len(out) >= limit:
            break
    return out


def _arxiv_fetch_all():
    errors = []
    try:
        req = urllib.request.Request(
            _ARXIV_ATOM_URL,
            headers={
                'User-Agent': 'SingularityCity-dev (+https://singularitycity.net)',
                'Accept': 'application/atom+xml, application/xml;q=0.9, */*;q=0.5',
            },
        )
        with urllib.request.urlopen(req, timeout=10) as res:
            raw = res.read(512 * 1024)
        parsed = _arxiv_parse_atom(raw.decode('utf-8', errors='replace'))
        if parsed:
            return 'arxiv-atom', _arxiv_balance(parsed, 50)
        errors.append('arxiv-atom: empty feed')
    except Exception as e:  # noqa: BLE001
        errors.append(f'arxiv-atom: {e}')

    try:
        hf = _arxiv_fetch_hf(50)
        if hf:
            return 'hf-daily-papers', hf
        errors.append('hf-daily-papers: empty payload')
    except Exception as e:  # noqa: BLE001
        errors.append(f'hf-daily-papers: {e}')

    raise RuntimeError('; '.join(errors))


def _arxiv_to_atom_xml(papers, source='arxiv-atom'):
    updated = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    parts = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<feed xmlns="http://www.w3.org/2005/Atom">',
        f'<title>Singularity City arXiv cs.AI / cs.LG / cs.CL ({html.escape(source)})</title>',
        f'<updated>{updated}</updated>',
    ]
    for p in papers:
        pub = f"{p['published']}T00:00:00Z" if p.get('published') else updated
        aid = html.escape(p['id'])
        title = html.escape(p['title'])
        cats = ''.join(f'<category term="{html.escape(c)}"/>' for c in (p.get('categories') or [p.get('category', 'cs.AI')]))
        parts.append(
            f'<entry><id>https://arxiv.org/abs/{aid}</id><title>{title}</title>'
            f'<published>{pub}</published><link href="https://arxiv.org/abs/{aid}" rel="alternate" type="text/html"/>'
            f'{cats}</entry>'
        )
    parts.append('</feed>')
    return '\n'.join(parts)


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_GET(self):
        if self.path.startswith('/api/rss?') or self.path == '/api/rss':
            self._rss()
            return
        if self.path == '/api/arxiv' or self.path.startswith('/api/arxiv?') or self.path.startswith('/api/arxiv/'):
            self._arxiv()
            return
        for prefix, origin in DEV_PROXIES:
            if self.path.startswith(prefix):
                self._proxy(origin + self.path[len(prefix):])
                return
        return super().do_GET()

    def _json(self, status, obj):
        body = json.dumps(obj).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _rss(self):
        url = (parse_qs(urlparse(self.path).query).get('url') or [''])[0]
        if url not in RSS_FEEDS:
            self._json(400, {'status': 'error', 'message': 'feed not allowed', 'items': []})
            return
        with _rss_lock:
            hit = _rss_cache.get(url)
        if hit and time.time() - hit[0] < 300:
            self._json(200, hit[1])
            return
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'SingularityCity-dev (+https://singularitycity.net)'})
            with _rss_opener.open(req, timeout=10) as res:
                raw = res.read(3 * 1024 * 1024)
                charset = res.headers.get_content_charset() or 'utf-8'
            data = _rss_parse(raw.decode(charset, errors='replace'), url)
            if not data['items']:
                raise ValueError('no items')
            with _rss_lock:
                _rss_cache[url] = (time.time(), data)
            self._json(200, data)
        except Exception as e:  # noqa: BLE001 — any upstream failure is a 502 for the client
            if hit:
                self._json(200, hit[1])
            else:
                self._json(502, {'status': 'error', 'message': str(e), 'items': []})

    def _arxiv(self):
        parsed_url = urlparse(self.path)
        qs = parse_qs(parsed_url.query)
        raw_lim = (qs.get('limit') or qs.get('max_results') or ['30'])[0]
        try:
            limit = max(1, min(int(raw_lim), 50))
        except ValueError:
            limit = 30
        want_xml = (
            (qs.get('format') or [''])[0] == 'xml'
            or parsed_url.path.endswith('/query')
            or 'search_query' in qs
        )

        with _arxiv_lock:
            snap = dict(_arxiv_cache)
        now = time.time()
        stale = False
        if not (snap['ts'] and now - snap['ts'] < _ARXIV_TTL and snap['papers']):
            try:
                source, papers = _arxiv_fetch_all()
                with _arxiv_lock:
                    _arxiv_cache['ts'] = now
                    _arxiv_cache['source'] = source
                    _arxiv_cache['papers'] = papers
                    snap = dict(_arxiv_cache)
            except Exception as e:  # noqa: BLE001
                if snap['papers']:
                    stale = True
                else:
                    self._json(502, {'status': 'error', 'message': str(e), 'papers': []})
                    return

        slice_papers = snap['papers'][:limit]
        if want_xml:
            body = _arxiv_to_atom_xml(slice_papers, snap['source']).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/atom+xml; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self._json(200, {
            'status': 'ok',
            'source': snap['source'],
            'cachedAt': int(snap['ts'] * 1000),
            'stale': stale,
            'count': len(slice_papers),
            'papers': slice_papers,
        })

    def _proxy(self, url):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'SingularityCity-dev'})
            with urllib.request.urlopen(req, timeout=25) as res:
                body = res.read()
                self.send_response(getattr(res, 'status', 200))
                self.send_header('Content-Type', res.headers.get('Content-Type', 'application/json'))
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)
        except Exception as e:
            msg = str(e).encode()
            self.send_response(502)
            self.send_header('Content-Type', 'text/plain; charset=utf-8')
            self.send_header('Content-Length', str(len(msg)))
            self.end_headers()
            self.wfile.write(msg)

    def do_POST(self):
        """Dev-only: POST a canvas data URL to /__shot?name=foo and it lands in
        .shots/foo.jpg. Playtesting a WebGL scene means looking at frames, and
        pulling them back through the page as base64 is far slower than letting
        the page hand the bytes straight to disk."""
        if not self.path.startswith('/__shot'):
            self.send_error(404)
            return
        from urllib.parse import urlparse, parse_qs
        name = (parse_qs(urlparse(self.path).query).get('name') or ['shot'])[0]
        name = ''.join(ch for ch in name if ch.isalnum() or ch in '-_')[:64] or 'shot'
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode('utf-8')
        if ',' in body:
            body = body.split(',', 1)[1]
        os.makedirs(SHOTS, exist_ok=True)
        path = os.path.join(SHOTS, name + '.jpg')
        with open(path, 'wb') as f:
            f.write(base64.b64decode(body))
        self.send_response(200)
        self.send_header('Content-Length', '2')
        self.end_headers()
        self.wfile.write(b'ok')

    def log_message(self, fmt, *args):
        pass  # quiet; errors still surface via log_error


if __name__ == '__main__':
    srv = ThreadingHTTPServer(('127.0.0.1', PORT), partial(Handler, directory=ROOT))
    srv.daemon_threads = True
    print(f'Singularity City FP - http://localhost:{PORT}')
    srv.serve_forever()
