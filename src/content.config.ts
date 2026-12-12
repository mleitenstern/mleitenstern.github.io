// Loads the editable content in content/ and checks it against these schemas
// at build time. A missing or misspelled field stops the build with an error
// naming the file and field. See content/README.md for the editor's view.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { defineCollection, z, type SchemaContext } from "astro:content";
import { glob, type Loader } from "astro/loaders";
import { load } from "js-yaml";
import { iconNames } from "./lib/icons";

// ---- Loaders ------------------------------------------------------------------

/**
 * Loads a YAML file into a collection; `toEntries` turns its data into entries
 * by id. Unlike Astro's file() loader, which only logs a YAML error and carries
 * on with an empty collection, any problem here (YAML syntax, missing file,
 * invalid field) stops the build, so a broken section never goes live. In dev
 * the error is logged with its line number and the last good content stays.
 */
type Entries = Record<string, Record<string, unknown>>;

function yamlFile(path: string, toEntries: (data: unknown) => Entries): Loader {
  return {
    name: "yaml-loader",
    load: async ({ config, logger, parseData, store, watcher }) => {
      const filePath = fileURLToPath(new URL(path, config.root));

      const sync = async () => {
        const entries = toEntries(load(await readFile(filePath, "utf-8"), { filename: path }));
        // Check everything first, so a mistake never leaves half the entries replaced
        const parsed = [];
        for (const [id, data] of Object.entries(entries)) {
          parsed.push({ id, data: await parseData({ id, data, filePath }), filePath: path });
        }
        store.clear();
        for (const entry of parsed) store.set(entry);
      };

      if (!watcher) return sync(); // astro build / check: errors stop the build

      const syncAndReport = () =>
        sync().catch((error: Error) => logger.error(`${path}: ${error.message}`));
      await syncAndReport();
      watcher.add(filePath);
      watcher.on("change", (changed) => {
        if (changed === filePath) {
          logger.info(`Reloading ${path}`);
          void syncAndReport();
        }
      });
    },
  };
}

/** A YAML file holding a list. Entries get ids 001, 002, … so the file order is kept. */
const yamlList = (path: string) =>
  yamlFile(path, (data) => {
    if (data == null) return {}; // empty file
    if (!Array.isArray(data)) throw new Error('must contain a list (entries starting with "- ")');
    return Object.fromEntries(data.map((item, index) => [String(index + 1).padStart(3, "0"), item])) as Entries;
  });

/** A YAML file holding a single object, stored as the entry `id`. */
const yamlObject = (path: string, id: string) =>
  yamlFile(path, (data) => {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("must contain fields (key: value), not a list");
    }
    return { [id]: data as Record<string, unknown> };
  });

// ---- Shared field types -------------------------------------------------------
// Objects are .strict(): a misspelled field name is an error instead of being ignored.

/** Path to a file in public/, e.g. /logos/orgs/bmw.svg */
const publicPath = z.string().startsWith("/", { message: "Paths to files in public/ start with /" });
const url = z.string().url();
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, { message: 'Use a hex color like "#1a6fc9"' });

/** A bullet point: plain text, or a heading with a nested list of sub-points */
const bullet = z.union([z.string(), z.object({ text: z.string(), items: z.array(z.string()).min(1) }).strict()]);

/** Free text that may also be written as a bare number (e.g. date: 2024) */
const text = z.preprocess((value) => (typeof value === "number" ? String(value) : value), z.string());

/**
 * A photo in content/images/, with its path written relative to the YAML file
 * (images/…). Astro checks that it exists and makes the resized versions.
 */
