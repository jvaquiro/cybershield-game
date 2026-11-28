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

- **Duelo 1 vs 1** (Stage 2): two players share one device. The defender secretly picks a control, then the attacker secretly picks a route; the attack is animated and the city lights go off by the deepest Purdue level reached. The final screens show the risk and CyberShield's recommendation.
- **Simulación** (Stage 1): pick controls and compare the risk before and after with CyberShield's recommendation.
- **Ranking**: cities saved per defender, stored in the browser's local storage of the device.

## Kiosk mode

Any screen other than the start screen returns to it after 30 s without input (with a 10 s warning). Add `?kiosk=off` to the URL to turn it off during development.
