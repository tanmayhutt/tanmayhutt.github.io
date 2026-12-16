#!/usr/bin/env python3
"""Build the blog and pixel icons for tanmaytiwari.me.

Usage:  python3 build.py

Reads posts/*.md, writes:
  writing/<slug>/index.html   one page per post
  writing/index.html          list of every post
  feed.xml                    RSS feed
  sitemap.xml                 home, writing, and each post
  assets/px/*.svg             pixel icons
and refreshes the latest-posts block in index.html between
<!-- posts:start --> and <!-- posts:end -->.

Standard library only. Posts with `draft: true` are skipped.
"""

import datetime as dt
import html
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SITE = "https://tanmaytiwari.me"
AUTHOR = "Tanmay Tiwari"
POSTS_DIR = ROOT / "posts"
OUT_DIR = ROOT / "writing"
ICON_DIR = ROOT / "assets" / "px"

# ---------------------------------------------------------------- pixel icons
# Each icon is a 12 x 12 bitmap. "#" is a lit pixel, "+" a lit pixel in the
# second tone, anything else is off.
ICONS = {
    "server": ("#ff5a2a", "#ffb020", """
............
.##########.
.#........#.
.#.++.....#.
.##########.
.#........#.
.#.++.....#.
.##########.
.#........#.
.#.++.....#.
.##########.
............"""),
    "terminal": ("#3ddc97", "#3ddc97", """
############
#..........#
############
#..........#
#.#........#
#..#.......#
#...#......#
#..#.......#
#.#...####.#
#..........#
############
............"""),
    "chart": ("#5b8cff", "#ffb020", """
............
..........++
.........++.
........#...
........#...
.....#..#...
.....#..#...
..#..#..#...
..#..#..#...
..#..#..#...
############
............"""),
    "blend": ("#ff5a2a", "#b38cff", """
............
..###..+++..
.#...##...+.
#...#..+...+
#..#....+..+
#..#....+..+
#..#....+..+
#...#..+...+
.#...##...+.
..###..+++..
............
............"""),
    "film": ("#ffb020", "#ecebe6", """
............
.+.+.+.+.+..
############
............
############
#..........#
#..........#
#..........#
#..........#
#..........#
############
............"""),
    "receipt": ("#3ddc97", "#ff5a2a", """
..########..
..#......#..
..#.####.#..
..#......#..
..#.###..#..
..#......#..
..#.####.#..
..#......#..
..#...++.#..
..#...++.#..
..#.#.#.##..
...#.#.#....
"""),
    "target": ("#ff5a2a", "#ecebe6", """
.....++.....
...######...
..#......#..
.#...##...#.
.#..#..#..#.
+#.#.++.#.#+
+#.#.++.#.#+
.#..#..#..#.
.#...##...#.
..#......#..
...######...
.....++....."""),
    "wind": ("#5b8cff", "#ecebe6", """
.....#......
.....##.....
.....#.#....
.....#..#...
...##+......
.##..+##....
#....+..#...
.....+......
.....+......
.....+......
....+++.....
..+++++++..."""),
    "chip": ("#b38cff", "#ffb020", """
..+.+.+.+...
.#########..
+#.......#+.
.#.#####.#..
+#.#...#.#+.
.#.#...#.#..
+#.#####.#+.
.#.......#..
.#########..
..+.+.+.+...
............
............"""),
    "wifi": ("#3ddc97", "#ff5a2a", """
............
..########..
.#........#.
#..######..#
..#......#..
.#..####..#.
...#....#...
....#..#....
.....++.....
.....++.....
............
............"""),
    "egg": ("#ffb020", "#ff5a2a", """
....####....
...#....#...
..#......#..
..#......#..
.#...++...#.
.#..++++..#.
.#..++++..#.
.#...++...#.
.#........#.
..#......#..
...######...
............"""),
    "tiles": ("#b38cff", "#5b8cff", """
############
#....##++++#
#....##++++#
#....##++++#
#....#######
#....##....#
#....##....#
#....##....#
############
............
.####.......
............"""),
    "laptop": ("#ffb020", "#ff5a2a", """
............
.##########.
.#........#.
.#.+..+...#.
.#..++....#.
.#.+..+...#.
.#........#.
.##########.
############
#..........#
############
............"""),
}


