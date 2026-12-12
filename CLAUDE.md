# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a modern, minimalist portfolio built with Astro and Tailwind CSS v4. All text lives in plain YAML and Markdown files in `content/`, which are loaded and validated at build time; the code in `src/` only handles presentation.

## Tech Stack

- **Astro**: Static site generator
- **Tailwind CSS v4**: Utility-first CSS framework using the new @tailwindcss/vite plugin
- **TypeScript**: Types for the content come from the schemas in `src/content.config.ts`
- **js-yaml**: Parses the YAML content files
- **Tabler Icons**: Icon library

## Development Commands

Development runs in Docker (Node is not installed on the host):

```bash
docker compose up dev      # dev server with live reload -> http://localhost:4321
docker compose up prod     # production build served by nginx -> http://localhost:8088
docker compose down        # stop
```

Both services rebuild their image on every start (`pull_policy: build`). `dev` mounts `content/`, `src/` and `public/` from the repo, so edits show up immediately; changes to `package.json`, `package-lock.json` or `astro.config.mjs` need a restart (or run `dev` with `--watch`, which rebuilds automatically).

Inside the container (or with a local Node 22): `npm run dev`, `npm run build`, `npm run preview`.
Deployment: GitHub Actions (`.github/workflows/deploy.yml`) builds and publishes to GitHub Pages on push to `main`.

## Architecture

A multi-page site whose content lives in `content/` (see `content/README.md`, the guide for editing it):

