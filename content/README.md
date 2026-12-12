# Website content

All text on the website lives in this folder. Edit a file, and the site is built from it:
locally the dev server reloads within a second or two, and a push to `main` publishes it.
The code (`src/`) only decides how things look.

| File | What it controls |
| --- | --- |
| `site.yaml` | Name, title, accent colors, contact links, header menu |
| `pages/home.md` | Home page: headline and intro text |
| `pages/about.md` | About page: headline, biography, section headings |
| `pages/projects.md` | Projects page: headline and intro text |
| `pages/publications.md` | Publications page: headline and intro text |
| `pages/404.md` | Page shown for broken links |
| `skills.yaml` | Skill groups on the About page |
| `experience.yaml` | Experience timeline on the About page |
| `education.yaml` | Education timeline on the About page |
| `projects.yaml` | Projects on the Projects page |
| `publications.yaml` | Publications on the Publications page |
| `images/` | Photos for the timeline entries (see `photos` below) |

Lists appear on the site in the order they have in the file.

## Previewing and errors

```bash
docker compose up dev      # http://localhost:4321, reloads on every save
```

Every file is checked when the site is built. A typo in a field name, a missing required
field or broken YAML stops the build with a message naming the file and the problem, so a
broken page never goes live. List entries are numbered from the top of the file: an error in
`experience → 002` is in the second entry. In the dev server, the error appears in the
terminal and the page keeps showing the last working version until you fix it.

## Writing YAML (`.yaml` files)

```yaml
# A comment: ignored
title: Working Student            # text after "field:"
logoFill: true                    # yes/no switches are true or false
bullets:                          # a list: one "- " per item, indented two spaces
  - First point
  - "Topic: text with a colon"    # quote text that contains ": " or starts with - # [ { " '
```

- Indentation uses spaces, never tabs, and must line up exactly.
- If text contains `: ` (colon and space) or ` #`, put it in double quotes. Inside double
  quotes, write a `"` as `\"`.
- Omit an optional field entirely rather than leaving it empty.
- A new list entry starts with `- ` at the left edge (see the files for examples).

## Writing Markdown (`pages/*.md`)

The block between the `---` lines (front matter) holds the page settings, in YAML. Below it
is the page text in Markdown:

```markdown
---
headline: Built for Everyone
---

A paragraph. Leave an empty line between paragraphs.
Words in **bold**, a [link](https://example.com), and a list:

- one
- two
```

The home page shows its text below the headline, so keep it to a sentence or two.

### Adding a page

Create `pages/<name>.md` with at least a `headline` (and a `title` for the browser tab) and
the text below it. It is published at `/<name>/`, for example `pages/imprint.md` at
`/imprint/`. To show it in the header menu, add it to `navigation` in `site.yaml`.

## Field reference

Fields marked *optional* can be left out.

### `site.yaml`

| Field | |
| --- | --- |
| `name` | Your name: page titles, footer, highlighted in author lists |
| `title` | Job title above the home headline and in the home page's browser tab |
| `description` | Default description for search engines and link previews |
| `accentColor`, `accentColorDark` | Accent color in light and dark mode, e.g. `"#1a6fc9"` (in quotes) |
| `social` | `email`, `linkedin`, `github`, `scholar` (all optional): contact icons and buttons |
| `navigation` | Header menu: a list of `label` and `href` (e.g. `/about/`) |

### `pages/*.md` front matter

| Field | |
| --- | --- |
| `headline` | Large headline at the top of the page |
| `title` | *optional* Page name in the browser tab |
| `description` | *optional* Description for search engines (defaults to the site description) |
| `eyebrow` | *optional* Small label above the headline (home: defaults to the site title) |
| `sections` | *optional, About page* Headings `biography`, `skills`, `experience`, `education`, and the captions `competitions` and `successes` used in the timeline entries |
| `facts` | *optional, Home page* Key facts between the intro and the buttons: a list of `value` (e.g. `4+`) and `label` (e.g. `Years of coding experience`) |
| `background` | *optional, Home page* Looping background video behind the top of the page: `video` (an `.mp4` in `public/media/`) and `poster` (still image shown until it plays, and instead of it for visitors who turn off animations). Remove the block to show no video |

### `skills.yaml`

A list of groups (one column each), each with a `title` and a list of `skills`:

| Field | |
| --- | --- |
| `name` | Skill name |
| `logo` | Logo file, e.g. `/logos/skills/python.svg` (files live in `public/logos/skills/`) |
| `logoDark` | *optional* Lighter logo for dark mode, if the normal one is too dark |
| `icon` | *instead of a logo* A built-in icon name from `src/lib/icons.ts`, e.g. `code` |

### `experience.yaml` and `education.yaml` (timeline entries)

| Field | |
| --- | --- |
| `title` | Position or degree |
| `organization` | Company, team or school |
| `date` | Shown as written, e.g. `Oct 2023 - Present` |
| `link` | *optional* Website; makes the organization name a link |
| `logo` | *optional* Round timeline marker, e.g. `/logos/orgs/bmw.svg` (in `public/logos/orgs/`) |
| `logoFill` | *optional* `true` fills the marker edge to edge (round logos, or logos with their own background); otherwise the logo sits padded on white |
| `youtubeId` | *optional* Adds a "Watch on YouTube" link: the id from the video's URL (`youtube.com/watch?v=<id>`) |
| `bullets` | *optional* Bullet points (see below) |
| `competitions` | *optional* Competitions with links to their websites: a list of `name` and `link` |
| `successes` | *optional* Results, shown as a list below the competitions, e.g. `1st place at A2RL 2024` |
| `photos` | *optional* Photos below the entry, enlarged on click (see below) |

