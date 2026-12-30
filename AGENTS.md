# schem.ist — instructions for coding agents

**Read `readme.md` first.** It holds the goals, requirements and open actions, which are not repeated here. This file only adds what an agent needs to do the work. In case of conflicts, edit this file to match `readme.md`.

**Before working on an app, read its own `docs/<app>/readme.md`** (see Project readme below). Its instructions apply to that app on top of this file.

Hosted on GitHub Pages at https://schem.ist from the `docs/` folder of `main`. User data lives in the URL hash, never on a server.

The owner may perform edits from a phone with limited screen size. Explain changes briefly in plain words in the PR and include screenshots if it helps to be concise.

## Hard rules (on top of the readme)

- **No build step** means: no bundlers, frameworks, transpilers, TypeScript or CSS preprocessors. Plain HTML, CSS and ES modules, served exactly as committed.
- **Never push to `main`.** Work on a branch and open a pull request. Merging is the owner's decision.
- **Never change how an existing app encodes its URL data, never rename or move a published app folder** (one on the home page and Atom feed). Drafts can be renamed. Breaking change → new folder, as with `montecode/`, `montecode2/`, `montecode3/`.
- **No backward compatibility for drafts** (folders starting with `-`). They were never published, so nobody depends on them. Change their URL data, notation, settings or files in place, and delete the old way: no conversion of old links, no fallback, no second version folder. The rule above starts when the app is published.
- **Every visible string in both English and French.**
- **No secrets.** Don't add keys or tokens. Don't edit `docs/_env/`.
- **No new dependency without asking** in the PR description first.
- **One script language: JavaScript.** Pages use plain ES modules; offline scripts (checks, generators) are Node ES modules run with `node`, like `makefeed.js` and `check.js`. No Python or other script languages in this repo (the private data repo below may use any).
- **Nothing raw or bulky in this repo.** It is public, and everything in `docs/` is published live on GitHub Pages. Purchased or raw datasets and their preprocessing live in the private repo [`hville/schemist-data`](https://github.com/hville/schemist-data) (one folder per app, e.g. `resto/`, whose `readme.md` has that side's status and next steps). To work on both, have it next to this repo (`../schemist-data`): a cloud session must have it attached, since it is private. Commit here only the compact, privacy-clean static files a page actually serves, inside `docs/<app>/`.

## Layout

```
docs/                 served site root (GitHub Pages, CNAME schem.ist, .nojekyll)
  index.html          home page: dated list of apps, newest first
  feed.atom           Atom feed, rebuilt automatically on main — never edit by hand
  404.html            shown at any missing address: link files with absolute /… paths
  <app>/index.html    one folder per app, self-contained, imports shared code
  <app>/readme.md     the app's ASCII-art image, concept, goals, open actions and instructions
  -<draft>/           unfinished apps, not on the home page or feed
  _src/               shared site code (see below)
  _npm/               npm packages pre-bundled by unnode — generated, committed
  _lib/               third-party static files (water-dark2.css, imported by main.css)
  _data/              reference/scratch data, not part of any app
  _env/               API key (see readme)
.github/workflows/    feed.yml (see Feed below)
.editorconfig         indentation and line endings
package.json          npm dependencies + unnode devDependency
package-lock.json     locked versions, updated by npm
makefeed.js           builds docs/feed.atom from the home page list
check.js              loads every page in a headless browser, reports titles and errors
readme.md             owner's notes and project rules
```

## Shared building blocks (`docs/_src/`)

- `main.css` — site styling. Every page links it.
- `data-lang.js` — load with `<script type=module src="../_src/data-lang.js">`. Defines the `<data-lang>en fr</data-lang>` element (language radio buttons) and switches every element marked `data-lang`.
- Bilingual text, two forms:
  - short: `<h3 data-lang>source text // texte initial</h3>` (split on `//`, in the order of the `<data-lang>` list)
  - rich: `<span data-lang><span lang=en>…</span><span lang=fr>…</span></span>`
  - page title: `<title data-lang>source text // texte initial</title>` (short form only; every page has one, so tabs and bookmarks show the app's name)
  - `data-lang="js code"` with a value runs that code with `this` = the element on each language change (e.g. to set a localized `href`).
- `hash-data.js` — URL state, used by every app. The hash is `#<lang>/<data>`. Use:
  ```js
  import hashData from '../_src/hash-data.js'
  const save = hashData(({data, lang}) => { /* restore state from data */ })
  save({data: '...'})   // writes #lang/<encoded data>
  ```
  `data` is compressed with `@hugov/shorter-string2` (CompressionStream, deflate-raw) by default; pass custom `enc`/`dec` as 2nd/3rd arguments, or `null, null` for raw text.
- `editable.js` — makes an element contentEditable and fires `change` on blur.
- `notation/` — readers and writers of music notations, shared by `-muse/` and `-notation/`. Every reader makes a tune with `finish()` of `tune.js`, every writer starts from one.
- `lang-swap.js`, `lang-event.js` — internals of the above.

Copy the head and header block of an existing app (e.g. `docs/bwt/index.html`) for any new page: same `<html lang=en>`, meta tags, favicon link (`<link rel=icon type=image/svg+xml href=/favicon.svg>`), `<title data-lang>`, `<meta name=description content="english / français">` (one line, both languages: it can't switch), `main.css`, `data-lang.js`, and the header row with the home link, title and `<data-lang>en fr</data-lang>`.

Placeholders: when a text is unknown, never copy it from another page. Write `[insert <what>: english / français]` (e.g. `[insert description: english / français]`) so the owner finds every gap with a search for `[insert`. Don't replace a placeholder with your own guess unless asked.

## npm libraries (unnode)

- Browser code imports libraries by path, never by bare name: `import Rec from '/_npm/sample-distribution.js'`, or a sub-file `'/_npm/@hugov/shorter-string/src/bwt.js'`.
- To add or update a library: add it to `package.json`, `npm install`, then from `docs/` run `npx unnode _npm`. unnode bundles only the `/_npm/...` paths that source files actually import. Commit the generated files in `docs/_npm/`.
- Or run `npm run dependencies` (works on Windows and Linux).

## Adding a new app

1. New drafts: `docs/-<short-name>/` (lowercase, no spaces), off the home page. A draft can start with just `readme.md` (see Project readme below) while the concept is being shaped, then add `index.html` when ready. Publishing (removing the `-`, linking it) only when the owner says so.
2. All UI text bilingual. All state that should survive a reload goes through `hash-data.js`.
3. To publish: add an entry at the top of the list in `docs/index.html` with `<time>YYYY-MM-DD</time>` and links to `./<name>/index.html#en` and `#fr`.
4. The feed updates itself after the merge (see Feed below).

## Project readme

Every project folder in `docs/` (all folders without the `_` prefix, drafts included) has a `readme.md`. It starts with the project name as a level 1 header (the folder name without the draft `-`), then an ASCII-art image in a `text` code block, then the owner's notes and per-project instructions:

````md
# bwt

```text
+-----------------------------+
|                             |
|     [insert ascii art]      |
|                             |
+-----------------------------+
```
````

Rules:
- A new project folder gets a `readme.md` that starts with the placeholder above. The owner replaces it; don't draw one yourself unless asked.
- The image is at most 31 characters wide, the width of the placeholder box. Wider lines scroll sideways in GitHub's mobile view on phones. 31 leaves a margin: measured, 32 fit at 360 px wide, 33 at 375 px, 40 only at 430 px. Plain ASCII only: emoji, accented letters and box-drawing characters can be wider and break the alignment. Spaces, not tabs.
- The content below the image is the owner's. Don't edit it unless asked, except to remove an open action the PR completes (same rule as for the main `readme.md`).
- Keep the name `readme.md`, lowercase, at the root of the folder. A draft keeps it when it is published.

## Feed (`docs/feed.atom`)

- The feed is generated from the `<ul>` list in `docs/index.html`: one entry per `<li>`, nothing else. Drafts are not on the home page, so they never reach the feed.
- **Automatic:** when `docs/index.html` or `makefeed.js` changes on `main`, the GitHub workflow `feed` (`.github/workflows/feed.yml`) rebuilds the feed and commits it to `main` as `github-actions[bot]`. This is the one exception to "never push to main", approved by the owner, and it only ever touches `docs/feed.atom`.
- On a PR, the same workflow only checks that the home page list can be read. No need to commit `docs/feed.atom` in a PR; running `node makefeed.js` locally is fine for a preview. Never edit the feed by hand.
- Keep each home page item in one of the existing forms (`<span lang=en>…</span><span lang=fr>…</span>`, `<a lang=en …>`, or `<span data-lang>en // fr</span>`), with a `<time>YYYY-MM-DD</time>`. The script stops with an error otherwise.
- An entry's id is its date + page path. Don't change the date of an item already published, or readers will show it again as new.

## Code style

- Tabs, LF, final newline (`.editorconfig`); spaces for `.md`, `.json`, `.yml`.
- Terse HTML is fine (unquoted attributes, as in existing pages). Vanilla JS, small functions, no classes unless needed.
- Comments and commit messages in English.

## Before opening a PR — check your work

1. Run `node check.js` (or `node check.js <folder> …` for some apps only). It serves `docs/` like GitHub Pages, opens each page in every language of its `<data-lang>` list, and prints the title and errors. Add `--shots <dir>` for phone-width screenshots. Compare with a run on `main`: drafts may already have errors, a PR must not add any. `external:` lines are other hosts, mostly blocked in cloud sessions.
2. For interactive checks, serve the site with `node check.js --serve` (serves `docs/` at http://localhost:8000 like GitHub Pages, as pages use absolute `/…` paths) and open every page you changed with a headless browser, in both `#en` and `#fr`:
   - text switches language, nothing left untranslated
   - set some state, reload the produced URL, confirm the same state comes back
   - confirm an old URL from the home page still loads (for changed apps)
3. Take screenshots (en and fr, phone width ~390px) and put them in the PR.
4. PR description: what changed, why, how to try it (a link with example state), anything uncertain.

## Don't touch unless asked

- `docs/_env/`, draft folders, `readme.md`, `docs/_data/`.
- Exception for `readme.md`: when a PR completes an item of the "Future pipeline", remove that item in the same PR. Change nothing else in the readme.
