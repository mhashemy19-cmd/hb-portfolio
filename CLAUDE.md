# HB Portfolio — Mohammad Hashemi

Static multi-page site (no build framework), hosted on GitHub Pages:
https://mhashemy19-cmd.github.io/hb-portfolio/ (branch `main`, root).

## Structure
- Pages: index, work, project (?id=…), studio (3D walk), tools, about, contact, services, 404
- assets/css/site.css — all styles (dark cinematic tokens on :root)
- assets/js/site.js — shared runtime: EN/FA i18n + RTL, header/footer/FAB injection, contact panel, quote form (WhatsApp/Telegram), lightbox, page renderers from content.json
- assets/js/scene/film.js — home page: one sticky canvas, scroll drives the camera through 7 shots (.shot sections in index.html). camera.js = the 3D camera model, items.js = work frames, set.js = virtual behind-the-scenes set shown on the monitor until home.reel.video is filled
- assets/js/scene/space.js — draggable 3D space on work.html
- Theme: navy #141E30/#35577D. Headings Yekan Bakh; body Dana (file still missing, see @font-face in site.css)
- assets/js/studio.js — first-person walk through a Persian courtyard (one shared arch profile ARCH, module M, pool, 4+4 chambers = projects, iwan = products on sale). Adaptive quality; Reflector + bloom on desktop only
- content/content.json — ALL editable content (text EN/FA, projects, tools, timeline, contact)
- content/admin.json — SHA-256 hashes of admin username/password (first gate only)
- content/media/ — images
- admin/index.html — content editor; saves via GitHub REST API with a fine-grained token (Contents: read & write on this repo)
- assets/js/preview.js — live preview beside the editor: same-origin iframe; site.js reads the unsaved draft from parent.__hbDraft(). Pages with 3D reload when works/tools change, others update in place
- assets/js/translate.js — admin fa/en auto-translation (MyMemory, free, no key). The side typed first is the source; hand-corrected text is never overwritten automatically
- _dev/make_content.py, _dev/build_pages.py — generators used to create content.json and the HTML pages (paths inside may point to /home/claude/hb-site/v3 — adjust to repo root)

## Run locally
Must be served over HTTP (fetch of content.json fails on file://):
    python3 -m http.server 8000   → http://localhost:8000/

## Contact (real)
Email Mhashemy54@yahoo.com · Phone/WhatsApp/Telegram +989211359942 · Instagram @hashemibros · Mashhad, Iran

## Known gaps / next steps
- 5 projects have no images (Zargar, PICTO, Gold, Residential, Podcast); showreel video missing
- Timeline years approximate
- 3D hero/studio not tuned on real GPU; check performance on mobile
- Admin login hash is public; real protection is the GitHub token
- Keep: EN default + FA RTL, prefers-reduced-motion, no horizontal overflow at 390px
