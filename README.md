# CyberShield — Substation Defense Game

Interactive prototype for the CyberShield project (Taller de Proyectos Interdisciplinarios, Universidad Nacional de Colombia): a browser game and risk simulation of OT cybersecurity in a reference electrical substation.

**Live demo:** https://jvaquiro.github.io/cybershield-game/

## Requirements

- Node.js 20 LTS or newer

## Scripts

| Script                  | Purpose                                                |
| ----------------------- | ------------------------------------------------------ |
| `npm run dev`           | Local development server                               |
| `npm test`              | Run Vitest once                                        |
| `npm run test:watch`    | Vitest in watch mode                                   |
| `npm run lint`          | ESLint                                                 |
| `npm run build`         | Production build for GitHub Pages → `dist/`            |
| `npm run build:offline` | Single self-contained file → `dist-offline/index.html` |
| `npm run preview`       | Preview the production build                           |

## Substation data

The team edits only `src/data/subestacion.json`. Current values are placeholders pending validation by the electrical engineering team.

## Game modes

- **Duelo 1 vs 1** (Stage 2): a live 60 s siege on one device. The attacker (right side, keys `I`/`O` attack, `K`/`L` feint) launches intrusions; the defender (left side, keys `1`–`4`) raises controls in time. Both can touch the screen at once. The final screens show the risk and CyberShield's recommendation. Game balance lives in `SIEGE_CONFIG` (`src/engine/siege.ts`).
- **Simulación** (Stage 1): pick controls and compare the risk before and after with CyberShield's recommendation.
- **Ranking**: cities saved per defender, stored in the browser's local storage of the device.

## Kiosk mode

Any screen other than the start screen returns to it after 30 s without input (with a 10 s warning). Add `?kiosk=off` to the URL to turn it off during development.

## Three-screen mode (fair)

The computer is the big screen and each player uses a tablet or phone as controller. It needs a local network but no internet.

1. Connect the computer and both devices to the same Wi-Fi (the computer's hotspot or an own router works best; many public networks block devices from seeing each other).
2. On the computer run `npm run fair` and keep that window open. The big screen opens in the browser; keep its tab visible, because the match pauses when it is hidden.
3. If Windows asks, allow Node.js on the network (private and public).
4. Each player scans their QR code and taps "Estoy listo".
5. On the tablets, turn off the automatic screen lock.

If a device drops, the match pauses until it returns. "Desconectar" on the big screen frees a place for another device.
