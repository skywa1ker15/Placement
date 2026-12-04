# PLACEMENT

**THINK. PLACE. DOMINATE.** — a premium, fully offline block-placement puzzle game for Android (and the web).

Drag geometric pieces onto an 8×8 board, complete rows and columns to clear them, chain combos, and collect themes, block materials and achievements. No ads, no purchases, no network required.

| Menu | Gameplay | Challenge | Results |
|---|---|---|---|
| ![](docs/screenshots/menu.png) | ![](docs/screenshots/gameplay.png) | ![](docs/screenshots/challenge.png) | ![](docs/screenshots/results.png) |

| Themes | Block packs | Achievements |
|---|---|---|
| ![](docs/screenshots/themes.png) | ![](docs/screenshots/block-packs.png) | ![](docs/screenshots/achievements.png) |

## Features

- **Core engine** — 42 original shapes (lines, squares, L/T/S/Z, plus, U, diagonals…), three pieces per set, simultaneous row + column clears, combo multipliers (x1 → x6) with a 3-move grace window, perfect-clear bonus, line-clear preview, game-over detection. Piece generation is seeded, difficulty-scaled and guarantees at least one placeable piece whenever any shape fits.
- **Modes** — Classic (endless, high score, auto-saved & resumable), Challenge (30 hand-built objectives with puzzle boards, move limits and 1–3 stars), Daily (deterministic per local date, one-time 250 XP reward).
- **Progression** — XP & levels, 29 achievements with original badge icons, 12 themes and 15 block packs unlocked through levels, challenges, dailies and achievements, daily login reward with streak, lifetime stats and game history.
- **Visuals** — Canvas renderer with pre-rendered block sprites (15 distinct materials: classic, neon, glass, crystal, metallic, liquid, holographic, marble, pixel, fire, ice, galaxy, candy, obsidian, gold), drag lift & snap ghost, landing pop, travelling light sweep, glow-then-shrink clears, per-pack particles, escalating screen shake/flash, praise call-outs (NICE! → UNSTOPPABLE!, PERFECT!), animated ambient theme backdrops.
- **Audio** — every sound is synthesised live with the Web Audio API (no samples): 15+ SFX categories, layered clears that grow with line count, and generative ambient music keyed to each theme (calmer in Classic, brighter in Daily). Separate music / SFX volume + mute, vibration toggle.
- **Android** — Capacitor 9, portrait lock, hardware back button (pause → quit → exit), safe areas, haptics, pause audio in background, no scrolling/text selection.

## Tech stack

React 19 · TypeScript · Vite · Canvas 2D · Web Audio · Capacitor 9 (Android) · Vitest

```
src/engine/   pure game logic (board, shapes, scoring, generator, game, challenges, daily, profile, progression, achievements, unlocks, save)
src/render/   canvas renderer (gameView), block materials (packs), themes, particles, colour utils
src/audio/    procedural sound + music engine
src/ui/       React screens & components
src/state/    persistent store (localStorage with backup / corruption recovery)
src/platform/ Capacitor integration (haptics, back button, status bar, lifecycle)
tests/        engine & progression test suites
scripts/      icon / splash generator (SVG → PNG)
```

The engine has no DOM dependencies and is fully unit-tested; rendering and UI only consume it.

## Develop

Requires Node.js 24+ (the Capacitor CLI requires 24; web-only work runs on 22).

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 41 engine / progression / save tests
npm run typecheck
npm run build      # production web build in dist/
```

## Android APK

### CI (recommended)
Every push runs `.github/workflows/android.yml`: install → audit → typecheck → tests → web build → `cap sync` → `gradlew assembleDebug`. The APK is published as a GitHub **pre-release** named `apk-<branch>` (`PLACEMENT.apk` + SHA-256) and as a workflow artifact.

### Local build
Requires JDK 21 and the Android SDK (compile SDK 37, set `ANDROID_HOME`).

```bash
npm run icons            # regenerate icons/splash (optional)
npm run android:build    # web build + cap sync + assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```

- Package id: `com.placement.game` · min SDK 26 (Android 8.0) · target SDK 37
- The APK is a **debug-signed** build: install it by allowing "Install unknown apps" for your browser/file manager. It is not signed for Play Store distribution; to publish, create your own release keystore and configure `signingConfigs` in `android/app/build.gradle` (never commit the keystore).

## Web

`dist/` is a static site (relative asset paths), deployed with Cloudflare Pages (build command `npm run build`, output `dist`).

## Saves

Progress is stored locally (`placement.profile`). Every save keeps the previous good copy as a backup; corrupted data is quarantined (never silently wiped) and the backup restored. Missing/old fields are migrated with safe defaults.

## Credits

All code, graphics, icons and audio are original to this project and generated programmatically. Fonts: Sora and Space Grotesk (SIL Open Font License) via Fontsource.
