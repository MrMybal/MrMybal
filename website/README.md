# Project repositories — local catalogue

A bilingual, static catalogue of all 73 public project repositories: 27 applications, 17 libraries, 19 developer tools and 10 plugins. The complete `showcases.html` catalogue includes projects without an external showcase. Individual pages present original logos, available images, sources, documentation and current published releases. `downloads.html` collects projects with downloadable packages. Images and logos are local, with provenance in `assets/sources.json`.

## Build and preview

Requires Node.js 22 or newer. No packages or network access are needed for the regular build.

```powershell
node build.mjs
node verify.mjs
node preview.mjs
```

Open `http://127.0.0.1:4187/MrMybal/`. The preview intentionally uses a project subpath. Stop it with Ctrl+C. A different port can be selected with `node preview.mjs --port 4188`.

The generated entry point is `dist/website/index.html`. Open it directly for offline use. Use `?lang=fr` for French; English is the default. Both languages, navigation, search, filters and image enlargement work without fetching content at runtime.

## Maintained files

- `content.mjs`: bilingual project descriptions, categories and upstream attribution.
- `catalogue.json`: prepared project records, source links and local asset paths.
- `build.mjs`, `styles.css`, `presentation.css`, `downloads.css`, `site.js`: page generation, styling and browser interactions.
- `releases.mjs`: package selection from verified GitHub release metadata. Internal payload archives, updater engines, checksums and dependencies are excluded from application download buttons. Original filenames distinguish variants; archives are not described as self-contained portable packages.
- `media-supplement.json`: additional verified project screenshot paths, beyond the README images.
- `assets/`: selected original logos and real application captures, with provenance and notices.
- `prepare.mjs`: the explicit networked preparation step. It reads `.cache/refresh-inventory.json` and `.cache/refresh-readmes/`, collected from the public GitHub API. It respects repository default branches and stops if a refresh would remove existing verified artwork. These ignored research records are not build dependencies or public content.

Generated files, research records, logs and screenshots used for QA are ignored. Update maintained descriptions and prepared records before running the build again. CSS and JavaScript filenames include content hashes.

## GitHub Pages

The target URL is `https://mrmybal.github.io/MrMybal/`. The root profile README links to this site and to its complete showcase catalogue. The local preview uses the same `/MrMybal/` subpath.

The prepared `.github/workflows/pages.yml` builds and verifies the static site with Node 22, uploads only `website/dist/website`, then deploys through the official GitHub Pages actions. It runs on a relevant push to `main` or by manual dispatch. No package installation, live API access or ignored research data is needed during the build.

Before the first publication, choose **Settings → Pages → Source → GitHub Actions** in the repository, then publish the reviewed source to `main` and run the workflow. Preparing these files locally does not enable Pages or publish anything. Until that deployment succeeds, the README's target website URL may return 404.

For future content updates, refresh the public README/release research, update maintained descriptions, run `node prepare.mjs` explicitly with network access, then build and verify before publishing. The regular build always uses the committed catalogue snapshot.
