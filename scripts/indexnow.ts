/**
 * Tell IndexNow (Bing, and through it Yandex, Seznam, Naver and the other
 * participating engines) which pages exist, so they are recrawled in hours
 * instead of whenever the crawler next comes round.
 *
 *   npm run indexnow                         # every URL in the live sitemap
 *   npm run indexnow -- --dry-run            # show what would be sent
 *   npm run indexnow -- /misiones/a-casa     # only these pages
 *
 * It also runs by itself after every production deploy, from
 * .github/workflows/indexnow.yml.
 *
 * How the protocol works: the key below is published as a text file at the
 * site root (public/<key>.txt). An engine that receives a submission fetches
 * that file to check that whoever sent it controls the domain. The key is
 * public by design; it is not a secret and needs no environment variable.
 *
 * Self-contained on purpose (no `@/` imports, only erasable TypeScript), so
 * the workflow can run it with plain `node scripts/indexnow.ts` without
 * installing the project's packages first.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";

export const INDEXNOW_KEY = "17fc8aca200f43479f96e48ec87cc17f";

/** The live site. Overridable with --site= for a different host. */
export const DEFAULT_SITE = "https://gta6completion.app";

/** Shared endpoint: one submission reaches every participating engine. */
export const DEFAULT_ENDPOINT = "https://api.indexnow.org/indexnow";

/** The protocol's ceiling per request. */
export const MAX_URLS_PER_REQUEST = 10_000;

export type IndexNowPayload = {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
};

/** 8 to 128 characters of a-z, A-Z, 0-9 and "-", per the protocol. */
export function isValidKey(key: string): boolean {
  return /^[a-zA-Z0-9-]{8,128}$/.test(key);
}

export function keyFileUrl(site: string, key: string = INDEXNOW_KEY): string {
  return `${site.replace(/\/+$/, "")}/${key}.txt`;
}

/** Every <loc> in a sitemap or sitemap index, XML entities decoded. */
export function parseSitemapLocs(xml: string): string[] {
  const locs: string[] = [];
  for (const match of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)) {
    locs.push(
      match[1]
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&amp;/g, "&"),
    );
  }
  return locs;
}

/**
 * Turns paths and URLs into absolute URLs on the site's own host, dropping
 * anything on another host (engines reject the whole request if one URL is
 * foreign) and any duplicate.
 */
export function normaliseUrls(site: string, inputs: string[]): string[] {
  const base = new URL(site);
  const seen = new Set<string>();
  const out: string[] = [];

  for (const input of inputs) {
    let url: URL;
    try {
      url = new URL(input, base);
    } catch {
      continue;
    }
    if (url.host !== base.host) continue;
    url.hash = "";
    const href = url.href;
    if (seen.has(href)) continue;
    seen.add(href);
    out.push(href);
  }

  return out;
}

export function buildPayloads(
  site: string,
  urls: string[],
  key: string = INDEXNOW_KEY,
  batchSize: number = MAX_URLS_PER_REQUEST,
): IndexNowPayload[] {
  const host = new URL(site).host;
  const payloads: IndexNowPayload[] = [];

  for (let i = 0; i < urls.length; i += batchSize) {
    payloads.push({
      host,
      key,
      keyLocation: keyFileUrl(site, key),
      urlList: urls.slice(i, i + batchSize),
    });
  }

  return payloads;
}

/** What each documented response code means, for a readable log line. */
export function describeStatus(status: number): string {
  switch (status) {
    case 200:
      return "accepted";
    case 202:
      return "accepted, key check pending";
    case 400:
      return "bad request";
    case 403:
      return "key not valid (key file missing or wrong)";
    case 422:
      return "URLs do not belong to the host, or key mismatch";
    case 429:
      return "too many requests";
    default:
      return "unexpected response";
  }
}

type Options = {
  site: string;
  endpoint: string;
  dryRun: boolean;
  urls: string[];
};

function parseArgs(argv: string[]): Options {
  const options: Options = {
    site: process.env.INDEXNOW_SITE?.trim() || DEFAULT_SITE,
    endpoint: DEFAULT_ENDPOINT,
    dryRun: false,
    urls: [],
  };

  for (const arg of argv) {
    if (arg === "--dry-run") options.dryRun = true;
    else if (arg.startsWith("--site=")) options.site = arg.slice(7);
    else if (arg.startsWith("--endpoint=")) options.endpoint = arg.slice(11);
    else options.urls.push(arg);
  }

  options.site = options.site.replace(/\/+$/, "");
  return options;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Submitting before the key file is live gets a 403, and right after a deploy
 * the domain can take a moment to switch over, so this waits a little.
 */
async function keyFileIsLive(site: string, attempts = 6): Promise<boolean> {
  const url = keyFileUrl(site);
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, { redirect: "manual" });
      if (response.status === 200) {
        const body = (await response.text()).trim();
        if (body === INDEXNOW_KEY) return true;
        console.warn(`${url} is served but does not contain the key.`);
      } else {
        console.warn(`${url} answered ${response.status}.`);
      }
    } catch (error) {
      console.warn(`${url} could not be fetched: ${String(error)}`);
    }
    if (attempt < attempts) await sleep(15_000);
  }
  return false;
}

async function sitemapUrls(site: string): Promise<string[]> {
  const response = await fetch(`${site}/sitemap.xml`);
  if (!response.ok) {
    throw new Error(`${site}/sitemap.xml answered ${response.status}`);
  }
  return parseSitemapLocs(await response.text());
}

async function main(): Promise<number> {
  const options = parseArgs(process.argv.slice(2));

  if (!isValidKey(INDEXNOW_KEY)) {
    console.error("INDEXNOW_KEY is not a valid IndexNow key.");
    return 1;
  }

  const raw = options.urls.length
    ? options.urls
    : await sitemapUrls(options.site);
  const urls = normaliseUrls(options.site, raw);

  if (urls.length === 0) {
    console.log("Nothing to submit.");
    return 0;
  }

  const payloads = buildPayloads(options.site, urls);

  if (options.dryRun) {
    console.log(
      `Would submit ${urls.length} URL(s) for ${payloads[0].host} to ` +
        `${options.endpoint} in ${payloads.length} request(s):`,
    );
    for (const url of urls) console.log(`  ${url}`);
    return 0;
  }

  if (!(await keyFileIsLive(options.site))) {
    console.error(
      `The key file ${keyFileUrl(options.site)} is not live, so the ` +
        "submission would be rejected. Nothing was sent.",
    );
    return 1;
  }

  let failed = false;
  for (const [index, payload] of payloads.entries()) {
    const response = await fetch(options.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
    });
    const ok = response.status === 200 || response.status === 202;
    if (!ok) failed = true;
    console.log(
      `Batch ${index + 1}/${payloads.length}: ${payload.urlList.length} ` +
        `URL(s), ${response.status} ${describeStatus(response.status)}`,
    );
  }

  return failed ? 1 : 0;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(error);
      process.exit(1);
    },
  );
}
