# Chess Buddies

A playful chess game for kids that runs in the browser on an iPad. Every piece has a face, and pieces look worried when they are in danger.

![Playing against Hoppy the bunny](docs/game.png)

## What it does

- **Four animal buddies to play against**, from easy to hard: Pip the chick, Hoppy the bunny, Rusty the fox and Luna the owl.
- **Two players on one iPad**, taking turns.
- **Tap or drag** to move. Dots show where a piece can go, and a speech bubble explains how it moves.
- **Worried faces** on pieces that could be caught, so kids learn to protect them.
- **Hint** and **Take back** buttons, with no limits and no penalty.
- **Three boards**: Garden, Ocean and Candy.
- **English and Vietnamese**. The game starts in the language of the device and can be changed in Settings.
- **Full chess rules**: castling, en passant, promotion, check, checkmate, stalemate and the other draws.
- **Works offline** after the first visit, and saves an unfinished game.
- **No ads, no accounts, no tracking.** Games and settings stay on the device.

![Home screen](docs/home.png)

## Put it on an iPad

1. Open the game's address in Safari. To play from your own computer, see [Play over home Wi-Fi](#play-over-home-wi-fi).
2. Tap the **Share** button, then **Add to Home Screen**.
3. Open it from the new icon. It runs full screen, like an app.

It needs iPadOS 15.4 or later.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or later. There is nothing to install and nothing to build.

```bash
npm start
```

Then open <http://localhost:4173>. To use another port, set `PORT`.

### Play over home Wi-Fi

1. Connect the iPad and the computer to the same Wi-Fi.
2. Run `npm start` on the computer and leave it running.
3. Find the computer's address. On a Mac, run `ipconfig getifaddr en0`.
4. On the iPad, open `http://<that address>:4173` in Safari.

The computer must stay on while playing. Playing offline needs a secure (`https`) address, so it does not work this way.

### Tests

Run the tests with:

```bash
npm test
```

## How the code is organised

| File | What it holds |
| --- | --- |
| `index.html` | The page: home screen, game screen and dialogs |
| `css/style.css` | Layout, board colours and animations |
| `js/main.js` | Touch, keyboard, screens and saved games |
| `js/engine.js` | Chess rules |
| `js/ai.js` | How the animal buddies choose moves |
| `js/ai-worker.js` | Runs the buddies in the background so the game stays smooth |
| `js/computer.js` | Asks the background worker for a buddy's move, and works it out on the page if the worker fails |
| `js/art.js` | Drawings of the pieces, animals, scenery and icons |
| `js/i18n.js` | All the words, in English and Vietnamese |
| `js/sound.js` | Sound effects, made in code |
| `sw.js` | Offline support. Uses the saved copy when there is no network or the site answers with an error page |
| `test/` | Tests for the rules, the buddies, offline support, the offline file list and the translations |

### Common changes

- **Make a buddy easier or harder**: edit `LEVELS` in `js/ai.js`. `silly` is the chance of a random move, `noise` is how badly the buddy misjudges moves, and `depth` is how far it looks ahead.
- **Change what the buddies say**: edit `js/i18n.js`. Keep both languages in step; a test checks this.
- **Add a board**: add its colours to `css/style.css`, its scenery to `SCENES` in `js/art.js`, its name to `js/i18n.js`, and its key to `OPTIONS.theme` in `js/main.js`.
- **Add a file**: list it in `FILES` in `sw.js` so it works offline; a test checks this too.

## Publishing

Every push to `main` runs the tests. While the repository is private, that is all that happens.

If the repository is made public, a push to `main` also publishes the game to GitHub Pages once the tests pass. Set **Settings → Pages → Source** to **GitHub Actions** first. The steps are in `.github/workflows/deploy.yml`.
