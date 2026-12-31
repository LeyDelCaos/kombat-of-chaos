# Kombat of Chaos

The hidden fighting game of [Ley del Caos](https://leydelcaos.com): one-on-one fights in the
spirit of the 90s arcades, drawn in HD, with the band as fighters and the covers of its
records as stages.

It is a secret: search engines are asked to skip it, and the band's site doesn't link to it
for now.

Version 1.1.

## The game

- **Fighters:** Misael (voice), Christian and Daniel (guitars), Eduardo (bass) and Nikolas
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
turns it on or off. iPhones only allow it to the installed app.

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
Where the browser offers it (Chrome, Edge, Android), the game's menu shows **Install app**;
on an iPhone or iPad it explains how: in Safari, Share › Add to Home Screen.
Opening the game with `?install` goes straight to the menu with **Install app** picked, or to
the how-to on an iPhone or iPad.

## Structure

Plain JavaScript, canvas and WebGL, no libraries, built by GitHub Pages with Jekyll. The scripts load in this order and share `window.Kombat`:

```
assets/js/core.js        measures, maths, the page's text, the options and the pictures
assets/js/ink.js         the pen: ink outlines, painted light and glows
assets/js/fighters.js    who fights: looks, numbers and moves
assets/js/poses.js       the poses and animations of the skeleton
assets/js/faces.js       the drawn faces: calm, shouting and in pain
assets/js/body.js        the bodies in three dimensions, coloured and inked like a cartoon (WebGL 2)
assets/js/rig.js         the fighters put together: skeleton, instruments, prints, portraits, light from behind
assets/js/stages.js      the stages: the shader that moves the covers, and what each one adds
assets/js/effects.js     sparks, shockwaves, projectiles, and fighters that come apart
assets/js/audio.js       sounds and the metal themes (Web Audio API, with no files)
assets/js/input.js       keyboards, gamepads and the touch pad
assets/js/combat.js      the fight: moves, meter, rounds, camera and the computer's play
assets/js/finals.js      the seven Caos Final
assets/js/hud.js         lettering, bars, meter, announcer and cut-ins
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
assets/img/fighters/     El Caos and the prints on the shirts, and the flat fighters for browsers without WebGL 2
assets/fighters/         the fighters: bodies, heads, clothes and shoes, one file each
_models/                 the scripts that make them (not part of the site)
assets/img/stages/       the covers made wide (<stage>.webp), what moves in each (<stage>-map.webp) and the floors
assets/img/icons/        the app's icons
assets/img/kombat-logo.webp the game's logo
```

In a `-map.webp`, red is how near each part is, green is what flows and blue is what glows.

Each fighter is a caricature: a human body with a big head of its own, dressed with cloth that
Blender let fall on it in three positions. The game blends them as arms and legs bend, draws the
face that goes with the moment (calm, shouting or in pain) and colours it all in three flat
tones with an ink line around. The portraits are the same heads, up close. Without WebGL 2 the
fighters are drawn flat. `_models/heads.py` holds each one's features and `_models/feet.py` the
shoes. To make the models again, with a clone of [MakeHuman](https://github.com/makehumancommunity/makehuman):

```
pip install bpy numpy
cd _models
MAKEHUMAN=path/to/makehuman python3 dress.py misael
MAKEHUMAN=path/to/makehuman python3 pack.py misael
```

The version is `VERSION` at the top of `assets/js/core.js`. `_config.yml` explains how to add
another language.

## Credits

- Idea and game: Deivid Ignacio Parra (Deivid21), for Ley del Caos.
- Cover art behind the stages: Eduardo Correa (Un Nuevo Origen, Instintivo, Posesión Infernal,
  Tierra Bendita and Origen), Diego Castillo (Material Grotesco) and Danilo Valdivia Mayor
  (Beffect, 2008).
- The fighters are caricatures of the band, drawn after its 2026 photo; Deivid21's, after his own.
- The bodies start from the human mesh of [MakeHuman](http://www.makehumancommunity.org), given
  to the public domain (CC0).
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

The license covers the code. The band's name, logos, music, photos and cover art, in
`assets/img/`, belong to Ley del Caos and their authors, all rights reserved.
