# Atelier

Atelier is a quiet, full-screen gallery for open-access museum artwork. It discovers works across museum collections, keeps a local saved collection, and supports curated tours and daily discoveries.

## Features

- Search museum collections by title or artist, museum, medium, and date range.
- Browse era filters and curated tours; revisit up to 20 recently viewed works.
- Enter Room Mode to cycle five gallery interiors with two or three distinct framed works per wall; select a frame to focus that artwork.
- Open a daily artwork, share a direct artwork link, or view source and rights details.
- Save works with personal notes, sort the collection, and export or import it as JSON.
- View an artwork-derived color palette, switch fit/fill, toggle Zen mode, and adjust caption contrast.
- Use touch swipes on mobile; use the keyboard shortcuts below on desktop.
- Cache the app shell and recent artwork images for offline viewing when served over HTTPS or localhost.

## Run locally

Serve this folder from a local web server (for example, `python -m http.server 8000`) and open `http://localhost:8000`. Service-worker offline caching is not available when opening `index.html` directly as a `file://` URL. Museum API availability and image palette sampling depend on the source museum's CORS and network policies.

## Publish

Deploy the folder to a static host over HTTPS and preserve its relative file paths. Optional keys in `js/config.js` are visible to every visitor; use only keys intended for public browser use, and keep private credentials on a server.

## Keyboard shortcuts

- `←` / `→`: previous / next artwork
- `Space` or `R`: discover another artwork
- `F`: toggle fit/fill
- `S`: save or remove the current artwork
- `D`: download the image
- `H`: toggle Zen mode
- `Space` / `R` in Room Mode: arrange a new wall and artwork set
- `Ctrl/Cmd + K`: open search
- `?`: open the About and shortcuts panel