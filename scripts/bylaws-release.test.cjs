'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {effectiveVersion, effectiveBylaws, isMajorRelease} = require('./bylaws-release.cjs');
const remarkBylaws = require('./remark-bylaws.cjs');

test('only canonical major releases activate bylaws, with numeric ordering and historical cutoffs', () => {
  const versions = ['0.4.0', '1.0.0', '1.1.0', '2.0.0', '10.0.0', '99.0.0-rc.1', '01.0.0'];
  assert.equal(effectiveVersion(versions), '10.0.0');
  assert.equal(effectiveVersion(versions, '0.4.0'), '0.3.0');
  assert.equal(effectiveVersion(versions, '1.1.0'), '1.0.0');
  assert.equal(effectiveVersion(versions, '2.1.0'), '2.0.0');
  assert.equal(effectiveVersion(versions, '0.2.0'), null);
  assert.equal(isMajorRelease('0.0.0'), false);
  assert.equal(isMajorRelease('1.0.1'), false);
  assert.equal(isMajorRelease('1.0.0-rc.1'), false);
});

function fixture(run) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'org-bylaws-'));
  function put(file, content) {
    const full = path.join(root, file);
    fs.mkdirSync(path.dirname(full), {recursive: true});
    fs.writeFileSync(full, content);
  }
  try {
    put('versions/archive-0.3.0/bylaws.md', '# Original\n');
    put('versions/archive-0.4.0/bylaws-proposed.md', '# Unadopted\n');
    put('versions/archive-1.0.0/bylaws.md', '# Stub\n');
    put('versions/archive-1.0.0/bylaws-proposed.md', '# Adopted\n');
    put('docs/bylaws-proposed.md', '# New draft\n');
    return run(root, put);
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
}

test('published source never uses the working draft or a minor archive', () => fixture(root => {
  assert.deepEqual(effectiveBylaws(root), {version: '1.0.0', source: '# Adopted\n'});
  assert.deepEqual(effectiveBylaws(root, '0.4.0'), {version: '0.3.0', source: '# Original\n'});
}));

test('an incomplete major release fails closed instead of using the draft or an older release', () => fixture((root, put) => {
  put('versions/archive-2.0.0/bylaws.md', '# Stub\n');
  assert.throws(() => effectiveBylaws(root), /ENOENT/);
}));

test('renderer selects archived effective text, labels proposals, and preserves old versions', () => fixture(root => {
  const heading = value => ({type: 'heading', depth: 1, children: [{type: 'text', value}]});
  const parse = source => ({type: 'root', children: [heading(source.trim())]});
  const transform = remarkBylaws.call({parse}, {siteDir: root, versions: {'1.0.0': {label: '9 Dec 2026'}}});
  const tree = parse('# Stub');
  transform(tree, {path: path.join(root, 'docs/bylaws.md')});
  assert.equal(tree.children[0].children[0].value, '# Adopted');
  assert.equal(tree.children[1].name, 'BylawsVersion');
  assert.deepEqual(Object.fromEntries(tree.children[1].attributes.map(a => [a.name, a.value])), {version: '1.0.0', date: '9 Dec 2026', proposals: 'yes'});
  const proposal = parse('# New draft');
  transform(proposal, {path: path.join(root, 'docs/bylaws-proposed.md')});
  assert.equal(proposal.children[0].children[0].value, 'Proposed amendments');
  assert.equal(proposal.children[1].name, 'BylawsPullRequests');
  assert.equal(proposal.children[1].attributes[0].value, '9 Dec 2026');
  assert.equal(fs.readFileSync(path.join(root, 'docs/bylaws-proposed.md'), 'utf8'), '# New draft\n');
  const historicalProposal = parse('# Archived draft');
  transform(historicalProposal, {path: path.join(root, 'versioned_docs/version-0.4.0/bylaws-proposed.md')});
  assert.equal(historicalProposal.children[0].children[0].value, '# Archived draft');
  assert.equal(historicalProposal.children[1].attributes[0].value, 'Historical draft');
  const historical = parse('# Historical');
  transform(historical, {path: path.join(root, 'versioned_docs/version-0.4.0/bylaws.md')});
  assert.equal(historical.children[0].children[0].value, '# Original');
  const legacy = parse('# Legacy');
  transform(legacy, {path: path.join(root, 'versioned_docs/version-0.2.0/bylaws.md')});
  assert.deepEqual(legacy, parse('# Legacy'));
}));

