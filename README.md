# CHALKLINE XI — Tempo & Press

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/MakeFunWithSuuto/best-soccer-game-20261207-1600-202612080124/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/MakeFunWithSuuto/best-soccer-game-20261207-1600-202612080124/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

An original offline desktop-browser soccer game built for the [make.fun Best Soccer Game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

## Highlights

- **First-Touch Tempo Chain & Pressing Traps**: Pass inside the golden First-Touch ring to chain up to 5x one-touch moves that recover team stamina and empower rising volleys; summon coordinated teammate pressing traps with visible cover-shadow lanes on defense.
- **3D Ball Physics & Rising Shots**: Ground zip passes with turf friction, lofted through-balls, Magnus curl, and charged rising top-corner strikes with dynamic ground-shadow separation and live km/h telemetry.
- **Reactive Floodlight Stadium**: Tiered crowd across all four stands that leans on shots and erupts with raised club scarves, confetti bursts, camera flashbulbs, spring-mesh rippling goal nets, and procedural WebAudio stadium soundscape.
- **Complete Modes & Original Content**: 8 original clubs with bespoke geometric crests and high-contrast kits, 4 floodlit/weather stadiums, Quick Match (7v7 & 11v11), 3-round Floodlight Cup, 6 Tactical Drills, 2-Player Local Versus, and Instant Goal Replay.

## Controls

- **WASD / Arrows**: Move active player (`Shift` to sprint)
- **Mouse Aim + Left-Click Tap** (or `J`/`Z`): Crisp pass
- **Hold Left-Click** (or `Space`/`K`/`X`): Charge rising shot toward aim
- **Right-Click** (or `E`/`F`): Lofted through-ball on offense / Coordinated Pressing Trap on defense
- **1 / 2 / 3**: Switch tactical shape (High Press / Balanced Tempo / Low Block)
- **Q**: Switch defender &nbsp;|&nbsp; **R**: Instant Replay &nbsp;|&nbsp; **P**: Pause &nbsp;|&nbsp; **M**: Mute

## Run Locally

```bash
node serve.ts
# Open http://localhost:8080 in Chrome

mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
