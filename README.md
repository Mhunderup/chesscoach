<div align="center">

<img src="assets/icon.png" width="96" alt="Chess Coach logo" />

# Chess Coach

**A personal chess coach that runs on your own server.** Play human-like opponents, get every game
reviewed, drill your own mistakes until they stick, and ask an AI coach *why*. It answers on the board.
Use it from a Windows desktop app or install it on your phone as a web app; both stay in sync.

![Rust server](https://img.shields.io/badge/Rust-server-000000?logo=rust&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-self--hosted-2496ED?logo=docker&logoColor=white)
![Tauri 2](https://img.shields.io/badge/Tauri-2%20desktop-24C8DB?logo=tauri&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-phone-5A0FC8?logo=pwa&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Stockfish 19](https://img.shields.io/badge/Stockfish-19-6aa84f)
![Maia](https://img.shields.io/badge/Maia-human--like%20AI-8e7cc3)

<img src="docs/screenshots/coach.png" alt="The coach explaining a blunder with arrows on the board" width="100%" />

<sub><i>Ask "why was that a blunder?" and the coach answers with a line you can step through on the board.</i></sub>

</div>

---

## What makes it different

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/coach-trainer.png" alt="The coach explaining an Italian Game line, with a scenario card and hoverable squares" />

### 🗣️ A coach that draws on the board
Ask anything about your game. The coach answers with **scenarios**: lines it sets up with its
own arrows and circles at every step, linked right in its reply. Click one and it plays out on the
main board. It only reports what Stockfish actually found, so it doesn't invent tactics. It can also
**quiz you** on a position, and it remembers what you struggle with.
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/why.png" alt="Why a move was a blunder, step by step" />

### 💥 Blunders explained, not just flagged
**"Why is it a blunder?"** tells you in plain English what your move allowed, with the refutation
as arrows you step through. Quiet mistakes get concrete reasons too: *"your pawn on e5 now blocks
your bishop on g7"*, not *"White's position improves"*.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/drill.png" alt="A drill captured from one of your games" />

### 🔁 Your mistakes come back as drills
Every real mistake you make is **captured automatically** as a drill, with its lesson worked out
on the spot: what you played, what was best, and the theme behind it (fork, trapped piece,
unguarded square, ...). Drills return on a spaced-repetition schedule until you get them right.
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/opening-blunder.png" alt="The opening trainer: the opponent blundered with Ba3 and Nxa3 punished it" />

### 📖 An opening trainer that knows the ideas
Learn your openings against a book opponent that plays real-world move frequencies. Harmless
transpositions count, engine-equal moves get `≈` instead of a red X, and **"why not?"** has the coach
explain the theory. Now and then the opponent **blunders on purpose** to check you're looking at
the board. Every line ends with **the plan**, drawn on the board.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/weaknesses.png" alt="Weakness report across your real games" />

### 🎯 It finds your leaks
Import your **chess.com and Lichess** games and the Profile ranks what's actually costing you
points: hanging pieces, moving too fast, missed free material. Each leak links straight to drills
of those exact positions.
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/games.png" alt="Rated games with bullet, blitz and rapid ratings" />

### 🧠 Opponents that play like people
Rated games pair you with **Maia**, a neural network trained on human games, near your rating, so
it makes human mistakes. Separate bullet, blitz and rapid ratings, all on the **chess.com scale**.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/screenshots/voice-quiz.png" alt="The coach's quiz, answered by saying knight f one" />

### 🎙️ It quizzes you, and you can just say the answer
The coach puts a position on the board and waits for your move, then grades it against the engine.
A miss becomes a drill. Here the answer was spoken: *"knight f one"*, recognized **offline** on your
own machine.
</td>
<td width="50%" valign="top">
<img src="docs/screenshots/hover-move.png" alt="Hovering a move in the trainer's text shows it on the board" />

### 👆 Hover any move to see it
Every square and move in any text (the coach's, a trainer's, a lesson's) is live. Hover it and the
board shows it, even from an earlier position: here *Ba3* from the message below the board.
</td>
</tr>
</table>

**And everywhere:**

- ✏️ **Draw on every board.** Right-click drag on desktop, the pencil in the top bar on a phone.
- ⌨️ **Type your moves** (`e4`, `Nf3`, `O-O`, then Enter) or say them.
- 🔍 **An analysis board on top of anything**, with what-if branches for both sides.
- 📱 **Desktop and phone, in sync.** Both are clients of your own server. Start a game or a puzzle
  set on one and carry on on the other, live.
- 📴 **Works offline.** Engine games (rated too), puzzles, drills and the trainers keep going without
  the server; results sync when it's back.

---

## Contents

- [Features](#features)
  - [An AI coach that teaches on the board](#an-ai-coach-that-teaches-on-the-board)
  - [Play opponents that play like people](#play-opponents-that-play-like-people)
  - [Every game reviewed](#every-game-reviewed)
  - [Find your weaknesses](#find-your-weaknesses)
  - [Drills built from your own mistakes](#drills-built-from-your-own-mistakes)
  - [Puzzles](#puzzles)
  - [Opening and endgame training](#opening-and-endgame-training)
  - [Analysis board, anywhere](#analysis-board-anywhere)
  - [Play from your phone](#play-from-your-phone)
- [How it runs](#how-it-runs)
- [Running your own](#running-your-own)
  - [1. The server](#1-the-server)
  - [2. The phone (web app)](#2-the-phone-web-app)
  - [3. The desktop app (Windows)](#3-the-desktop-app-windows)
- [Development](#development)
- [Credits](#credits)

---

## Features

### An AI coach that teaches on the board

The chat column holds a coach powered by Claude. It doesn't send you move lists: it builds
scenarios with arrows and circles and links them in its answer, and one click opens the scenario on
the main board. It's grounded in what the engine actually computed, so it can't make up tactics.
Every square and move it mentions highlights on the board when you hover over it.

It can also put a position on a side board and **ask for your move**. It's graded against the
engine, and a miss becomes a drill. It keeps notes on what you keep getting wrong, so later
advice builds on earlier games.

### Play opponents that play like people

<img src="docs/screenshots/menu.png" alt="Home menu" width="100%" />

- **Play rated:** pick a clock and get paired with a [Maia](https://www.maiachess.com/) opponent
  near your rating. Maia is trained on human games, so it makes human mistakes rather than playing
  like an engine.
- **Separate bullet, blitz and rapid ratings**, all on the **chess.com scale**, so the numbers
  mean what you're used to.
- **Practice games** against Maia or Stockfish at any strength, with takebacks. After a clear
  mistake, a quick local check offers you a takeback, the better move, or the coach.
- **Type moves** on the keyboard (`e4`, `Nf3`, `O-O`) or **say them** with the top bar's mic. Speech
  recognition runs offline on your device ([Vosk](https://alphacephei.com/vosk/)), and in rated games
  it asks you to confirm each move first.
- Draw arrows on **any** board with a right-click drag.

### Every game reviewed

<table>
<tr>
<td width="50%"><img src="docs/screenshots/review.png" alt="Game review with move classifications" /></td>
<td width="50%"><img src="docs/screenshots/report.png" alt="Game report with accuracy and move quality" /></td>
</tr>
</table>

Each game ends with a full report: accuracy, an eval graph, and every move classified from
*brilliant* to *blunder*. Jump between key moments, try your own what-if moves from any position,
or hand the game to the coach for a guided review.

**"Why is it a blunder?"** gives a plain-English explanation of what the move allowed, with the
refutation as arrows you can step through and the better moves next to it.

### Find your weaknesses

The Profile looks across your **real games** (rated games here plus games **imported from chess.com
and Lichess**) and ranks your biggest leaks: hanging pieces, moving too fast, missed free
material, walking into mate, weak phases of the game. Each leak links straight to drills of those
exact positions, or to puzzles on that theme. Rating history tracks everything over time.

### Your repertoire, checked against your games

School › **My repertoire**: paste the lines you play for each opening (PGN with variations, e.g. a
Lichess study export) and every real game, rapid by default, is sorted into the opening it followed,
or into **Unprepared** when it left your repertoire where you had nothing ready. For each opening you
get your score and performance rating, how many of your prepared moves you actually played, how deep
you stay in prep, the eval when your prep ran out, the spots where you left your own lines (prepared
move vs. what you played), and the opponents' replies you have nothing prepared for. Unprepared
games are grouped by opening so you can see what to prepare next.

### Drills built from your own mistakes

Positions you got wrong come back on a **spaced-repetition** schedule until they stick. Every drill
is a lesson worked out when the mistake was made: the move you played against the best one,
searched deeply, with the concrete theme behind it ("unguarded square", "fork", "trapped piece", ...).
Missed puzzles and the opening fixes you pick in Opening leaks feed in too.

### Puzzles

<img src="docs/screenshots/puzzles-menu.png" alt="Puzzle menu with rating, weakest themes and theme mastery" width="100%" />

Millions of rated puzzles from the [Lichess puzzle database](https://database.lichess.org/#puzzles)
(downloaded once, on first use). There's a puzzle rating, **Puzzle Rush**, training on your weakest themes, and
**theme mastery** with stars and tiers that you earn per tactic.

### Opening and endgame training

<img src="docs/screenshots/opening-plan.png" alt="Opening trainer showing the plan at the end of a London System line" width="100%" />

- **Opening courses** (the King's Indian and the London so far): instead of lines, a map of the
  opponent's setups and the decision each one asks of you, taught and then asked from memory on a
  spaced-repetition schedule. Moves people really play that lose are played out against you.
- **Legacy opening trainer:** pick a side and an opening (London, Italian, Queen's Gambit, and defences as
  Black), then its main lines or the common mistakes to punish, and play it against the book. The opponent picks replies weighted by how often they're played.
  Transpositions that cost nothing are accepted, and engine-equal alternatives are marked `≈`
  instead of wrong. Ask **"why not?"** after leaving the line and the coach explains the theory.
  Sometimes the opponent leaves the book with a real blunder, and you have to punish it. At the end
  of every line you get **the plan**: what you're playing for, drawn on the board.
- **Endgame trainer:** convert the standard endings against Stockfish.
- **Guess the move:** play through master games and predict each move.

### Analysis board, anywhere

<img src="docs/screenshots/analysis.png" alt="Analysis board with Stockfish's top three lines" width="100%" />

The magnifier opens an analysis board on top of whatever you're looking at, at the same position,
with an eval bar, Stockfish's top three lines and what-if branches. It's off during rated games,
and on puzzles or drills until you've answered.

### Play from your phone

<table>
<tr>
<td width="34%"><img src="docs/screenshots/phone.png" alt="Chess Coach on a phone" /></td>
<td>

The phone runs the same app as the desktop, served by your server and installed to the home screen
as a web app (PWA). Pair it once with a code, then play, solve puzzles and drill from the couch.
Engines run on the phone itself, and **games, puzzles and drills keep working offline**: everything
syncs when the server is back. Whatever is in progress on one device can be continued on the other.

With [Tailscale](https://tailscale.com/) it works from anywhere, privately, over HTTPS. See
[docs/phone.md](docs/phone.md).

</td>
</tr>
</table>

---

## How it runs

Chess Coach is a server with two clients. The server keeps everything that matters; the clients
are the same React app, loaded from the server.

```
            ┌──────────────── your server (Docker) ─────────────────┐
            │ chesscoach-server (Rust)                               │
            │  · SQLite: games, ratings, drills, puzzles, settings   │
            │  · the AI coach (Claude Code, signed in once)          │
            │  · HTTP API + live events, and serves the web app      │
            └──────────▲──────────────────────────────▲──────────────┘
                       │ HTTPS (e.g. Tailscale)       │
        Phone: web app installed from          Desktop: small Tauri window
        the server (PWA), offline pack         (Windows) opened at the server
```

- **The server owns the data.** Every device reads and writes the same database, so ratings,
  drills and progress look the same everywhere, and whatever is in progress is mirrored live.
- **The engines run on the device.** Stockfish and Maia run in the client (WebAssembly / ONNX), so
  moves feel instant and the server's CPU stays free.
- **Clients keep working offline.** The page is cached by a service worker; puzzles and drills come
  from a pack kept on the device, and results wait in an outbox until the server is back.
- **Clients update themselves.** A new version on the server shows **Update** in the top bar; a new
  desktop program shows **Restart to update**.

---

## Running your own

You need a machine to be the server (any Linux box with Docker; a spare laptop works) and a
[Claude](https://claude.com/) subscription for the coach. [Tailscale](https://tailscale.com/) is
the easy way to reach the server privately over HTTPS from anywhere, which phones need to install the
app and use the microphone.

### 1. The server

```bash
git clone https://github.com/aleto44/chesscoach.git
```

```bash
cd chesscoach
```

```bash
docker build -f deploy/Dockerfile -t chesscoach .
```

```bash
mkdir -p data claude
```

```bash
docker run -d --name chesscoach --restart unless-stopped -p 8765:8765 -v "$PWD/data:/data" -v "$PWD/claude:/claude" chesscoach
```

The image holds the server, the web app and the `claude` CLI. `data/` keeps the database, `claude/`
the coach's sign-in, so rebuilding the image loses neither. The container runs as uid 1000, so
both folders must be writable by that user (make them as your first user, not as root). The first build downloads Stockfish and
the Maia model; the Lichess puzzle database downloads the first time you open Puzzles.

Then:

- **Sign the coach in**, from Settings in the app or with `docker exec -it chesscoach claude auth login`.
- **Get the pairing code** a new device asks for:
  `docker exec chesscoach chesscoach-server pairing-code --data /data`.
- **Give it an HTTPS address**, for example with `tailscale serve --bg --https=443 http://127.0.0.1:8765`
  on the server.
- **Back it up** with `docker exec chesscoach chesscoach-server backup /data/backup.db --data /data`,
  a consistent copy taken while it runs.

`deploy/` also has the setup this repo actually runs on: a compose file, and a systemd timer that
deploys every push to `main` within a minute, rolling back if the new build isn't healthy
([docs/deployment.md](docs/deployment.md)).

### 2. The phone (web app)

Open the server's HTTPS address in Chrome on the phone, enter the pairing code, then **Add to Home
screen** / **Install** from the browser menu. More in [docs/phone.md](docs/phone.md).

### 3. The desktop app (Windows)

The desktop app is a small [Tauri](https://tauri.app/) window that opens the page the server serves,
with the server's token so it never needs pairing. It builds itself from the version the server
runs, so installing it takes the build tools: [Rust](https://rustup.rs/), git, and Tauri's
[Windows prerequisites](https://tauri.app/start/prerequisites/) (WebView2 is already on Windows 10/11).

1. Create `%USERPROFILE%\.chesscoach\server.json` with the server's address and token (the
   `secret` in the server's `data/remote.json`):

   ```json
   { "url": "https://your-server.your-tailnet.ts.net", "token": "…" }
   ```

2. Copy `src-tauri/launch.ps1` and `src-tauri/start.vbs` into `%USERPROFILE%\.chesscoach\app\`.
3. Run `start.vbs` (and make a desktop shortcut to it). The first start builds the program, which
   takes a few minutes; later starts open at once, and rebuild only when the server has a newer
   desktop program.

---

## Development

Requirements: [Node.js](https://nodejs.org/) 20+, [Rust](https://rustup.rs/) (stable), and
[Claude Code](https://claude.com/claude-code) signed in, for the coach.

```bash
npm install
```

```bash
cargo run -p chesscoach-server -- --data data
```

```bash
npm run dev
```

`npm install` patches the board library, copies Stockfish into place and downloads the Maia model
(~46 MB). The server runs on port 8765 with its database in `./data`; `npm run dev` serves the
frontend at http://localhost:1420 and passes `/api` to it (`CHESSCOACH_SERVER` points it at another
server). `cargo run -p chesscoach` opens the desktop window against the server in `server.json`.

| | |
| --- | --- |
| `src/` | React + TypeScript frontend, shared by every client (boards, trainers, review, chat) |
| `server/` | Rust server: SQLite storage, the coach, puzzle DB, imports, the HTTP API, live sync |
| `src-tauri/` | The desktop app: a Tauri window opened at the server, and its launcher/updater |
| `deploy/` | The server's Docker image and the automatic deploy of `main` |
| `src/engine/` | Stockfish and Maia, running on the device (WASM / ONNX) |
| `src/offline.ts` | The offline pack and outbox |
| `src/rating.ts` | Rating scale conversions (everything shown is on the chess.com scale) |

```bash
npx tsc --noEmit
```

That type-checks; the `scripts/check-*.mjs` scripts check the opening book, courses, endgames, voice
parsing and live sync. How the pieces fit together is in
[docs/server-migration.md](docs/server-migration.md), and contributor and AI-assistant conventions
are in [.github/copilot-instructions.md](.github/copilot-instructions.md).

---

## Credits

- [Stockfish](https://stockfishchess.org/) (GPL-3.0): engine analysis
- [Maia](https://github.com/CSSLab/maia3) (AGPL-3.0), by the CSSLab at the University of Toronto: human-like opponents
- [Lichess open database](https://database.lichess.org/) (CC0): puzzles
- [Vosk](https://alphacephei.com/vosk/) (Apache-2.0): offline speech recognition for voice moves
- [Chessground](https://github.com/lichess-org/chessground) and [chess.js](https://github.com/jhlywa/chess.js): the board and the rules
- [Claude](https://claude.com/): the coach
