// Automated repository QA; unresolved relative links are non-blocking warnings pending manual confirmation.
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const articleDir = path.join(root, "articles");
const errors = [];
const warnings = [];
const fail = (file, message) => errors.push(file + ": " + message);
const warn = (file, message) => warnings.push(file + ": " + message);

const files = (await fs.readdir(articleDir)).filter((name) => name.endsWith(".html")).sort();
if (files.length < 90) fail("articles/", "expected at least 90 HTML articles, found " + files.length);

const titles = new Map();
const descriptions = new Map();
const articleSet = new Set(files);

function getMatch(html, regex) {
  return html.match(regex)?.[1]?.trim() ?? "";
}

function normalizeKeyword(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\u200f\u200e]/g, " ")
    .replace(/[؛،,:：.!؟?()\[\]«»"']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("fa");
}

for (const file of files) {
  const relative = "articles/" + file;
  const html = await fs.readFile(path.join(articleDir, file), "utf8");
  const title = getMatch(html, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const description = getMatch(html, /<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i);
  const h1Matches = [...html.matchAll(/<h1\b/gi)];
  const article = getMatch(html, /<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const canonical = getMatch(html, /<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
  const focus = getMatch(html, /کلیدواژه کانونی:\s*([^|<]+)/);
  const jsonLdRaw = getMatch(html, /<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/i);

  if (!title) fail(relative, "missing <title>");
  if (title.length < 30 || title.length > 60) fail(relative, "title length " + title.length + "; expected 30–60 characters");
  if (!description) fail(relative, "missing meta description");
  if (description.length < 120 || description.length > 160) fail(relative, "meta description length " + description.length + "; expected 120–160 characters");
  if (!/<html\b[^>]*lang=["']fa["'][^>]*dir=["']rtl["']/i.test(html)) fail(relative, "document is not marked lang=fa and dir=rtl");
  if (h1Matches.length !== 1) fail(relative, "expected exactly one H1, found " + h1Matches.length);
  if (!article) fail(relative, "missing <article> content");

  const visibleText = article.replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ");
  const wordCount = visibleText.trim().split(/\s+/).filter(Boolean).length;
  if (wordCount < 600) fail(relative, "article body contains " + wordCount + " words; expected more than 600");

  if (!canonical) fail(relative, "missing canonical URL");
  else if (!canonical.endsWith("/VakilRahimi/articles/" + file)) fail(relative, "canonical URL does not match file path: " + canonical);

  if (!jsonLdRaw) fail(relative, "missing Article JSON-LD");
  else {
    try {
      const data = JSON.parse(jsonLdRaw);
      if (data["@type"] !== "Article") fail(relative, "JSON-LD @type is not Article");
      if (!data.headline) fail(relative, "JSON-LD headline is missing");
      if (!data.mainEntityOfPage) fail(relative, "JSON-LD mainEntityOfPage is missing");
    } catch (error) {
      fail(relative, "invalid JSON-LD: " + error.message);
    }
  }

  if (!focus && !file.includes("official-registration")) warn(relative, "focus keyword not found in article header");
  if (focus) {
    const key = normalizeKeyword(focus);
    if (!normalizeKeyword(title).includes(key)) warn(relative, "focus keyword is not an exact phrase in SEO title: " + focus);
    if (!normalizeKeyword(description).includes(key)) warn(relative, "focus keyword is not an exact phrase in meta description: " + focus);
  }

  if (!/<h2\b/i.test(article)) fail(relative, "missing H2 sections");
  if (!/منابع (?:قانونی و رسمی|رسمی)/.test(article)) fail(relative, "missing legal/official sources section");

  if (title) {
    if (titles.has(title)) fail(relative, "duplicate SEO title with " + titles.get(title));
    else titles.set(title, relative);
  }
  if (description) {
    if (descriptions.has(description)) warn(relative, "duplicate meta description with " + descriptions.get(description));
    else descriptions.set(description, relative);
  }

  const links = [...article.matchAll(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>/gi)].map((match) => match[1]);
  for (const href of links) {
    if (/^(?:https?:|mailto:|tel:|#|javascript:)/i.test(href)) continue;
    const clean = decodeURIComponent(href.split(/[?#]/)[0]);
    if (!clean.endsWith(".html")) continue;
    const target = path.posix.normalize(path.posix.join("articles", clean));
    const targetName = path.posix.basename(target);
    if (!articleSet.has(targetName)) warn(relative, "unresolved relative article link; verify target manually: " + href);
  }
}

const sitemap = await fs.readFile(path.join(root, "sitemap.xml"), "utf8");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const sitemapArticles = locs.filter((loc) => /\/articles\/[^/]+\.html$/i.test(loc));
const sitemapNames = sitemapArticles.map((loc) => decodeURIComponent(new URL(loc).pathname.split("/").pop()));

if (sitemapArticles.length !== files.length) fail("sitemap.xml", "contains " + sitemapArticles.length + " article URLs, but articles/ contains " + files.length + " files");
for (const name of sitemapNames) {
  if (!articleSet.has(name)) fail("sitemap.xml", "article URL has no matching file: " + name);
}
if (new Set(locs).size !== locs.length) fail("sitemap.xml", "duplicate <loc> entries");

console.log("Article QA: " + files.length + " HTML pages; " + sitemapArticles.length + " article URLs in sitemap.");
console.log("Errors: " + errors.length + "; warnings: " + warnings.length + ".");
if (warnings.length) {
  console.log("\nSEO/content warnings:");
  for (const item of warnings) console.log("- " + item);
}
if (errors.length) {
  console.error("\nBlocking checks:");
  for (const item of errors) console.error("- " + item);
  process.exitCode = 1;
} else {
  console.log("\nAll blocking structural and technical checks passed.");
}
