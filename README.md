# GitScope — GitHub Profile Explorer

A responsive React + TypeScript dashboard that explores public GitHub profiles using the GitHub REST API, scores developers, compares them head to head and exports a shareable PNG card.

## Features

**Explore**
- Search any public GitHub username (press `/` anywhere to jump to search)
- Profile details, avatar, bio, location and join date
- Public repository, star, fork and follower statistics (animated count-up)
- Language distribution chart and repository cards with filter and sort
- Light and dark themes, remembered between visits
- Loading skeletons, empty and API error states

**New in 1.1**
1. **Developer Intelligence Score** – a transparent 0–100 rating with a tier (Emerging, Rising, Established, Expert, Elite), a radar chart, a six-dimension breakdown with evidence, strengths and room to grow.
2. **Developer Comparison** – two developers head to head: score rings, a verdict, an overlaid radar chart, a "tug-of-war" bar for every metric and a language-overlap view.
3. **Shareable Developer Profile with PNG export** – a 1200×630 social card (exported at 2400×1260) with download, copy-image, copy-link, copy-caption and native share on supported devices. Profiles also have deep links: `?user=torvalds` and `?user=torvalds&vs=gaearon`.
4. **Premium UI experience** – refined design tokens, frosted surfaces, larger and more legible type, animated score ring, skeleton loaders, keyboard shortcut, focus styles, reduced-motion support and mobile layouts for every new view.

## How the Intelligence Score works

The score uses public GitHub data only: six dimensions (0–100 each) combined with fixed weights.

| Dimension | Weight | What it measures |
| --- | --- | --- |
| Impact | 30% | Stars and forks (forks count double) on original, non-fork repositories, log-scaled |
| Activity | 15% | How recently, and across how many original repos, code was pushed (last 90 days) |
| Community | 15% | Followers, log-scaled |
| Craft | 15% | Share of active original repos with a description, license, topics and homepage |
| Experience | 15% | Account age plus volume of original repositories |
| Versatility | 10% | Number of languages used across original repositories |

Tiers: Elite 80+, Expert 65+, Established 45+, Rising 25+, Emerging below that.
The score is a fun, directional signal, **not** a measure of skill or a hiring verdict. Private work, contributions to other people's repositories and work done outside GitHub are invisible to it.
To tune it, edit the weights, caps and thresholds in `src/lib/analysis.ts`.

## Requirements

- Node.js 18 or newer
- VS Code (recommended)
- Internet connection

## Run locally

1. Extract the ZIP file.
2. Open the extracted `github-profile-explorer` folder in VS Code.
3. Open **Terminal → New Terminal**.
4. Run:

   ```bash
   npm install
   npm run dev
   ```

5. Open the local URL printed in the terminal (usually `http://localhost:5173`).

No new dependencies were added in 1.1: the PNG card is drawn with the browser's native Canvas API.

## Build for production

```bash
npm run build
npm run preview
```

The production build is created in the `dist` folder.

## Project structure

```
src/
  App.tsx                    app shell, navigation, overview, deep links
  premium.css                1.1 design layer (tokens, glass surfaces, new views)
  styles.css                 base styles and dark-mode rules
  types.ts                   shared types
  lib/analysis.ts            formatters, language stats, Intelligence Score engine
  lib/shareCard.ts           Canvas renderer for the PNG share card
  services/githubApi.ts      GitHub REST client with session cache
  components/ScoreCard.tsx   score panel (ring, radar, breakdown, insights)
  components/CompareView.tsx developer comparison
  components/ShareModal.tsx  share preview, PNG download, copy and share actions
  components/ui.tsx          animated number and score ring
```

## API notes

This project uses the public GitHub REST API and does not require an API key. GitHub allows 60 unauthenticated requests per hour per IP, and each profile costs 2 requests. Profiles are cached for the session, so re-opening a profile or re-running a comparison is free. If you hit the limit, wait before trying again.

The PNG card loads the avatar from GitHub with CORS enabled; if the avatar can't be loaded the card falls back to initials.

## Suggested GitHub repository description

A responsive GitHub profile explorer built with React, TypeScript and the GitHub REST API. Score developers, compare them head to head, visualize language activity and export a shareable PNG profile card.