A bullet is plain text, a labeled fact, or a caption with sub-points:

```yaml
bullets:
  - A plain bullet point                  # shown with a chevron; consecutive points form one list
  - "Supervisor: Prof. Dr.-Ing. Markus Lienkamp"   # "Label: text" -> small caption "SUPERVISOR" above the text
  - text: "Research Interests:"           # caption above a list of the items
    items:
      - First sub-point
      - Second sub-point
```

A bullet becomes a labeled fact when it starts with a short label (up to 40 characters)
followed by `: `. Remember the quotes around text that contains `: `.

Photos are shown as a mosaic below the entry (the first one large) in the order listed;
a click enlarges them, and the arrows page through the photos of that entry. Put the files
in `images/` and give the path from this folder:

```yaml
photos:
  - src: images/tufast/fsg-2019-track.jpg     # JPEG, PNG or WebP in content/images/
    alt: TUfast racecar driving between cones   # required: what the photo shows, for screen readers
    caption: Formula Student Germany 2019       # optional: shown below the enlarged photo
    credit: © FSG – Max Partenfelder            # optional: shown below the photos and the enlarged photo
```

A missing photo stops the build with `Image … does not exist`. The mosaic fills evenly
with 3, 6 or 9 photos; otherwise the last photo is widened to fill its row.

### `projects.yaml`

| Field | |
| --- | --- |
| `name`, `description` | Project name and a short description |
| `logo` | *optional* Small logo next to the name |
| `media` | *optional* Previews: a list of `src` (`.mp4`/`.webm` play as a muted loop, anything else is shown as an image), plus optional `poster` (still image shown before a video plays), `caption` and `background` (color behind transparent images, e.g. `"#ffffff"`) |
| `github` | *optional* Repository; adds a Code button and the star count (fetched at build time) |
| `docs` | *optional* Documentation website |
| `paper` | *optional* `label` (e.g. `JOSS 2026`) and `url` |
| `link` | *optional* Other website or demo |
| `license` | *optional* e.g. `Apache-2.0` |
| `tags` | *optional* Keywords, e.g. `[C++, ROS 2, LiDAR]` |

Project media files go in `public/projects/<name>/`.

### `publications.yaml`

Grouped by year automatically, newest first; within a year, the file order is kept.

| Field | |
| --- | --- |
| `title` | Paper title (in quotes, titles often contain colons) |
| `authors` | List of full names; your `name` from `site.yaml` is highlighted |
| `venue` | Journal or conference with volume and pages, as it should appear |
| `venueShort` | *optional* Short name shown in the top right corner of the entry, e.g. `IROS` |
| `year` | e.g. `2026` |
| `type` | `journal`, `conference` or `preprint` |
| `featured` | *optional* `true` adds a gold "Featured" badge |
| `note` | *optional* Short status, e.g. `"Accepted at IROS 2026"` |
| `doi` | *optional* e.g. `10.21105/joss.10459`; adds a DOI button (and the title links to it) |
| `arxiv` | *optional* arXiv id **in quotes**, e.g. `"2606.26010"`; adds an arXiv link |
| `code` | *optional* Code repository URL |

## Images and files

Keep background videos short and small: a muted 10-second excerpt without audio, about 1–2 MB.
The current one was cut from the full recording with:

```bash
ffmpeg -ss 9 -t 10 -i yas_localization_2026.mp4 -an \
  -vf "fps=24,scale=960:-2,fade=t=in:st=0:d=0.6,fade=t=out:st=9.4:d=0.6" \
  -c:v libx264 -preset slow -crf 33 -pix_fmt yuv420p -movflags +faststart public/media/home-background.mp4
ffmpeg -ss 9.8 -i yas_localization_2026.mp4 -frames:v 1 -vf scale=960:-2 -quality 70 public/media/home-background.webp
```

`-ss` is the start second, `-t` the length; the fades make the loop restart smoothly.

Photos in `images/` are resized and converted to WebP during the build, so the site only
loads what it shows. Still, shrink camera originals before adding them (this keeps the
repository small) and remove their metadata, which can include the camera position:

```bash
convert original.jpg -auto-orient -profile sRGB.icc -resize '2560x2560>' -strip -quality 84 images/tufast/new-photo.jpg
```

`-profile sRGB.icc` (an sRGB color profile file) converts photos saved in another color
space such as Adobe RGB, which would otherwise look dull; leave it out for photos without a
profile. Many photos come with a credit the photographer asks for (see the photo's
metadata, e.g. with `identify -verbose`): put it in `credit`.

Files in `public/` are served as they are: `public/logos/orgs/bmw.svg` is referenced as
`/logos/orgs/bmw.svg`. The portrait and the round header logo are in `src/assets/` and are
optimized during the build.

## Extending

The files are loaded and checked by `src/content.config.ts`: one collection per file, with
its schema (fields, types, which are optional). Pages and components read them through
`src/lib/content.ts`. To add a new kind of content, add a YAML file here, a collection with
its schema in `src/content.config.ts`, and use `getList("<name>")` in a page.
