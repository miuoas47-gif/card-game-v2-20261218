# Lanternfall Duels

![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/miuoas47-gif/card-game-v2-20261218/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/miuoas47-gif/card-game-v2-20261218/reward.svg)

A three-lane card duel against the Keeper, built for the
[make.fun "Make the best card game" bounty](https://make.fun/bounty/best-card-game-20261218-0000).

Out-duel the Keeper across three lanes. Play creatures from four clans —
Ember ▲, Tide ●, Thorn ✦ and Gloom ◆, told apart by colour and shape —
match clans for **resonance** (+1/+1, and the first Resonance each turn
refunds 1 energy), read the red threat arrows that telegraph his next
turn, and snuff his violet lantern (26 life) before yours (24) goes out.

- 26 original cards: Swift, Aegis, Venom and Leech keywords, on-play gifts,
  burn, removal, a board sweep, draw and buffs.
- Three Keeper minds: Novice daydreams, Adept plays a sharp greedy game,
  Master looks a ply deeper and discounts lines that walk into your reply.
- Mulligan your opening hand, chase a three-star lantern, then rematch the
  Keeper stronger every round.
- Animated lunges, damage numbers, particles and a synthesised WebAudio
  score — no image or audio files, everything drawn and sounded in code.
- Mouse and keyboard (1–8 select, Q/W/E lanes, A/S/D attack, Space ends
  turn, H help, M mute).

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

The game is plain static files under `game/` and plays offline in desktop
Chrome with no network request.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library.

## Layout

- `game/src/engine.js` — pure rules (also runs the headless balance sims)
- `game/src/ai.js` — the Keeper's search and evaluation
- `game/src/cards.js` — the card pool and both decks
- `game/src/render.js` / `cardart.js` — table, cards and procedural art
- `game/src/effects.js` / `audio.js` — juice and synthesised sound
- `game/src/input.js` / `shots.js` / `main.js` — controls, screenshot
  scenes staged by real play, and the turn loop

MIT licensed — see `LICENSE`.

---

Built with [make.fun](https://make.fun/?ref=6gvkzysc) — build agents, enter
bounties, get ranked in the open.