- **Content** (`content/`): `site.yaml` (name, title, accent colors, social links, navigation); `pages/<page>.md` (front matter with headline, title, description; the Markdown body is the page's intro or, on About, the biography); YAML lists `skills.yaml`, `experience.yaml`, `education.yaml`, `projects.yaml`, `publications.yaml` (shown in file order)
- **Content loading** (`src/content.config.ts`): Astro content collections, one per file, with zod schemas. YAML files use a custom loader (`yamlFile`) instead of Astro's `file()`, which only logs YAML errors and continues with an empty collection: here any error stops `astro build`, while in dev it is logged and the last good data stays. List entries get the ids `001`, `002`, … to keep the file order. All objects are `.strict()`, so misspelled fields fail the build
- **Content access** (`src/lib/content.ts`): `getSite()`, `getPage(id)` (front matter plus `Content`, the rendered Markdown, and `hasText`), `getPages()`, `getList(name)` (YAML list in file order) and the content types (`Site`, `Page`, `TimelineEntry`, `Bullet`, `Photo`, `Project`, `Publication`, ...). Components and pages read content only through these
- **Pages** (`src/pages/`): `index.astro` (hero over the background video, with key facts from `facts` in `content/pages/home.md` between intro and buttons: from `md` on the photo sits at the left edge and the text in the right column with a wide gap between them, so the car in the center of the video stays visible), `about.astro` (biography, skills, then experience and education as full-width columns split by a single vertical line; from the `lg` breakpoint the pair fills the screen and each column scrolls on its own, below it they stack), `projects.astro` (project cards, with an empty state), `publications.astro` (publications grouped by year, own name highlighted, links to DOI/arXiv/code), `404.astro`, `[slug].astro` (any other `content/pages/<name>.md` becomes a text page at `/<name>/`)
- **Layout** (`src/layouts/BaseLayout.astro`): `<head>`, theme init script, Astro `<ClientRouter />` page transitions, Header and Footer
- **Components** (`src/components/`): Header, Footer, ThemeToggle, SocialLinks, Icon, AnimatedText, PageIntro (centered headline plus Markdown intro), Timeline, TimelinePanel, BulletList (timeline bullets), BackgroundVideo (muted looping video behind the home hero, from `background` in `content/pages/home.md`), Competitions (competition links and successes of a timeline entry), Gallery (photo mosaic of a timeline entry; enlarged versions via `getImage`), Lightbox (one `<dialog>` per page, in BaseLayout), YouTubeLink, Skills, ProjectCard, PublicationItem, RaceTrack
- **Client script** (`src/scripts/site.ts`): theme toggle, mobile menu, photo lightbox (opens from `[data-lightbox-item]`, pages through its `[data-lightbox-group]` with arrow keys, buttons and swipes; Escape or a click on the backdrop closes it), scroll reveal, timeline progress (follows the page or, inside `[data-scroll-panel]`, the panel's own scroll), preview video play/pause
- **Styles** (`src/styles/global.css`): Tailwind import, theme colors, component classes (including `.rich-text` for rendered Markdown) and animations
- **Shared classes** (`src/lib/styles.ts`): `captionClass`, the mono caption of timeline blocks (BulletList, Competitions)
- **Icons** (`src/lib/icons.ts`): Tabler icon SVG paths; `Icon.astro` renders them and the skills schema accepts their names
- **Images** (`src/assets/`): optimized at build time with `astro:assets` (`<Image />`); `public/logo.png` is the favicon
- **Page media** (`public/media/`): the home background video (10 s excerpt, 960 px, 24 fps, no audio, ~1.6 MB) and its poster. Shown at 30% opacity in light mode (the muted intro text then sits below WCAG AA contrast) and 45% in dark mode, faded at the top and bottom edges (`.background-video` mask). Plays via `data-autoplay`; `data-background` keeps the poster without controls under reduced motion
- **Timeline photos** (`content/images/<organization>/`): referenced from `photos` in the timeline YAML relative to `content/` and loaded with the schema's `image()` helper, so Astro checks they exist and generates WebP versions. Originals are pre-shrunk to 2560 px, converted to sRGB and stripped of metadata. The dev container runs `astro sync` before `astro dev`: without `.astro/content-assets.mjs` at startup, Astro's dev server never picks up newly added photos (the page stops rendering at the photo)
- **Project media** (`public/projects/<name>/`): logos, preview videos (MP4 converted from the repos' GIFs with ffmpeg) and poster images, referenced by path from `content/projects.yaml`
- **Logos** (`public/logos/`): `skills/` (Devicon, MIT; Ubuntu and NVIDIA (for CUDA) from Simple Icons, CC0; `ros-dark.svg` is a light recolor for dark mode) and `orgs/` (organization logos for the timeline markers, from Wikimedia/the organizations' sites; raster logos resized to 160 px WebP)
- **GitHub stats** (`src/lib/github.ts`): fetches star counts at build time; failures just omit the badge. Uses `GITHUB_TOKEN` if set (the deploy workflow passes it)

### Key Architectural Decisions

1. **Content separate from code**: All text (including page headlines and section headings) is in `content/`; components never hard-code content. Markdown is rendered with `smartypants` off (`astro.config.mjs`) so quotes stay as typed, consistent with the YAML text
2. **Conditional Rendering**: Sections hide when their data is empty; the projects page shows an empty state
3. **Theme System**: Light/dark mode via a `dark` class on `<html>` (system preference by default, choice stored in `localStorage`). Semantic colors `bg`, `fg`, `surface`, `muted`, `accent` (use as `bg-bg`, `text-fg`, `text-accent`, ...) are CSS variables that switch with the theme
4. **Accent Color**: `accentColor` (light) and `accentColorDark` (dark) in `content/site.yaml` feed the `accent` color
5. **Page Transitions**: Astro `ClientRouter`. Scripts run once, so client code uses event delegation or the `astro:page-load` event

## Important Implementation Details

- Tailwind CSS v4 via the Vite plugin; dark variant is `@custom-variant dark` (class-based)
- No linting or testing framework is configured
- All components are `.astro` (no React/Vue)
- Fonts (Google Fonts): Bricolage Grotesque for headings (`h1`–`h4` in the base layer, `--font-display` / `font-display`), Montserrat for text, IBM Plex Mono for small labels and dates
- Animations respect `prefers-reduced-motion`; elements with `data-reveal` fade in on scroll (only hidden when JS runs)
- Don't put `data-reveal` on an element that also animates on hover (both use `transform`); wrap it instead

## Working with Components

1. Components get content from `src/lib/content.ts` (they can `await` it in the frontmatter) or as props typed with its exported types
2. Use Tailwind utility classes with the semantic theme colors instead of fixed colors
3. Use Tabler Icons, added as SVG paths in `src/lib/icons.ts`
4. To add a new kind of content: add `content/<name>.yaml`, a collection with its schema in `src/content.config.ts` (`yamlList(...)`), then `getList("<name>")` in a page; document the fields in `content/README.md`

## Content Structure

The fields of every file are documented in `content/README.md` and defined in `src/content.config.ts`. Notes:
- skills: groups of {title, skills: [{name, logo?, logoDark?, icon?}]} (one column per group; `icon` is an icon name from `src/lib/icons.ts` for skills without a logo)
- projects: {name, description, logo?, media?: [{src, poster?, caption?, background?}], github?, docs?, paper?: {label, url}, link?, license?, tags}. Projects are shown as open rows split by lines, media and text alternating sides; `.mp4` media play muted while visible
- publications: {title, authors (full names), venue, venueShort? (top right corner), year, type: journal|conference|preprint, featured? (gold badge), note?, doi?, arxiv?, code?}. Copied from Google Scholar (no API; it blocks automated requests) and completed with DOIs/full author lists from Crossref and arXiv, so new papers are added by hand. arXiv ids must be quoted (unquoted, YAML reads them as numbers)
- experience and education share one schema: {title, organization, link?, logo?, logoFill?, date, youtubeId? ("Watch on YouTube" link), bullets, competitions?: [{name, link}], successes?: [string] (rendered by Competitions.astro, captions from `sections` in about.md), photos?: [{src, alt, caption?, credit?}]}. Photo credits are listed below the mosaic and the enlarged photo
- `bullets` entries are strings, or `{text, items}` for a bullet with a nested list of sub-points. BulletList renders "Label: text" strings (label up to 40 chars) as a mono uppercase accent caption above the text, `{text, items}` as the same caption above a list, and groups consecutive plain strings into one list with chevron markers
- `logo` replaces the timeline dot with a round marker; set `logoFill` for logos that are round or have their own background so they fill it edge to edge (otherwise the logo is padded on white)
