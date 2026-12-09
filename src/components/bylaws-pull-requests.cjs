"use strict";

const api = "https://api.github.com";
const repo = "blocktransfer/org-docs";
const bylawsLabel = "bylaws";

function releaseDay(label) {
  const match = /^(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})$/.exec(label || "");
  if (!match) return null;
  const month = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].indexOf(match[2]) + 1;
  const iso = match[3] + "-" + String(month).padStart(2, "0") + "-" + match[1].padStart(2, "0");
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso ? null : iso;
}

function requestError(code, message) {
  return Object.assign(new Error(message), {code});
}

function failureMessage(error) {
  switch (error?.code) {
    case "rate-limit":
      return "GitHub's request limit has been reached. This can happen on a shared network. Please try again later.";
    case "network":
      return "Unable to connect to GitHub. Check your internet connection or try again later.";
    case "incomplete":
      return "GitHub returned incomplete results. The amendment list cannot be verified right now.";
    default:
      return "GitHub could not provide the amendment list. Please try again later.";
  }
}

async function request(fetcher, url, signal) {
  let response;
  try {
    response = await fetcher(url, {signal, headers: {Accept: "application/vnd.github+json"}});
  } catch (error) {
    if (signal?.aborted) throw error;
    throw requestError("network", "Unable to connect to GitHub");
  }
  if (!response.ok) {
    const header = name => response.headers?.get(name);
    let limited = response.status === 429 ||
      (response.status === 403 && (header("x-ratelimit-remaining") === "0" || !!header("retry-after")));
    if (response.status === 403 && !limited) {
      try {
        const body = await response.json();
        limited = typeof body?.message === "string" && /rate limit/i.test(body.message);
      } catch {
        // A missing or invalid error body does not establish a rate limit.
      }
    }
    throw requestError(limited ? "rate-limit" : "http", "GitHub returned HTTP " + response.status);
  }
  try {
    return await response.json();
  } catch (error) {
    if (signal?.aborted) throw error;
    throw requestError("incomplete", "Invalid GitHub response");
  }
}

async function searchPullRequests(fetcher, qualifier, signal) {
  const query = encodeURIComponent("repo:" + repo + " is:pr base:main label:" + bylawsLabel + " " + qualifier);
  const results = [];
  for (let page = 1; ; page++) {
    const data = await request(fetcher, api + "/search/issues?q=" + query + "&per_page=100&page=" + page, signal);
    if (data.incomplete_results || data.total_count > 1000 || !Array.isArray(data.items)) {
      throw requestError("incomplete", "GitHub search results are incomplete");
    }
    results.push(...data.items);
    if (results.length >= data.total_count) return results;
    if (!data.items.length) throw requestError("incomplete", "GitHub search returned an incomplete page");
  }
}

function descriptionPreview(body) {
  if (typeof body !== "string") return "";
  return body
    .replace(/<!--[\s\S]*?(?:-->|$)/g, " ")
    .replace(/<details\b[^>]*>[\s\S]*?(?:<\/details\s*>|$)/gi, " ")
    .replace(/^[ \t]*(?:```|~~~)[^\n]*\n[\s\S]*?(?:^[ \t]*(?:```|~~~)[^\n]*$|(?![\s\S]))/gm, " ")
    .replace(/^ {0,3}#{1,6}[ \t]+.*$/gm, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/gm, "")
    .replace(/^[ \t]*>[ \t]?/gm, "")
    .replace(/(\*\*|__|~~)(.*?)\1/g, "$2")
    .replace(/([*_])([^*_\n]+)\1/g, "$2")
    .replace(/`+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function authorAvatar(user) {
  if (typeof user?.avatar_url !== "string") return null;
  try {
    const url = new URL(user.avatar_url);
    if (url.protocol === "https:" && url.hostname === "avatars.githubusercontent.com" &&
        !url.username && !url.password && !url.port) return url.href;
  } catch {
    // Ignore invalid or missing avatar URLs.
  }
  return null;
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
  const open = await searchPullRequests(fetcher, "is:open", signal);
  const merged = day ? await searchPullRequests(fetcher, "is:merged merged:>=" + day, signal) : [];
  const candidates = new Map();
  for (const [status, list] of [["Open", open], ["Merged", merged]]) {
    for (const pr of list) {
      if (Number.isSafeInteger(pr.number) && pr.number > 0 && typeof pr.title === "string") {
        const description = descriptionPreview(pr.body);
        const avatar = authorAvatar(pr.user);
        candidates.set(pr.number, {number: pr.number, title: pr.title, status,
          ...(description ? {description} : {}),
          ...(typeof pr.user?.login === "string" && pr.user.login.trim() ? {author: pr.user.login, ...(avatar ? {avatar} : {})} : {}),
          ...(status === "Open" ? {draft: pr.draft === true} : {})});
      }
    }
  }
  const matches = [];
  for (const pr of candidates.values()) {
    matches.push(pr.status === "Open" ? {...pr, ...await openStatus(fetcher, root, pr, signal)} : pr);
  }
  return matches.sort((a, b) => a.number - b.number);
}

module.exports = {releaseDay, descriptionPreview, mergeability, failureMessage, loadBylawsPullRequests};
