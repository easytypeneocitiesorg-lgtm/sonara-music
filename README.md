# SONORA

**Your Music. Your World.**

SONORA is a complete, static music discovery and playback application. It streams openly licensed recordings from the Internet Archive, plays audio files you import from your own machine, and keeps your library on your device. There is no backend, no account, no server runtime, and no secret key in the source.

Built with React 18, Vite 5, the HTML5 Audio API, LocalStorage and IndexedDB. Styled in a monochrome midnight palette.

---

## What works

- **Real playback** through a single persistent audio element that survives navigation. Play, pause, previous, next, seek, volume, mute, shuffle, repeat, queue, auto-next, Media Session integration, and explicit error handling for blocked autoplay, missing URLs and failed requests.
- **Internet Archive provider** — live search, album and artist pages, artwork, and streaming audio from `archive.org`, filtered to the `audio_music` collection and to items that declare a licence. Every track carries its source page and licence link.
- **Local file import** — select one or many MP3, WAV, OGG or FLAC files. SONORA reads ID3v2 tags, falls back to `Artist - Title` filenames, probes duration, stores the audio in IndexedDB, and lets you play, like, queue, add to playlists and remove imported tracks. Works fully offline after import.
- **Library** — liked songs, saved albums, followed artists, created playlists, imported music and recently played, all persisted across reloads.
- **Search** — debounced search across tracks, albums, artists and playlists with loading, empty and error states. Your own library is searched instantly; the archive is queried live.
- **Pages** — Home, Explore, Search, Your Library, Liked Songs, Recently Played, Playlist, Album, Artist, Mix, Settings, and a 404 page.
- **Settings** — theme (Midnight, Carbon, OLED Black), reduce motion, streaming quality, playback preferences, storage usage and clearing, music source preferences, About.
- **Responsive** layout from desktop down to a 375px phone, with a compact mobile player and reachable track actions.

### Music providers: what is genuine and what is not

| Provider | Status | Requirements | Notes |
| --- | --- | --- | --- |
| Internet Archive | Working | None | Public CORS-enabled endpoints. Only licence-declaring `audio_music` items are surfaced. Availability depends on the archive and on the specific recording. |
| Local files | Working | None | Audio stays in this browser's IndexedDB. No upload, no network request. |
| Jamendo | Implemented, needs your client ID | Free `client_id` from [devportal.jamendo.com](https://devportal.jamendo.com) | A static site cannot hide a client ID, so SONORA never ships one. Paste your own in Settings; it is stored only in your browser and sent directly to Jamendo. Until then the provider is clearly marked as not configured, not faked. |

No provider is represented as offering playback it cannot legally or technically provide. SONORA does not bypass DRM, does not scrape protected streaming services, and does not ship unauthorized downloads. Commercial services such as Spotify are not presented as full-playback sources.

### Honest storage limits

- Preferences and library metadata live in LocalStorage under `sonora.settings.v1` and `sonora.library.v1`.
- Imported audio lives in the IndexedDB database `sonora`, store `audio`.
- Everything is per-browser and per-device. There is no cloud sync and no account.
- Browsers can evict site storage when space runs low, and private windows discard it when closed. Large audio collections may not persist forever. Keep your original files. Settings shows current usage and can clear the library.

---

## Requirements

- Node.js 18 or newer (Node 20 recommended)
- npm 9 or newer

## Run locally

```bash
npm install
npm run dev
```

Vite prints a local URL, usually `http://localhost:5173`.

## Production build

```bash
npm run build
npm run preview
```

`npm run build` writes a standard Vite `dist/` directory. `npm run preview` serves that build locally, usually at `http://localhost:4173`.

The build uses `base: './'`, so the output works at a domain root or in a sub-path.

---

## Deploy to GitHub, then Tencent EdgeOne Pages

### 1. Create the GitHub repository

1. Sign in to GitHub and choose **New repository**.
2. Name it `sonora`, choose Public or Private, and do **not** add a README, .gitignore or licence (this project already has them).
3. Create the repository.

### 2. Upload the project

**Option A — GitHub website**

1. Extract `SONORA.zip`.
2. On the new repository page choose **Add file → Upload files**.
3. Drag in the contents of the extracted `sonora` folder: `index.html`, `package.json`, `package-lock.json`, `vite.config.js`, `README.md`, `.gitignore`, and the `public/` and `src/` folders.
4. Do **not** upload `node_modules/` or `dist/`. They are generated and already ignored.
5. Commit the files.

**Option B — Git command line**

```bash
cd sonora
git init
git add .
git commit -m "SONORA static music app"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/sonora.git
git push -u origin main
```

`.gitignore` excludes `node_modules`, `dist` and local noise.

### 3. Import into Tencent EdgeOne Pages

1. Sign in to the Tencent EdgeOne console and open **Pages**.
2. Choose **Create project** (or **New project**) and select **Import Git repository**.
3. Authorize GitHub if prompted, then select your `sonora` repository and the `main` branch.
4. Use these build settings exactly:

   | Setting | Value |
   | --- | --- |
   | Framework / preset | **Vite** |
   | Root directory | **./** (repository root) |
   | Install command | **npm install** (or `npm ci`) |
   | Build command | **npm run build** |
   | Output directory | **dist** |
   | Node version | **18** or **20** |
   | Environment variables | **None required** |
   | Backend / server runtime | **None** |

5. Start the deployment and wait for the build to finish. The site is served from `dist`.

No `.env` file is needed. No secret API keys are embedded. No serverless functions, databases or server runtime are used.

### Routing and refreshes

SONORA uses hash-based routes such as `https://your-site/#/explore` and `https://your-site/#/album/archive/ITEM`. Because everything after `#` is handled in the browser, direct links and page refreshes work on any static host without rewrite rules. `public/404.html` is included and is copied to `dist/404.html` for hosts that serve a custom not-found page.

---

## Project structure

```
sonora/
├── index.html                 App shell, fonts, meta
├── package.json
├── package-lock.json
├── vite.config.js             Static build, relative base
├── .gitignore
├── README.md
├── public/
│   ├── 404.html
│   └── favicon.svg
└── src/
    ├── main.jsx               Providers and CSS entry
    ├── App.jsx                Routing, layout, lazy pages
    ├── router.jsx             Hash route parsing and navigation
    ├── components/            Sidebar, TopBar, Player, Queue, dialogs, rows, cards
    ├── context/               Settings, Library, Playback, UI, Toast providers
    ├── hooks/                 Async and debounce hooks
    ├── pages/                 Home, Explore, Search, Library, Liked, Recent,
    │                          Playlist, Album, Artist, Mix, Settings, NotFound
    ├── services/
    │   ├── idb.js             IndexedDB storage for imported audio
    │   ├── storage.js         LocalStorage helpers and persistence
    │   ├── settings.js        Preference storage
    │   ├── catalog.js         Provider aggregation
    │   ├── format.js          Track and duration formatting
    │   └── providers/         archive.js, jamendo.js, local.js, index.js
    └── styles/                base, layout, components, pages
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |

## Attribution

Recordings streamed from the Internet Archive remain the property of their rights holders and are used according to the licence attached to each item. SONORA always links back to the source item and its licence. Jamendo results are provided under Jamendo's terms and the licence of each track. Imported files are your responsibility.

---

SONORA is a static front end. It has no server, no analytics, no tracking and no account system.