const {touchesBylaws, releaseDay, mergeability, failureMessage, loadBylawsPullRequests} = require("../src/components/bylaws-pull-requests.cjs");

test("proposal list uses exact changed paths and includes renames", () => {
  assert.equal(touchesBylaws({filename: "docs/bylaws-proposed.md"}), true);
  assert.equal(touchesBylaws({filename: "docs/other.md", previous_filename: "docs/bylaws.md"}), true);
  assert.equal(touchesBylaws({filename: "versions/archive-1.1.0/bylaws-proposed.md"}), false);
  assert.equal(releaseDay("27 Nov 2026"), "2026-11-27");
  assert.equal(releaseDay("31 Feb 2026"), null);
  assert.equal(releaseDay("Current"), null);
});

test("proposal list includes only relevant open and merged PRs", async () => {
  const calls = [];
  const fetcher = async url => {
    calls.push(url);
    let data;
    if (url.includes("/search/issues")) data = {total_count: 1, items: [{number: 3, title: "Merged draft"}]};
    else if (url.includes("/pulls?")) data = [{number: 4, title: "Open draft", draft: true}, {number: 5, title: "Other docs"}];
    else if (url.includes("/5/files")) data = [{filename: "docs/intro.md"}];
    else if (url.endsWith("/pulls/4")) data = {draft: true, mergeable: false};
    else data = [{filename: "docs/bylaws-proposed.md"}];
    return {ok: true, json: async () => data};
  };
  assert.deepEqual(await loadBylawsPullRequests(fetcher, "27 Nov 2026"), [
    {number: 4, title: "Open draft", status: "Open", draft: true, mergeability: "conflicts"},
    {number: 3, title: "Merged draft", status: "Merged"}
  ]);
  assert.ok(calls.some(url => decodeURIComponent(url).includes("merged:>=2026-11-27")));
  assert.ok(!calls.some(url => url.endsWith("/pulls/5") || url.endsWith("/pulls/3")));
  await assert.rejects(loadBylawsPullRequests(async () => ({ok: false, status: 403}), "27 Nov 2026"), /403/);
});

test("mergeability is independent of draft state and is never inferred from missing data", () => {
  assert.equal(mergeability({draft: true, mergeable: true}), "mergeable");
  assert.equal(mergeability({draft: false, mergeable: false}), "conflicts");
  assert.equal(mergeability({mergeable: null}), "unknown");
  assert.equal(mergeability({}), "unknown");
});

test("failed status lookups retain amendments and known draft status", async () => {
  const fetcher = async url => {
    if (url.endsWith("/pulls/4")) return {ok: false, status: 403};
    const data = url.includes("/pulls?") ? [{number: 4, title: "Draft", draft: true}] : [{filename: "docs/bylaws.md"}];
    return {ok: true, json: async () => data};
  };
  assert.deepEqual(await loadBylawsPullRequests(fetcher), [
    {number: 4, title: "Draft", status: "Open", draft: true, mergeability: "unavailable"}
  ]);
});

test("proposal failures distinguish rate limits, network failures, and incomplete results", async () => {
  const fail = async (fetcher, code, pattern) => {
    await assert.rejects(loadBylawsPullRequests(fetcher), error => {
      assert.equal(error.code, code);
      assert.match(failureMessage(error), pattern);
      return true;
    });
  };
  await fail(async () => ({ok: false, status: 429}), "rate-limit", /shared network/);
  await fail(async () => ({ok: false, status: 403, headers: {get: name => name === "x-ratelimit-remaining" ? "0" : null}}), "rate-limit", /request limit/);
  await fail(async () => ({ok: false, status: 403, json: async () => ({message: "You have exceeded a secondary rate limit."})}), "rate-limit", /request limit/);
  await fail(async () => ({ok: false, status: 403, json: async () => ({message: "Forbidden"})}), "http", /could not provide/);
  await fail(async () => ({ok: false, status: 503}), "http", /could not provide/);
  await fail(async () => { throw new TypeError("Failed to fetch"); }, "network", /internet connection/);
  await fail(async () => ({ok: true, json: async () => ({})}), "incomplete", /incomplete results/);
  await fail(async () => ({ok: true, json: async () => { throw new SyntaxError("Invalid JSON"); }}), "incomplete", /incomplete results/);
});
