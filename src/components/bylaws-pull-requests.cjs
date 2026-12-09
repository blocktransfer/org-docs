"use strict";

const api = "https://api.github.com";
const repo = "blocktransfer/org-docs";
const bylawsPaths = new Set(["docs/bylaws.md", "docs/bylaws-proposed.md"]);

function touchesBylaws(file) {
  return bylawsPaths.has(file.filename) || bylawsPaths.has(file.previous_filename);
}

function releaseDay(label) {
  const match = /^(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})$/.exec(label || "");
  if (!match) return null;
  const month = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].indexOf(match[2]) + 1;
  const iso = match[3] + "-" + String(month).padStart(2, "0") + "-" + match[1].padStart(2, "0");
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso ? null : iso;
}

async function request(fetcher, url, signal) {
  const response = await fetcher(url, {signal, headers: {Accept: "application/vnd.github+json"}});
  if (!response.ok) throw new Error("GitHub returned HTTP " + response.status);
  return response.json();
}

async function pages(fetcher, url, signal, max = Infinity) {
  const results = [];
  for (let page = 1; ; page++) {
    const data = await request(fetcher, url + (url.includes("?") ? "&" : "?") + "per_page=100&page=" + page, signal);
    if (!Array.isArray(data)) throw new Error("Unexpected GitHub response");
    results.push(...data);
    if (results.length >= max) throw new Error("GitHub file list may be incomplete");
    if (data.length < 100) return results;
  }
}

async function mergedSince(fetcher, day, signal) {
  if (!day) return [];
  const query = encodeURIComponent("repo:" + repo + " is:pr is:merged base:main merged:>=" + day);
  const results = [];
  for (let page = 1; ; page++) {
    const data = await request(fetcher, api + "/search/issues?q=" + query + "&per_page=100&page=" + page, signal);
    if (data.incomplete_results || data.total_count > 1000 || !Array.isArray(data.items)) {
      throw new Error("GitHub search results are incomplete");
    }
    results.push(...data.items);
    if (results.length >= data.total_count) return results;
    if (!data.items.length) throw new Error("GitHub search returned an incomplete page");
  }
}

function mergeability(pr) {
  if (pr.mergeable === true) return "mergeable";
  if (pr.mergeable === false) return "conflicts";
  return "unknown";
}

async function openStatus(fetcher, root, pr, signal) {
  try {
    const detail = await request(fetcher, root + "/" + pr.number, signal);
    return {draft: typeof detail.draft === "boolean" ? detail.draft : pr.draft,
      mergeability: mergeability(detail)};
  } catch (error) {
    if (signal?.aborted) throw error;
    // A failed detail lookup must not hide a known amendment or imply it is mergeable.
    return {draft: pr.draft, mergeability: "unavailable"};
  }
}

async function loadBylawsPullRequests(fetcher, label, signal) {
  const day = releaseDay(label);
  const root = api + "/repos/" + repo + "/pulls";
  const open = await pages(fetcher, root + "?state=open&base=main", signal);
  const merged = await mergedSince(fetcher, day, signal);
  const candidates = new Map();
  for (const [status, list] of [["Open", open], ["Merged", merged]]) {
    for (const pr of list) {
      if (Number.isSafeInteger(pr.number) && pr.number > 0 && typeof pr.title === "string") {
        candidates.set(pr.number, {number: pr.number, title: pr.title, status,
          ...(status === "Open" ? {draft: pr.draft === true} : {})});
      }
    }
  }
  const matches = [];
  for (const pr of candidates.values()) {
    const files = await pages(fetcher, root + "/" + pr.number + "/files", signal, 3000);
    if (!files.some(touchesBylaws)) continue;
    matches.push(pr.status === "Open" ? {...pr, ...await openStatus(fetcher, root, pr, signal)} : pr);
  }
  return matches.sort((a, b) => b.number - a.number);
}

module.exports = {touchesBylaws, releaseDay, mergeability, loadBylawsPullRequests};