def icon_svg(name, size=12):
    a, b, bitmap = ICONS[name]
    rows = [r for r in bitmap.strip("\n").split("\n")]
    rects = []
    for y, row in enumerate(rows):
        for x, ch in enumerate(row[:size]):
            if ch in "#+":
                fill = a if ch == "#" else b
                rects.append(f'<rect x="{x}" y="{y}" width=".86" height=".86" fill="{fill}"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-.07 -.07 {size} {size}" '
            f'shape-rendering="crispEdges">{"".join(rects)}</svg>\n')


def write_icons():
    ICON_DIR.mkdir(parents=True, exist_ok=True)
    for name in ICONS:
        (ICON_DIR / f"{name}.svg").write_text(icon_svg(name))


# ------------------------------------------------------------------ markdown
def inline(text):
    """Inline Markdown: code, images, links, bold, italic. Escapes HTML."""
    codes = []

    def keep_code(m):
        codes.append(f"<code>{html.escape(m.group(1))}</code>")
        return f"\x00{len(codes) - 1}\x00"

    text = re.sub(r"`([^`]+)`", keep_code, text)
    text = html.escape(text, quote=False)
    text = re.sub(r"!\[([^\]]*)\]\(([^)\s]+)\)",
                  lambda m: f'<img src="{m.group(2)}" alt="{m.group(1)}" loading="lazy">', text)

    def link(m):
        href = m.group(2)
        ext = href.startswith("http") and not href.startswith(SITE)
        attrs = ' target="_blank" rel="noopener"' if ext else ""
        return f'<a href="{href}"{attrs}>{m.group(1)}</a>'

    text = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", link, text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", text)
    return re.sub(r"\x00(\d+)\x00", lambda m: codes[int(m.group(1))], text)


