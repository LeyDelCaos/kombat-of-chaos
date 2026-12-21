# Kombat of Chaos

The hidden arcade fighting game of [Ley del Caos](https://leydelcaos.com): a
one-on-one fight in the style of the early-90s arcades, with the band as fighters.

On the band's site it is a secret: the Konami code (↑ ↑ ↓ ↓ ← → ← → B A) on any page, or
seven quick taps on the footer logo, opens the game in the page's language. Search engines
are asked to skip it.

Version 1.1.

## The game

- **Fighters:** Misael (voice), Christian and Daniel (guitars), Eduardo (bass) and Nikolas
  (drums), drawn in code as pixel art, each with a special move from their instrument.
  El Caos is the final boss. Deivid21 is a secret fighter: beat the arcade mode, or type
  DEIVID on the select screen.
- **Modes:** arcade against the computer (the other four members, then El Caos) and two
  players on one keyboard.
- **Caos Final:** in the deciding round the loser stands dazed; down + special finishes them.
- **Sound:** made in the browser with the Web Audio API, with no files. M mutes.
- **Languages:** English (`/`), Spanish (`/es/`) and Portuguese (`/pt/`).

## Install it as an app

The game is a web app: installed, it opens full screen with its own icon and works offline.
Where the browser offers it (Chrome, Edge, Android), the game's menu shows **Install app**;
on an iPhone or iPad it explains how: in Safari, Share › Add to Home Screen.
Opening the game with `?install` (as the band site's **Install the game** does, under Kombat of Chaos in its side menu) goes
straight to the menu with **Install app** picked, or to the how-to on an iPhone or iPad.

## Controls

| | Player 1 | Player 2 |
|---|---|---|
| Move, jump, crouch | W A S D | Arrows |
| Punch · Kick · Block · Special | J · K · L · I | Numpad 1 · 2 · 3 · 5 |
| Start | Enter | Numpad Enter |

Down + punch is an uppercut, down + kick a low kick, down + block a low block. Phones get a
touch pad, and any gamepad works. On a phone held upright, a pop-up suggests turning it
sideways. Esc goes back to the band's site.

## Structure

Plain JavaScript and canvas, no libraries, built by GitHub Pages with Jekyll.

```
_config.yml                  site settings, the languages, and the band's site for "Back to the site"
_data/languages.yml          the languages and their prefixes
_data/i18n/<lang>.yml        the page's title and the screens' text, per language
_includes/manifest.json      the web app manifest, per language
_layouts/game.html           the page: canvas, touch pad, text, scripts
_pages/index.html            the game in English, at /
_pages/lang/<lang>/          the game in each other language (es → /es/, pt → /pt/)
_pages/manifest.webmanifest  the app manifest in English (and in each lang/ folder)
_pages/sw.js                 the service worker: keeps the game in a cache to play offline
assets/js/sprites.js         the fighters: one skeleton, posed by angles, drawn as pixel art
assets/js/audio.js           sounds and the chiptune music (Web Audio API)
assets/js/game.js            the game: input, fighting, the computer opponent, screens
assets/css/kombat.css        the cabinet screen, CRT scanlines, the touch pad and the turn-your-phone pop-up
assets/img/icons/            the app's icons
assets/img/portraits/        the members' portraits for the select screen
```
The version is `VERSION` at the top of `assets/js/game.js`. `_config.yml` explains how to add
another language.

## Credits

- Idea and game: Deivid Ignacio Parra (Deivid21), for Ley del Caos.
- Arcade portraits of the members: Rafael Oteiza
  ([RafaOteiza](https://github.com/RafaOteiza)), used with his permission.

Kombat of Chaos is a fan homage. Mortal Kombat is a trademark of Warner Bros.
Entertainment Inc.; this game is not affiliated with it.

## License

Copyright (C) 2006 - 2026 Ley del Caos\
Copyright (C) 2017 - 2026 Deivid Ignacio Parra (Deivid21)

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE).
