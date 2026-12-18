# DSA Quest

**DSA Quest** is a pixel-art browser RPG that helps BCA and B.Tech students learn Data Structures and Algorithms through exploration, visual lessons, quests and interactive challenges.

The game combines a React interface with a Phaser-powered village world. It is aimed at BCA and B.Tech students who want a visual, game-based introduction to core DSA topics. Players explore, interact with the Elder, learn concepts and practise them through quizzes and hands-on activities.

**[Play DSA Quest](https://dsa-quest-delta.vercel.app)**

---

## Documentation for contributors and AI assistants

- [AGENTS.md](AGENTS.md) - working rules, project architecture map, protected systems, and git safety rules for coding agents.
- [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) - detailed project handoff: implemented features, learning path, save system, NPC/dialogue architecture, and current limitations.
- [docs/asset-library/ninja-adventure/README.md](docs/asset-library/ninja-adventure/README.md) - searchable reference index for the Ninja Adventure asset pack (CC0), with the full file index and integration guidance.
- [ACCOUNT_SETUP.md](ACCOUNT_SETUP.md) - optional Supabase account configuration; not required for offline play.
- [docs/specs/2026-11-04-northern-snowfield-side-quest-design.md](docs/specs/2026-11-04-northern-snowfield-side-quest-design.md) - approved design contract for the Northern Scouting Trip side quest (implemented).
- [docs/plans/2026-11-04-northern-snowfield-side-quest.md](docs/plans/2026-11-04-northern-snowfield-side-quest.md) - its implementation plan (Tasks 1-4 completed 2026-11-05).

## What the game includes

- **Village exploration:** A pixel-art world with player movement, collision, NPC interaction and a quest gate.
- **Guided learning:** The Elder introduces array concepts with dialogue and visual examples.
- **Array quiz:** A three-question knowledge check with a three-heart attempt system.
- **Stack practice:** A hands-on Push/Pop challenge that demonstrates the Last In, First Out (LIFO) principle. DSA Vision can display stack indices.
- **Coding challenge:** A separate JavaScript sorting exercise where players write a sortArray(arr) function and run it against test cases.
- **Player progression:** Quests, XP, levels, a player profile, character skins and topic-progress display.
- **Save and continue:** Browser-based save data with a versioned campaign save format and legacy-save migration.
- **Optional player accounts:** Supabase email/password and Google/Discord sign-in, player profiles, and admin account tools. Offline guest play remains available; the campaign save stays in the browser.

## Campaign roadmap

The campaign progression model defines seven topics in sequence:

1. Arrays
2. Stack Operations
3. Queues
4. Linked Lists
5. Searching
6. Sorting
7. Trees

The campaign foundation includes prerequisite checks, topic progress, attempt and hint tracking, mastery grades, relic entitlements and first-completion reward claims.

**Implementation status:** The seven-topic progression foundation is in place, but all seven topics are not yet complete playable quest lines. The current main learning path focuses on the Elder's array lesson and quiz, followed by stack practice. The JavaScript sorting exercise is a separate existing challenge; it should not be mistaken for a completed Sorting campaign topic. The remaining campaign topics are planned for further development.

## Technology

| Area | Technology |
|---|---|
| User interface | React 19 |
| Game engine | Phaser 4 |
| Language | TypeScript |
| Build and development | Vite |
| Tests | Vitest |
| Linting | Oxlint |
| Optional account authentication | Supabase |

React manages the surrounding interface and overlays. Phaser owns the game world, scene, rendering, player movement and in-world interactions.

## Run locally

### Requirements

- Node.js 24.15 or later in the 24.x line, or 22.22.2 or later in the 22.x line
- npm

### Install and start

~~~bash
git clone https://github.com/pharswanmohit07-cell/DSA-QUEST.git
cd DSA-QUEST
npm ci
npm run dev
~~~

Vite prints the local development URL in the terminal.

## Controls

| Input | Action |
|---|---|
| WASD or arrow keys | Move |
| E | Interact with nearby NPCs and objects |
| Esc | Open or close the in-game pause/settings menu |
| On-screen touch controls | Move and interact on supported touch devices |

## Optional Supabase configuration

The game can be played offline without configuring Supabase. Supabase configuration is only needed for player accounts and administrator account tools.

Create a root-level `.env.local` file with these names. The values below are example placeholders only:

| Name | Example |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://example-project.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | `replace-with-publishable-or-anon-key` |

Do not place a Supabase service-role key or any other secret in a `VITE_` variable, because Vite exposes these values to the browser.

Use only the browser-safe publishable/anon key. **Never put a Supabase service-role key or other secret key in a VITE_ variable**, because Vite exposes these values to the browser.

Restart the development server after changing environment variables. Do not commit .env.local.

For Supabase and Vercel account setup, see [ACCOUNT_SETUP.md](ACCOUNT_SETUP.md).

### Account scope

The game remains single-player. Optional Supabase features provide email/password and Google/Discord sign-in, player profiles, and administrator account tools. Guest play remains available, and campaign progress is still browser-local; account sign-in does not synchronize saves across devices.

## Useful commands

~~~bash
npm run dev           # Start the local development server
npm run build         # Type-check and create the production build
npm run lint          # Run Oxlint
npm test              # Run the Vitest test suite
npm run check:village # Check village collision and walk-behind rules
npm run preview       # Preview the production build locally
~~~

## Security and maintenance checks

Run `npm audit --omit=dev` to check the dependencies shipped to players. Run `npm audit` as well to include Vite, TypeScript, Vitest and other development tools. Keep `.env.local` untracked and use only the Supabase publishable/anon key in `VITE_SUPABASE_ANON_KEY`; never expose a service-role key through a `VITE_` variable.

The repository has no multiplayer runtime. The audit scripts under `scripts/` are read-only map and NPC checks used during maintenance, so they are intentionally kept even though they are not application imports. The single-player campaign save remains browser-local and does not provide cross-device synchronization.

## Project structure

~~~text
src/
  screens/             # Home screen, profile and settings screens
  game/
    scenes/            # Phaser MainScene and in-world gameplay
    challenge/         # Array quiz and stack practice
    quests/            # Quest manager, campaign progression and coding challenges
    dialogue/          # NPC dialogue and dialogue UI
    npc/               # NPC definitions and interaction behaviour
    map/               # Map layers, tile rules and collision helpers
    account/           # Supabase auth, player profiles and admin tools
    stats/             # Player profile, XP, levels and statistics
    player/            # Player appearance, skins and movement settings
  audio/               # Music, sound effects and audio settings
  assets/              # Pixel-art characters, UI and village assets

scripts/               # Project validation utilities
~~~

## Tests and project checks

Before submitting changes, run:

~~~bash
npm test
npm run build
npm run lint
npm run check:village
~~~

The village checker is a development validation utility. It does not edit the map.

## Deployment

The project is configured for deployment on Vercel. The production site is:

**https://dsa-quest-delta.vercel.app**

Production deployment is managed through the repository's connected Vercel project.

---

DSA Quest is developed as a college Project-Based Learning (PBL) project. Its focus is to make DSA concepts easier to understand through visual interaction and game-based practice.


## Screenshots

![DSA Quest village overworld menu](docs/screenshots/village-overworld-menu.png)

![DSA Quest home screen](docs/screenshots/home-screen.png)

![DSA Quest home screen in WebP format](docs/screenshots/home-screen.webp)


## Project status

In progress. The village, introductory array lesson, quiz, stack practice, player progression foundation, and a separate JavaScript sorting exercise are present. The seven-topic campaign is not yet complete as seven fully playable quest lines; see the campaign roadmap above.

## License

An MIT License is proposed in the separate open [PR #62](https://github.com/pharswanmohit07-cell/DSA-QUEST/pull/62). It is not yet merged into the default branch.
