# Tanmay Tiwari, portfolio

Source for [tanmaytiwari.me](https://tanmaytiwari.me): an index of projects, with a short about section and contact links.

## Structure

- `index.html` holds all content. Every project is a native `details` row, so the page reads fully without JavaScript.
- `style.css` holds the paper and ink visual system, with a dark theme that follows the system setting or the toggle.
- `script.js` adds the clock, theme toggle, project filters and search (press `/`), hover screenshots, and a live "recently pushed" list from the GitHub API with a static fallback.
- `assets/` holds the portrait and project screenshots taken from each project's own repository.
- `404.html`, `robots.txt`, and `sitemap.xml` cover routing and discovery.

Plain HTML, CSS, and JavaScript with no build step or dependencies. GitHub Pages publishes `main` through the custom domain in `CNAME`.
