# illia.rocks: the personal site

A one-page static site at `https://illia.rocks`: the name, contact links and a pile of rocks to throw around. Public repo
`Galathius/illia.rocks`, served by GitHub Pages (`CNAME`). **A push to `main` is the deploy.**

This file sits in `.claude/` and not in the root because Pages would publish a root `CLAUDE.md` at
`illia.rocks/CLAUDE.md`; dot-folders are not published.

## Layout

- `index.html`: the page, its meta and Open Graph tags (`og.png`, 1200×630).
- `application.js`: the rocks, a 2D physics scene on Matter.js: dropping and throwing rocks, «Gather stones»,
  «Dynamite», tilt on phones, the avatar under the pile (`avatar*.webp`) and its popup.
- `application.css`: styles, light and dark.
- `vendor/matter.min.js` and `fonts/*.woff2`: vendored with their licenses next to them.
- `wishlist/`: the wishlist's front end. It belongs to the wishlist project (`~/kamianica/wishlist`, its `CLAUDE.md`
  and `product.md`): read those before touching it. Its tests: `node --test wishlist/` from this folder.

## Rules

- No build step, no npm, no CDN, no analytics, no third-party requests: everything is served from this repo.
- The repo is public: nothing personal beyond what the page already shows (name, GitHub, LinkedIn, email).
- Preview locally: `python3 -m http.server 8080`, then `http://localhost:8080/`.
- A finished and checked change (tests pass where there are any, looked at in a browser): commit only the files it
  touched and `git push origin main` without asking, then say it is deployed. Ask before a force-push or anything
  else that rewrites history.
- Checked out on the beelink (`~/kamianica/illia.rocks`) and the Mac (`~/Projects/kamianica/illia.rocks`): pull
  before committing.
