# Piano

A playable piano in the browser — click the keys or use your keyboard. Built with plain HTML, CSS and JavaScript.

**[Play it live](https://bsbiruk360.github.io/piano/)**

## Features

- Classic wooden piano cabinet with ivory and ebony keys, a brass emblem and a burgundy felt strip.
- **Three cabinet finishes:** Walnut, Black lacquer and Ivory — switch anytime from the Finish swatches.
- 17 keys — 10 white and 7 black — covering **C4 to E5**, played with real piano note samples.
- Play by clicking or tapping a key, or with your keyboard. Notes can ring out together, so you can play chords.
- **Glissando:** press and drag across the keys (mouse or touch) to slide smoothly from note to note.
- **Sustain toggle:** let notes ring after release, or damp them when the key is released.
- **Labels:** show keyboard letters, real note names (`C4`, `D4`, …), or hide labels.
- **Octave shift (− / +):** transpose the whole keyboard down or up one octave — C3–E4, C4–E5 or C5–E6. Note labels update to match.
- **Record and playback:** press Record for a 4-beat count-in, play, then press Stop. Play it back with the keys lighting up, or Clear it when you're done.
- **Play a song:** choose *Ode to Joy* or *Twinkle Twinkle* and watch the keys move. Press Stop to end early.
- **Remembers your setup:** volume, label mode, sustain, octave shift, finish and your last take are saved in your browser.
- Volume slider.
- Responsive layout: the piano scales to fit any screen size.
- No frameworks, no build step, no dependencies.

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
```

## Author

**Biruk Setotaw**

- GitHub: [@Bsbiruk360](https://github.com/Bsbiruk360)
- Portfolio: [portfolio.biruk-setotaw.workers.dev](https://portfolio.biruk-setotaw.workers.dev/)