def slugify(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def markdown(src):
    """Block Markdown: headings, paragraphs, lists, code, quotes, rules, tables."""
    lines = src.replace("\r\n", "\n").split("\n")
    out, i, toc = [], 0, []
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
            continue
        if line.startswith("```"):
            lang = line[3:].strip()
            body = []
            i += 1
            while i < len(lines) and not lines[i].startswith("```"):
                body.append(lines[i])
                i += 1
            i += 1
            cls = f' class="language-{html.escape(lang)}"' if lang else ""
            label = f'<span class="code-lang">{html.escape(lang)}</span>' if lang else ""
            out.append(f"<pre>{label}<code{cls}>{html.escape(chr(10).join(body))}</code></pre>")
            continue
        m = re.match(r"(#{2,4})\s+(.*)", line)
        if m:
            level, text = len(m.group(1)), m.group(2).strip()
            sid = slugify(text)
            if level == 2:
                toc.append((sid, text))
            out.append(f'<h{level} id="{sid}">{inline(text)}</h{level}>')
            i += 1
            continue
        if re.match(r"^(-{3,}|\*{3,})\s*$", line):
            out.append("<hr>")
            i += 1
            continue
        if line.startswith(">"):
            body = []
            while i < len(lines) and lines[i].startswith(">"):
                body.append(lines[i][1:].strip())
                i += 1
            out.append(f"<blockquote><p>{inline(' '.join(body))}</p></blockquote>")
            continue
        if line.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
                i += 1
            head, body = rows[0], [r for r in rows[2:]]
            th = "".join(f"<th>{inline(c)}</th>" for c in head)
            trs = "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in body)
            out.append(f'<div class="table-wrap"><table><thead><tr>{th}</tr></thead><tbody>{trs}</tbody></table></div>')
            continue
        lm = re.match(r"^(\s*)([-*]|\d+\.)\s+(.*)", line)
        if lm:
            tag = "ol" if lm.group(2)[0].isdigit() else "ul"
            items = []
            while i < len(lines):
                im = re.match(r"^\s*([-*]|\d+\.)\s+(.*)", lines[i])
                if im:
                    items.append(im.group(2))
                elif lines[i].startswith("  ") and items:
                    items[-1] += " " + lines[i].strip()
                else:
                    break
                i += 1
            out.append(f"<{tag}>" + "".join(f"<li>{inline(t)}</li>" for t in items) + f"</{tag}>")
            continue
        para = []
        while i < len(lines) and lines[i].strip() and not re.match(r"^(#{2,4}\s|```|>|\||\s*([-*]|\d+\.)\s)", lines[i]):
            para.append(lines[i].strip())
            i += 1
        text = " ".join(para)
        if re.fullmatch(r"!\[[^\]]*\]\([^)]+\)", text):
            out.append(f"<figure>{inline(text)}</figure>")
        else:
            out.append(f"<p>{inline(text)}</p>")
    return "\n".join(out), toc


# --------------------------------------------------------------------- posts
def read_post(path):
    raw = path.read_text()
    meta = {}
    if raw.startswith("---"):
        _, head, body = raw.split("---", 2)
        for line in head.strip().split("\n"):
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip().strip('"')
    else:
        body = raw
    meta.setdefault("slug", slugify(path.stem))
    meta["date"] = dt.date.fromisoformat(meta["date"])
    meta.setdefault("icon", "laptop")
    if meta["icon"] not in ICONS:
        raise SystemExit(f"{path.name}: unknown icon '{meta['icon']}'. Choose from: {', '.join(ICONS)}")
    words = len(re.findall(r"\w+", body))
    meta["minutes"] = max(1, round(words / 220))
    meta["html"], meta["toc"] = markdown(body)
    meta["draft"] = meta.get("draft", "false").lower() == "true"
    return meta


def nice_date(d):
    return f"{d.day} {d.strftime('%b %Y')}"


HEAD = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{desc}">
  <meta name="theme-color" content="#0c0c0b">
  <meta name="color-scheme" content="dark">
  <link rel="canonical" href="{url}">
  <meta property="og:type" content="{ogtype}">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{desc}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{site}/assets/tanmay.jpg">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:site" content="@tanmayhutt">
  <link rel="alternate" type="application/rss+xml" title="Tanmay Tiwari, writing" href="/feed.xml">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/style.css">
  <script>document.documentElement.classList.add('js')</script>
</head>
<body class="{bodyclass}">
  <a class="skip" href="#main">Skip to content</a>
  <header class="bar">
    <a class="brand" href="/" aria-label="Tanmay Tiwari, home"><img src="/favicon.svg" alt="" width="24" height="24"><span>Tanmay Tiwari</span></a>
    <nav aria-label="Primary">
      <a href="/#work">Projects</a>
      <a href="/writing/"{writing_current}>Writing</a>
      <a href="https://github.com/tanmayhutt" target="_blank" rel="noopener">GitHub</a>
      <a href="/resume/" target="_blank" rel="noopener">Résumé</a>
    </nav>
  </header>
"""

FOOT = """
  <footer class="foot">
    <a href="mailto:tiwaritanmay1021@gmail.com">tiwaritanmay1021@gmail.com</a>
    <nav aria-label="Elsewhere">
      <a href="https://github.com/tanmayhutt" target="_blank" rel="noopener me">GitHub</a>
      <a href="https://www.linkedin.com/in/tanmay-tiwari-72719526a/" target="_blank" rel="noopener me">LinkedIn</a>
      <a href="https://x.com/tanmayhutt" target="_blank" rel="noopener me">X</a>
      <a href="/feed.xml">RSS</a>
    </nav>
  </footer>
  <script src="/script.js" defer></script>
</body>
</html>
"""


def page(title, desc, url, body, ogtype="website", bodyclass="", writing=False):
    return HEAD.format(title=html.escape(title), desc=html.escape(desc), url=url, site=SITE,
                       ogtype=ogtype, bodyclass=bodyclass,
                       writing_current=' aria-current="page"' if writing else "") + body + FOOT


def post_card(p, heading="h3"):
    return (f'<li><a class="post-card" href="/writing/{p["slug"]}/">'
            f'<span class="post-icon"><img src="/assets/px/{p["icon"]}.svg" alt="" width="48" height="48"></span>'
            f'<{heading}>{html.escape(p["title"])}</{heading}>'
            f'<span class="meta"><time datetime="{p["date"].isoformat()}">{nice_date(p["date"])}</time>, {p["minutes"]} min read</span>'
            f'<span class="post-desc">{html.escape(p.get("description", ""))}</span></a></li>')


def render_post(p, newer, older):
    toc = ""
    if len(p["toc"]) >= 3:
        toc = ('<nav class="toc" aria-label="On this page"><p class="label">On this page</p><ol>'
               + "".join(f'<li><a href="#{sid}">{html.escape(t)}</a></li>' for sid, t in p["toc"])
               + "</ol></nav>")
    nav = '<nav class="post-nav" aria-label="More posts">'
    nav += (f'<a href="/writing/{older["slug"]}/"><small>Older</small>{html.escape(older["title"])}</a>' if older else "<span></span>")
    nav += (f'<a class="newer" href="/writing/{newer["slug"]}/"><small>Newer</small>{html.escape(newer["title"])}</a>' if newer else "<span></span>")
    nav += "</nav>"
    body = f"""
  <main id="main" class="post">
    <header class="post-head">
      <a class="back" href="/writing/">All writing</a>
      <span class="post-icon big"><img src="/assets/px/{p['icon']}.svg" alt="" width="72" height="72"></span>
      <h1>{html.escape(p['title'])}</h1>
      <p class="meta"><time datetime="{p['date'].isoformat()}">{nice_date(p['date'])}</time>, {p['minutes']} min read</p>
    </header>
    {toc}
    <article class="prose">
{p['html']}
    </article>
    {nav}
  </main>
"""
    url = f"{SITE}/writing/{p['slug']}/"
    return page(f"{p['title']} | Tanmay Tiwari", p.get("description", ""), url, body,
                ogtype="article", bodyclass="page-post", writing=True)


def render_index(posts):
    if posts:
        items = "\n".join(post_card(p, "h2") for p in posts)
        listing = f'<ul class="post-grid">{items}</ul>'
    else:
        listing = '<p class="empty">The first post is on its way.</p>'
    body = f"""
  <main id="main" class="writing-page">
    <header class="page-head">
      <p class="label">Writing</p>
      <h1>Notes from building things</h1>
      <p>How my projects work, what broke along the way, and what I learned fixing it. Subscribe with <a href="/feed.xml">RSS</a>.</p>
    </header>
    {listing}
  </main>
"""
    return page("Writing | Tanmay Tiwari", "Notes from Tanmay Tiwari on building software, servers, and small machines.",
                f"{SITE}/writing/", body, bodyclass="page-writing", writing=True)


def render_feed(posts):
    now = dt.datetime.now(dt.timezone.utc).strftime("%a, %d %b %Y %H:%M:%S +0000")
    items = []
    for p in posts[:20]:
        url = f"{SITE}/writing/{p['slug']}/"
        pub = dt.datetime.combine(p["date"], dt.time(9), dt.timezone.utc).strftime("%a, %d %b %Y %H:%M:%S +0000")
        items.append(f"""    <item>
      <title>{html.escape(p['title'])}</title>
      <link>{url}</link>
      <guid>{url}</guid>
      <pubDate>{pub}</pubDate>
      <description>{html.escape(p.get('description', ''))}</description>
    </item>""")
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Tanmay Tiwari, writing</title>
    <link>{SITE}/writing/</link>
    <description>Notes on building software, servers, and small machines.</description>
    <language>en</language>
    <lastBuildDate>{now}</lastBuildDate>
{chr(10).join(items)}
  </channel>
</rss>
"""


def render_sitemap(posts):
    urls = [f"{SITE}/", f"{SITE}/writing/"] + [f"{SITE}/writing/{p['slug']}/" for p in posts]
    body = "\n".join(f"  <url><loc>{u}</loc></url>" for u in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}\n</urlset>\n'


def update_home(posts):
    index = ROOT / "index.html"
    src = index.read_text()
    start, end = "<!-- posts:start -->", "<!-- posts:end -->"
    if start not in src:
        return
    if posts:
        block = '<ul class="post-grid">' + "".join(post_card(p) for p in posts[:3]) + "</ul>"
    else:
        block = '<p class="empty">The first post is on its way.</p>'
    before, rest = src.split(start, 1)
    _, after = rest.split(end, 1)
    index.write_text(f"{before}{start}\n      {block}\n      {end}{after}")


def main():
    write_icons()
    posts = sorted((read_post(f) for f in POSTS_DIR.glob("*.md") if not f.name.startswith("_")),
                   key=lambda p: p["date"], reverse=True)
    posts = [p for p in posts if not p["draft"]]
    slugs = [p["slug"] for p in posts]
    if len(slugs) != len(set(slugs)):
        raise SystemExit("Two posts share a slug.")

    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    OUT_DIR.mkdir()
    (OUT_DIR / "index.html").write_text(render_index(posts))
    for n, p in enumerate(posts):
        newer = posts[n - 1] if n > 0 else None
        older = posts[n + 1] if n + 1 < len(posts) else None
        d = OUT_DIR / p["slug"]
        d.mkdir()
        (d / "index.html").write_text(render_post(p, newer, older))
    (ROOT / "feed.xml").write_text(render_feed(posts))
    (ROOT / "sitemap.xml").write_text(render_sitemap(posts))
    update_home(posts)
    print(f"Built {len(posts)} post(s), {len(ICONS)} icons.")


if __name__ == "__main__":
    main()
