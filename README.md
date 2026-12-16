# Tanmay Tiwari, portfolio and writing

Source for [tanmaytiwari.me](https://tanmaytiwari.me): projects on an LED-style board, and a small Markdown blog.

## Write a post

1. Copy `posts/_template.md` to `posts/YYYY-MM-DD-short-name.md`.
2. Fill in `title`, `date`, `description`, and `icon`, and set `draft: false`.
3. Write the post in Markdown below the second `---`.
4. Run `python3 build.py`.
5. Preview with `python3 -m http.server 8765`, then commit and push.

The build writes `writing/`, `feed.xml`, `sitemap.xml`, the pixel icons in `assets/px/`, and the latest three posts on the home page. Never edit those by hand. Posts with `draft: true` and files starting with `_` are skipped.

## Structure

- `index.html` is the home page. The block between `<!-- posts:start -->` and `<!-- posts:end -->` is filled by the build.
- `style.css` styles every page.
- `script.js` draws the name as LED dots, runs the clock, and marks the active nav link. All content reads fine without it.
- `build.py` is the blog and icon builder. Standard library only, no install step.
- `.nojekyll` stops GitHub Pages from running Jekyll over the Markdown files.

Plain HTML, CSS, JavaScript, and one Python script. GitHub Pages publishes `main` through the custom domain in `CNAME`.
