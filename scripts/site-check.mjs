// Run before every release against a running production build:
//   npm run build && npm start        (in one terminal)
//   npm run check:site                (in another; add a URL to check another address)
// Follows every page in the sitemap and every link on those pages. Exits 1 on any problem.
const base = new URL(process.argv[2] ?? "http://localhost:3000");
const CRAWLER = { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" };
const PRIVATE_PAGES = [
  "/admin",
  "/agent",
  "/owner",
  "/tenant-support",
  "/appointments/manage",
  "/newsletter/unsubscribe",
];
const TITLE_MAX = 75;
const DESCRIPTION = { min: 70, max: 165 };
// Compressed script weight of one page. Raise it only for a feature worth the wait.
const SCRIPT_BUDGET_KB = 230;

const problems = [];
const seen = { titles: new Map(), descriptions: new Map() };
const linksToCheck = new Map();

const report = (page, message) => problems.push(`${page}: ${message}`);
const all = (html, pattern) => [...html.matchAll(pattern)].map((match) => match[1]);
const first = (html, pattern) => all(html, pattern)[0]?.replace(/&amp;/g, "&") ?? "";
const load = (path, options) => fetch(new URL(path, base), { redirect: "manual", ...options });

function checkUnique(kind, value, page) {
  const other = seen[kind].get(value);
  if (other) report(page, `same ${kind.slice(0, -1)} as ${other}`);
  seen[kind].set(value, page);
}

function checkHead(page, fullHtml) {
  // Search engines ignore a canonical address outside <head>.
  const html = fullHtml.split("</head>")[0];
  const title = first(html, /<title>([^<]*)<\/title>/g);
  const description = first(html, /<meta name="description" content="([^"]*)"/g);
  const canonical = first(html, /<link rel="canonical" href="([^"]*)"/g);
  const shareUrl = first(html, /<meta property="og:url" content="([^"]*)"/g);

  if (!title || title.length > TITLE_MAX) report(page, `title is ${title.length} characters`);
  if (description.length < DESCRIPTION.min || description.length > DESCRIPTION.max) {
    report(page, `description is ${description.length} characters`);
  }
  if (!canonical || new URL(canonical).pathname !== page) report(page, `canonical is "${canonical}"`);
  if (shareUrl !== canonical) report(page, `sharing address is "${shareUrl}"`);
  if (/<meta name="robots" content="[^"]*noindex/.test(html)) report(page, "in the sitemap but marked noindex");
  checkUnique("titles", title, page);
  checkUnique("descriptions", description, page);
}

function checkBody(page, html) {
  const headings = all(html, /<(h1)[\s>]/g).length;
  if (headings !== 1) report(page, `${headings} main headings`);
  for (const tag of html.match(/<img\b[^>]*>/g) ?? []) {
    if (!/\balt="/.test(tag)) report(page, `image without alt text: ${tag.slice(0, 80)}`);
  }
  for (const json of all(html, /<script type="application\/ld\+json">(.*?)<\/script>/gs)) {
    try {
      if (!JSON.parse(json)["@type"]) report(page, "structured data has no type");
    } catch {
      report(page, "structured data is not valid JSON");
    }
  }
  if (html.includes("\u2014")) {
    report(page, "contains disallowed em dash");
  }
  const ids = new Set(all(html, /\bid="([^"]+)"/g));
  for (const href of all(html, /<a\b[^>]*\bhref="(\/[^"]*|#[^"]*)"/g)) {
    const [path, hash] = href.replace(/&amp;/g, "&").split("#");
    if (!path && hash && !ids.has(hash)) report(page, `link to missing section #${hash}`);
    if (path) linksToCheck.set(path, linksToCheck.get(path) ?? page);
  }
}

async function checkScriptWeight(page, html) {
  const scripts = new Set(all(html, /<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g));
  let bytes = 0;
  for (const src of scripts) {
    const tag = html.match(new RegExp(`<script\\b[^>]*${src.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^>]*>`))?.[0] ?? "";
    if (/\bnoModule\b/i.test(tag)) continue;
    const compressed = (await load(src)).body.pipeThrough(new CompressionStream("gzip"));
    bytes += (await new Response(compressed).arrayBuffer()).byteLength;
  }
  const kilobytes = Math.round(bytes / 1024);
  if (kilobytes > SCRIPT_BUDGET_KB) report(page, `scripts weigh ${kilobytes} KB, budget ${SCRIPT_BUDGET_KB} KB`);
  return kilobytes;
}

const sitemap = await (await load("/sitemap.xml")).text();
const pages = all(sitemap, /<loc>([^<]+)<\/loc>/g).map((url) => new URL(url).pathname);
if (pages.length < 5) report("/sitemap.xml", `only ${pages.length} pages listed`);

for (const page of pages) {
  const response = await load(page, { headers: CRAWLER });
  if (response.status !== 200) {
    report(page, `status ${response.status}`);
    continue;
  }
  const html = await response.text();
  checkHead(page, html);
  checkBody(page, html);
  console.log(`checked ${page} (${await checkScriptWeight(page, html)} KB of scripts)`);
}

for (const [path, page] of linksToCheck) {
  const { status } = await load(path);
  if (status !== 200) report(page, `link to ${path} answers ${status}`);
}
for (const page of PRIVATE_PAGES) {
  const res = await load(page);
  const html = await res.text();
  const xRobots = res.headers.get("x-robots-tag") || "";
  const refPolicy = res.headers.get("referrer-policy") || "";
  if (!/<meta name="robots" content="noindex/.test(html)) report(page, "private page is open to search engines");
  if (!/noindex/i.test(xRobots)) report(page, `missing X-Robots-Tag noindex header (${xRobots || "none"})`);
  if (refPolicy !== "no-referrer") report(page, `expected Referrer-Policy: no-referrer, got "${refPolicy}"`);
  if (pages.includes(page)) report(page, "private page is in the sitemap");
}
for (const missing of ["/no-such-page", "/blog/no-such-article"]) {
  const { status } = await load(missing);
  if (status !== 404) report(missing, `should answer 404, answers ${status}`);
}
const robots = await (await load("/robots.txt")).text();
if (!/Sitemap: https?:/i.test(robots)) report("/robots.txt", "does not name the sitemap");

console.log(`\n${pages.length} pages and ${linksToCheck.size} links checked.`);
if (problems.length > 0) {
  console.error(`${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
  process.exitCode = 1;
} else {
  console.log("No problems found.");
}
