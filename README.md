<div align="center">

# 🎹 Piano

**A playable classic piano in your browser — by Biruk Setotaw**

[![Play it live](https://img.shields.io/badge/Play_Live-2ea44f?style=for-the-badge&logoColor=white)](https://bsbiruk360.github.io/piano/)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![License: MIT](https://img.shields.io/badge/License-MIT-3da639?style=for-the-badge)

[![Piano — playable virtual piano in walnut finish](docs/preview-walnut.jpg)](https://bsbiruk360.github.io/piano/)

</div>

A complete little piano app that runs entirely in the browser: 17 sample-played keys from **C4 to E5**, three cabinet finishes, sustain, octave shift, glissando, a 4-beat count-in recorder, playback and two built-in songs. Built with plain HTML, CSS and JavaScript — no frameworks, no build step, no dependencies.

## Three finishes

<p align="center">
  <img src="docs/preview-walnut.jpg" alt="Walnut finish" width="32%">
  <img src="docs/preview-black.jpg" alt="Black lacquer finish" width="32%">
  <img src="docs/preview-ivory.jpg" alt="Ivory finish" width="32%">
</p>

## Features

- **Classic wooden cabinet** with ivory and ebony keys, a brass emblem, a burgundy felt strip and real piano note samples.
- **Three cabinet finishes** — Walnut, Black lacquer and Ivory — switchable from the Finish swatches.
- **17 keys** — 10 white and 7 black — covering **C4 to E5**.
- **Click, tap or type** to play. Notes ring together, so you can play chords.
- **Glissando** — press and drag across the keys with a mouse or finger to slide smoothly from note to note.
- **Sustain toggle** — let notes ring after release, or damp them when the key is released.
- **Labels** — show keyboard letters, real note names (`C4`, `D4`, …), or hide them.
- **Octave shift (− / +)** — transpose the keyboard down or up one octave (C3–E4, C4–E5 or C5–E6). Note labels update to match.
- **Record and playback** — press Record for a 4-beat count-in, play, then press Stop. Play the take back with the keys lighting up, or Clear it.
- **Play a song** — choose *Ode to Joy* or *Twinkle Twinkle* and watch the keys move. Press Stop to end early.
- **Remembers your setup** — volume, label mode, sustain, octave shift, finish and your last take are saved in your browser.
- **Responsive** — the piano scales to fill the screen on desktop and stays compact on phones.

## How to play

| Keys | Keyboard keys |
| --- | --- |
| White keys | `A` `S` `D` `F` `G` `H` `J` `K` `L` `;` |
| Black keys | `W` `E` `T` `Y` `U` `O` `P` |

The keys run from **C4** (`A`) to **E5** (`;`) at the default octave.

- **Slide:** click and hold on a key, then drag across the keyboard.
- **Transpose:** use **Octave − / +** to move the keyboard one octave down or up.
- **Record:** press **Record**, wait for the four count-in clicks, play, then press **Stop**. Press **Play** to hear it back (press **Stop** to end playback), or **Clear** to remove the take. Pressing **Cancel** during the count-in stops it before recording starts.
- **Songs:** pick *Ode to Joy* or *Twinkle Twinkle* from the **Play a song** menu.
- Recordings and settings are stored in your browser's `localStorage` only — nothing is uploaded.

## Run locally

Open `index.html` in your browser. To serve it on a local address instead:

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

## Project structure

```text
index.html   Page and piano layout
style.css    Styling, cabinet finishes and responsive layout
script.js    Key handling, sound, sustain, transpose, recording, playback and controls
favicon.svg  Site icon
tunes/       Piano note samples (.wav)
docs/        Preview images
```

## Author

**Biruk Setotaw**

- GitHub: [@Bsbiruk360](https://github.com/Bsbiruk360)
- Portfolio: [portfolio.biruk-setotaw.workers.dev](https://portfolio.biruk-setotaw.workers.dev/)

## License

[MIT](LICENSE) © Biruk Setotaw
