# Kombat of Chaos

![Kombat of Chaos: the band and the logo, with El Caos over the name](assets/img/banner.jpg)

The hidden fighting game of [Ley del Caos](https://leydelcaos.com): one-on-one fights in the
spirit of the 90s arcades, drawn in HD, with the band as fighters and the covers of its
records as stages.

It is a secret: search engines are asked to skip it, and the band's site doesn't link to it
for now.

Version 2.0.

## The game

- **Fighters:** Mayza (voice), Christian and Daniel (guitars), Eduardo (bass) and Nikolas
  (drums). Each has two special moves, a Caos Total and a Caos Final made from their
  instrument, and their own speed, power and guard. El Caos, the creature on the cover of Un
  Nuevo Origen, is the final boss. Deivid21, the light technician, is a secret fighter: beat
  the arcade mode, or type DEIVID while choosing a fighter.
- **Stages:** one per record: Un Nuevo Origen, Instintivo, Posesión Infernal, Tierra Bendita,
  Origen, Material Grotesco and Beffect. The covers move: smoke, fire and clouds flow, near
  parts slide with the camera, and the floor mirrors them.
- **Modes:** arcade (four rivals, then El Caos), two players on one keyboard or with gamepads,
  and training. Four levels of difficulty.
- **Languages:** English (`/`), Spanish (`/es/`) and Portuguese (`/pt/`).

## How to fight

| | Player 1 | Player 2 | Gamepad |
|---|---|---|---|
| Move, jump, crouch | W A S D | Arrows | Stick |
| Punch · Kick | J · K | Numpad 1 · 2 | A · B |
| Block · Special | L · I | Numpad 3 · 5 | X · Y |
| Block + special, in one key | O | Numpad 6 | R |
| Pause | Enter | Numpad Enter | Start |

Phones get a stick and buttons on the screen (C is block + special). On a keyboard without a
numpad, player 2 also has , . / ; and '. M mutes and Esc goes back.

On a phone or tablet, turning it sideways fills the screen, without the browser's bars; a touch
does it too. Upright, a notice offers to play sideways: the phone turns the screen or, where the
browser can't ask it to, the page turns the game. F fills the screen on a computer, and Options
turns it on or off. iPhones only allow it to the installed app. Elsewhere the installed app opens
full screen by itself, and a touch gets rid of the system's bars if they show.

- **Chains:** punch, punch, punch; after a blow lands, a kick or a special can follow. Down +
  punch sends the rival up, to keep hitting before they land.
- **Guard:** down + block stops low blows; blows from above are blocked standing. A throw
  (forward + punch, close) goes through a block.
- **Chaos meter:** block + special spends it. One part makes a special stronger, two break out
  of the rival's chain, and all three are the **Caos Total**.
- **Caos Final:** in the deciding round the loser stands dazed. Down + special ends it with the
  fighter's own scene; any other blow is an ordinary K.O.

## Install it as an app

The game is a web app: installed, it opens full screen with its own icon and works offline.
Where the browser offers it (Chrome, Edge, Android), the game's menu shows **Install game**;
on an iPhone or iPad it explains how: in Safari, Share › Add to Home Screen.
Opening the game with `?install` goes straight to the menu with **Install game** picked, or to
the how-to on an iPhone or iPad.

## Structure

Plain JavaScript, canvas and WebGL, no libraries, built by GitHub Pages with Jekyll. The scripts load in this order and share `window.Kombat`:

```
assets/js/core.js        measures, maths, the page's text, the options and the pictures
assets/js/ink.js         the pen: ink outlines, painted light and glows
assets/js/fighters.js    who fights: looks, numbers and moves
assets/js/poses.js       the poses and animations of the skeleton
assets/js/puppet.js      the drawings that move: each piece hung from the skeleton (WebGL, or without it)
assets/js/rig.js         the fighters put together: instruments, energy, portraits, light from behind
assets/js/stages.js      the stages: the shader that moves the covers, and what each one adds
assets/js/effects.js     sparks, shockwaves, projectiles, and fighters that come apart
assets/js/audio.js       sounds and the metal themes (Web Audio API, with no files)
assets/js/input.js       keyboards, gamepads and the touch pad
assets/js/combat.js      the fight: moves, meter, rounds, camera and the computer's play
assets/js/finals.js      the seven Caos Final
assets/js/hud.js         lettering, bars, meter, announcer and cut-ins
assets/js/logo.js        the game's logo, and El Caos coming at you when you press start
assets/js/screens.js     title, menus, choosing, ladder, options, help and endings
assets/js/game.js        the start: canvas size, loop, installing
```
```
_config.yml              site settings, the languages, and the band's site for "Back to the site"
_data/languages.yml      the languages and their prefixes
_data/i18n/<lang>.yml    the page's title and the screens' text, per language
_includes/manifest.json  the web app manifest, per language
_layouts/game.html       the page: canvas, touch pad, text, scripts
_pages/                  the game in English, its manifest and the service worker (sw.js)
_pages/lang/<lang>/      the game and its manifest in each other language (es → /es/, pt → /pt/)
assets/css/kombat.css    the picture, the touch pad and the turn-your-phone pop-up
assets/fonts/            New Rocker and Barlow Condensed, with their license
assets/fighters/         the fighters: a picture with the pieces of each one, and where they go
_art/                    the scripts that cut the illustrations in pieces (not part of the site)
assets/img/stages/       the covers made wide (<stage>.webp), what moves in each (<stage>-map.webp) and the floors
assets/img/icons/        the app's icons
assets/img/kombat-letters.webp the game's logo: its letters
assets/img/kombat-face.webp    and its face, with the jaw apart, below
assets/img/banner.jpg    what a shared link shows
```

In a `-map.webp`, red is how near each part is, green is what flows and blue is what glows.

Each fighter is an illustration cut in pieces: head, torso, hips, whole arms and legs, and
boots, with three faces (calm, shouting and in pain). `<id>.webp` holds the pieces and
`<id>.json` says where each one is and where its joints are. The game hangs them from one
skeleton and bends them with it, so every fighter has every move, and draws the stage's light
around them. To cut them again, with the original illustrations (`select.jpg`, `boss.jpg` and
`deivid.jpg`, kept apart from this repository) and the UnifrakturCook font for the cap:

```
pip install opencv-python-headless numpy pillow
cd _art
ART=path/to/illustrations CAP_FONT=path/to/UnifrakturCook-Bold.ttf python3 atlas.py misael
```

The logo and the app's icons come from `_art/logo.py`, and its face from `boss.jpg`, enlarged by
`_art/enlarge.py`; both say what they need at the top.

The version is `VERSION` at the top of `assets/js/core.js`. `_config.yml` explains how to add
another language.

## Credits

- Idea and game: Deivid Ignacio Parra (Deivid21), for Ley del Caos.
- Cover art behind the stages: Eduardo Correa (Un Nuevo Origen, Instintivo, Posesión Infernal,
  Tierra Bendita and Origen), Diego Castillo (Material Grotesco) and Danilo Valdivia Mayor
  (Beffect, 2008).
- The fighters' illustrations: Deivid Ignacio Parra (Deivid21).
- Arcade portraits of version 1: Rafael Oteiza
  ([RafaOteiza](https://github.com/RafaOteiza)), used with his permission.
- Fonts: New Rocker (Impallari Type) and Barlow Condensed (The Barlow Project Authors), under
  the SIL Open Font License ([assets/fonts/OFL.txt](assets/fonts/OFL.txt)).

Kombat of Chaos is a fan homage. Mortal Kombat is a trademark of Warner Bros.
Entertainment Inc.; this game is not affiliated with it.

## License

Copyright (C) 2006 - 2026 Ley del Caos\
Copyright (C) 2017 - 2026 Deivid Ignacio Parra (Deivid21)

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE).

The license covers the code. The band's name, logos, music and cover art, in `assets/img/`, and
the fighters' illustrations, in `assets/fighters/`, belong to Ley del Caos and their authors, all
rights reserved.
