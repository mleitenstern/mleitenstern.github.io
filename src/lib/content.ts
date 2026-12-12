// Read access to the content in content/ (loaded and checked by
// src/content.config.ts). Pages and components get their data from here.
import { getCollection, getEntry, render, type CollectionEntry, type CollectionKey } from "astro:content";

export type Site = CollectionEntry<"site">["data"];
export type Page = CollectionEntry<"pages">["data"];
export type SkillGroup = CollectionEntry<"skills">["data"];
export type TimelineEntry = CollectionEntry<"experience">["data"];
export type Bullet = TimelineEntry["bullets"][number];
export type Photo = TimelineEntry["photos"][number];
export type Project = CollectionEntry<"projects">["data"];
export type Publication = CollectionEntry<"publications">["data"];

/** Collections loaded from a YAML list (every collection except site and pages) */
type ListName = Exclude<CollectionKey, "site" | "pages">;
type ListItem<C extends ListName> = CollectionEntry<C>["data"];

/** Site-wide settings from content/site.yaml */
export async function getSite(): Promise<Site> {
  const entry = await getEntry("site", "site");
  if (!entry) throw new Error("content/site.yaml could not be loaded (the error is in the terminal)");
  return entry.data;
}

/** A page from content/pages/<id>.md: its settings plus `Content`, the rendered text */
export async function getPage(id: string) {
  const entry = await getEntry("pages", id);
  if (!entry) throw new Error(`content/pages/${id}.md is missing or could not be loaded`);
  const { Content } = await render(entry);
  return { ...entry.data, Content, hasText: Boolean(entry.body?.trim()) };
}

/** All pages, e.g. to build routes for extra Markdown pages */
export function getPages() {
  return getCollection("pages");
}

/** The entries of a YAML list (content/<name>.yaml), in file order */
export async function getList<C extends ListName>(name: C): Promise<ListItem<C>[]> {
  const entries = (await getCollection(name)) as CollectionEntry<C>[];
  return entries.sort((a, b) => a.id.localeCompare(b.id)).map((entry) => entry.data as ListItem<C>);
}