const photo = (image: SchemaContext["image"]) =>
  z.object({
    src: z.preprocess((path) => (typeof path === "string" && !/^\.{0,2}\//.test(path) ? `./${path}` : path), image()),
    /** Describes the photo for screen readers and search engines */
    alt: z.string().min(1),
    /** Shown below the enlarged photo */
    caption: z.string().optional(),
    /** Photographer or copyright, shown below the photos and the enlarged photo */
    credit: z.string().optional(),
  }).strict();

/** One entry of the experience or education timeline */
const timelineEntry = ({ image }: SchemaContext) => z.object({
  title: z.string(),
  organization: z.string(),
  link: url.optional(),
  /** Shown as the round timeline marker (falls back to a dot) */
  logo: publicPath.optional(),
  /** Fill the marker edge to edge (round logos, or logos with their own background) */
  logoFill: z.boolean().default(false),
  date: text,
  bullets: z.array(bullet).default([]),
  /** Competitions taken part in, linked to their websites */
  competitions: z.array(z.object({ name: z.string(), link: url }).strict()).default([]),
  /** Results, shown as a list like the bullets */
  successes: z.array(text).default([]),
  /** Linked as "Watch on YouTube": the id from the video's URL */
  youtubeId: z.string().optional(),
  /** Photos below the entry; a click enlarges them */
  photos: z.array(photo(image)).default([]),
}).strict();

// ---- Collections ----------------------------------------------------------------

const site = defineCollection({
  loader: yamlObject("content/site.yaml", "site"),
  schema: z.object({
    name: z.string(),
    title: z.string(),
    description: z.string(),
    accentColor: hexColor,
    accentColorDark: hexColor,
    social: z
      .object({
        email: z.string().email().optional(),
        linkedin: url.optional(),
        github: url.optional(),
        scholar: url.optional(),
      })
      .strict()
      .default({}),
    navigation: z.array(z.object({ label: z.string(), href: z.string() }).strict()).min(1),
  }).strict(),
});

/** One Markdown file per page: settings in the front matter, the text below it */
const pages = defineCollection({
  loader: glob({ base: "content/pages", pattern: "*.md" }),
  schema: z.object({
    /** Page name in the browser tab (the home page uses the site title) */
    title: z.string().optional(),
    /** Description for search engines; defaults to the site description */
    description: z.string().optional(),
    headline: z.string(),
    /** Small label above the headline */
    eyebrow: z.string().optional(),
    /** Key facts shown as large numbers with a label (home page) */
    facts: z.array(z.object({ value: text, label: z.string() }).strict()).default([]),
    /** Muted, looping background video behind the top of the page (home page) */
    background: z
      .object({
        video: publicPath,
        /** Still image shown until the video plays, and instead of it with reduced motion */
        poster: publicPath.optional(),
      })
      .strict()
      .optional(),
    /** Section headings (About page) */
    sections: z
      .object({
        biography: z.string().default("Biography"),
        skills: z.string().default("Skills"),
        experience: z.string().default("Experience"),
        education: z.string().default("Education"),
        /** Captions above the competitions and successes of a timeline entry */
        competitions: z.string().default("Competitions"),
        successes: z.string().default("Successes"),
      })
      .strict()
      .default({}),
  }).strict(),
});

const skills = defineCollection({
  loader: yamlList("content/skills.yaml"),
  schema: z.object({
    title: z.string(),
    skills: z.array(
      z
        .object({
          name: z.string(),
          logo: publicPath.optional(),
          /** Lighter variant for dark mode */
          logoDark: publicPath.optional(),
          /** Built-in icon (src/lib/icons.ts) for skills without a logo */
          icon: z.enum(iconNames).optional(),
        })
        .strict()
        .refine((skill) => skill.logo || skill.icon, { message: "Give the skill a logo or an icon" }),
    ),
  }).strict(),
});

const experience = defineCollection({ loader: yamlList("content/experience.yaml"), schema: timelineEntry });
const education = defineCollection({ loader: yamlList("content/education.yaml"), schema: timelineEntry });

const projects = defineCollection({
  loader: yamlList("content/projects.yaml"),
  schema: z.object({
    name: z.string(),
    description: z.string(),
    logo: publicPath.optional(),
    /** Previews: .mp4/.webm play as a muted loop, anything else is shown as an image */
    media: z
      .array(
        z.object({
          src: publicPath,
          /** Still image shown before a video plays */
          poster: publicPath.optional(),
          caption: z.string().optional(),
          /** Background behind transparent images such as logos */
          background: hexColor.optional(),
        }).strict(),
      )
      .default([]),
    /** GitHub repository; its star count is fetched at build time */
    github: url.optional(),
    docs: url.optional(),
    paper: z.object({ label: z.string(), url }).strict().optional(),
    /** Other website or demo */
    link: url.optional(),
    license: z.string().optional(),
    tags: z.array(text).default([]),
  }).strict(),
});

const publications = defineCollection({
  loader: yamlList("content/publications.yaml"),
  schema: z.object({
    title: z.string(),
    authors: z.array(z.string()).min(1),
    venue: z.string(),
    /** Short name of the journal or conference, shown in the top right corner, e.g. "IROS" */
    venueShort: z.string().optional(),
    year: z.number().int(),
    type: z.enum(["journal", "conference", "preprint"]),
    /** Highlighted with a gold "Featured" badge */
    featured: z.boolean().default(false),
    /** Short status note, e.g. "Accepted at IROS 2026" */
    note: z.string().optional(),
    doi: z.string().optional(),
    /** arXiv id in quotes: unquoted, YAML reads 2606.26010 as the number 2606.2601 */
    arxiv: z.string().optional(),
    code: url.optional(),
  }).strict(),
});

export const collections = { site, pages, skills, experience, education, projects, publications };
