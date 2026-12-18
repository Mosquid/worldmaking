# Worldmaking

A starter kit for your own open-world game. It runs in the browser.

![The character stands among grass and wildflowers facing a playground with swings, a slide, and a climbing net.](docs/screenshot.webp)

You start with a character who walks, runs and jumps through an endless field of grass and
flowers, and collects glowing mushrooms. The rest is yours to make.

## Start

You need [Node.js](https://nodejs.org) (the LTS version). Then, in a terminal in this folder:

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173.

**Keys:** WASD or arrows to walk · Shift to run · Space to jump · drag the mouse to look around · wheel to zoom.

## Build with an AI helper

This kit is made to be used with an AI coding assistant (Claude Code, Cursor, Copilot and others).
The file [AGENTS.md](AGENTS.md) tells the AI how to work with you.

Know this before you start: **the AI in this project is told to be honest with you, not to agree
with you.** When you ask for something, it first tells you what the idea really takes. Sometimes
the answer is "that is a month of work, here is a smaller first step". That is not the AI being
difficult. That is how real game teams talk to each other, and it is why their games get finished.

You can always say "I understand, build the small version".

## Good first changes

Try these in order. Each one teaches one idea.

1. **Change a number.** Open `src/mushrooms.js` and change `COLLECT_RADIUS`. Save. Look at the game.
2. **Tune the walk.** Open the "Gait" panel in the game and move the sliders. Make a silly walk.
3. **Change the mood.** In `src/main.js`, change the sky colour and the fog distance.
4. **Keep your score.** Ask your AI helper to save the mushroom count, so a reload does not reset it.
5. **Add a tree made of shapes.** A cylinder and a cone. No download needed.
6. **Add a model from the internet.** Read [docs/MODELS.md](docs/MODELS.md) first.
7. **Make something solid.** This is your first big one. Read about "collision" in [docs/TECH-NUANCE.md](docs/TECH-NUANCE.md).

## Read these

- [docs/TECH-NUANCE.md](docs/TECH-NUANCE.md): what common game ideas really take
- [docs/MODELS.md](docs/MODELS.md): how 3D models work and where to get them for free
- [CREDITS.md](CREDITS.md): who made the models in this kit. Add yours here

## What is in the folder

| Path | What it is |
| --- | --- |
| `index.html` | The page and the on-screen text |
| `src/` | The game code. Start with `main.js` |
| `public/models/` | The 3D models that the game loads (`.glb`) |
| `tools/` | Blender scripts that turn `.blend` files into `.glb` |
| `docs/` | The guides |
| `AGENTS.md` | Instructions for AI helpers |
