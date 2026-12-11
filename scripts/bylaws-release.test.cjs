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
    put('versions/archive-0.4.0/bylaws.md', '# Unadopted\n');
    put('versions/archive-1.0.0/bylaws.md', '# Adopted\n');
    put('docs/bylaws.md', '# Bylaws of BlockTrans Syndicate\n\nWorking draft\n');
    const result = run(root, put);
    if (result && typeof result.then === 'function') return result.finally(() => fs.rmSync(root, {recursive: true, force: true}));
    fs.rmSync(root, {recursive: true, force: true});
    return result;
  } catch (error) { fs.rmSync(root, {recursive: true, force: true}); throw error; }
}

test('published source never uses the working draft or a minor archive', () => fixture(root => {
  assert.deepEqual(effectiveBylaws(root), {version: '1.0.0', source: '# Adopted\n'});
  assert.deepEqual(effectiveBylaws(root, '0.4.0'), {version: '0.3.0', source: '# Original\n'});
}));

test('an incomplete major release fails closed instead of using the draft or an older release', () => fixture((root, put) => {
  put('versions/archive-2.0.0/intro.md', '# Incomplete\n');
  assert.throws(() => effectiveBylaws(root), /ENOENT/);
}));

test('renderer selects archived effective text, labels proposals, and preserves old versions', () => fixture(root => {
  const heading = value => ({type: 'heading', depth: 1, children: [{type: 'text', value}]});
  const parse = source => ({type: 'root', children: [heading(source.trim())]});
  const attrs = node => Object.fromEntries(node.attributes.map(a => [a.name, a.value]));
  const labels = node => node.children.map(child => child.children[0].value);
  const transform = remarkBylaws.call({parse}, {siteDir: root, versions: {'1.0.0': {label: '9 Dec 2026'}}});
  const tree = parse('# Stub');
  transform(tree, {path: path.join(root, 'docs/bylaws.md')});
  assert.equal(tree.children[0].children[0].value, '# Adopted');
  const notice = tree.children[1];
  assert.equal(notice.name, 'div');
  assert.deepEqual(attrs(notice), {className: 'bylaws-notices'});
  assert.deepEqual(notice.children.map(child => child.name), ['span', 'span', 'a']);
  assert.deepEqual(labels(notice), ['Version 1.0.0', 'Published 9 Dec 2026', 'Proposed amendments']);
  assert.equal(attrs(notice.children[0]).className, 'bylaws-notice');
  assert.equal(attrs(notice.children[2]).href, '/docs/bylaws-proposed');
  assert.equal(tree.children.some(child => child.type === 'mdxjsEsm'), false);
  assert.equal(fs.existsSync(path.join(root, 'docs/bylaws-proposed.md')), false);
  assert.match(fs.readFileSync(path.join(root, 'docs/bylaws.md'), 'utf8'), /Working draft/);
  const historical = parse('# Historical');
  transform(historical, {path: path.join(root, 'versioned_docs/version-0.4.0/bylaws.md')});
  assert.equal(historical.children[0].children[0].value, '# Original');
  assert.deepEqual(historical.children[1].children.map(child => child.name), ['span']);
  assert.deepEqual(labels(historical.children[1]), ['Version 0.3.0']);
  const legacy = parse('# Legacy');
  transform(legacy, {path: path.join(root, 'versioned_docs/version-0.2.0/bylaws.md')});
  assert.deepEqual(legacy, parse('# Legacy'));
  const unrelated = parse('# Unrelated');
  transform(unrelated, {path: path.join(root, 'docs/intro.md')});
  assert.deepEqual(unrelated, parse('# Unrelated'));
}));

test('dynamic proposal route has no draft Markdown dependency and uses the adopted release date', () => fixture((root, put) => {
  const plugin = require('./bylaws-proposals.cjs')({siteDir: root}, {versions: {'1.0.0': {label: '9 Dec 2026'}}});
  return (async () => {
    const data = await plugin.loadContent();
    assert.deepEqual(data, {date: '9 Dec 2026'});
    const routes = [];
    await plugin.contentLoaded({content: data, actions: {
      createData: async (name, value) => {assert.equal(name, 'bylaws-proposals.json'); assert.deepEqual(JSON.parse(value), data); return name;},
      addRoute: route => routes.push(route)
    }});
    assert.equal(routes[0].path, '/docs/bylaws-proposed');
    assert.equal(routes[0].exact, true);
    put('docs/bylaws.md', '---\nslug: /wrong\n---\n# Bylaws of BlockTrans Syndicate\n');
    await assert.rejects(plugin.loadContent(), /canonical heading/);
  })();
}));

const {releaseDay, descriptionPreview, mergeability, failureMessage, loadBylawsPullRequests} = require("../src/components/bylaws-pull-requests.cjs");

test("publication dates are parsed strictly", () => {
  assert.equal(releaseDay("27 Nov 2026"), "2026-11-27");
  assert.equal(releaseDay("31 Feb 2026"), null);
  assert.equal(releaseDay("Current"), null);
});

test("proposal list includes only relevant open and merged PRs", async () => {
  const calls = [];
  const fetcher = async url => {
    calls.push(url);
    let data;
    if (url.includes("/search/issues")) {
      const query = new URL(url).searchParams.get("q");
      assert.match(query, /label:bylaws/);
      data = query.includes("is:merged")
        ? {total_count: 1, items: [{number: 3, title: "Merged draft"}]}
        : {total_count: 1, items: [{number: 4, title: "Open draft", draft: true}]};
    } else if (url.endsWith("/pulls/4")) data = {draft: true, mergeable: false};
    else throw new Error("Unexpected request: " + url);
    return {ok: true, json: async () => data};
  };
  assert.deepEqual(await loadBylawsPullRequests(fetcher, "27 Nov 2026"), [
    {number: 3, title: "Merged draft", status: "Merged"},
    {number: 4, title: "Open draft", status: "Open", draft: true, mergeability: "conflicts"}
  ]);
  assert.ok(calls.some(url => decodeURIComponent(url).includes("merged:>=2026-11-27")));
  assert.equal(calls.length, 3);
  assert.ok(!calls.some(url => url.includes("/files")));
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
    const data = {total_count: 1, items: [{number: 4, title: "Draft", draft: true}]};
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

test("amendments are ordered oldest first regardless of search result order", async () => {
  const fetcher = async url => {
    const query = new URL(url).searchParams.get("q");
    if (!query) return {ok: true, json: async () => ({draft: false, mergeable: true})};
    const numbers = query.includes("is:merged") ? [93, 81, 82] : [101, 99];
    return {ok: true, json: async () => ({
      total_count: numbers.length,
      items: numbers.map(number => ({number, title: "Amendment " + number}))
    })};
  };
  const items = await loadBylawsPullRequests(fetcher, "27 Nov 2026");
  assert.deepEqual(items.map(pr => pr.number), [81, 82, 93, 99, 101]);
  assert.deepEqual(items.filter(pr => pr.status === "Open").map(pr => pr.number), [99, 101]);
  assert.deepEqual(items.filter(pr => pr.status === "Merged").map(pr => pr.number), [81, 82, 93]);
});

test("PR description previews strip common Markdown and omit empty bodies", () => {
  assert.equal(descriptionPreview(null), "");
  assert.equal(descriptionPreview("  <!-- comment -->  "), "");
  assert.equal(descriptionPreview("## Rationale\n\n**Change** the [bylaws](/docs/bylaws).\n\n- Add online voting.\n<details><summary>Source</summary>Hidden metadata</details>"), "Change the bylaws. Add online voting.");
  assert.equal(descriptionPreview("Before\n```js\nconst a = 1;\nconst b = 2;\n```\nAfter"), "Before After");
  assert.equal(descriptionPreview("Before\n```js\nconst a = 1;\nconst b = 2;"), "Before");
  assert.equal(descriptionPreview("![Image](https://example.com/image.png)"), "");
});

test("PR descriptions and authors use the search response without additional API requests", async () => {
  const calls = [];
  const fetcher = async url => {
    calls.push(url);
    const query = new URL(url).searchParams.get("q");
    const data = query ? {total_count: 1, items: [query.includes("is:merged")
      ? {number: 2, title: "Merged", body: "**Earlier** amendment.", user: {login: "original-author", avatar_url: "https://avatars.githubusercontent.com/u/1?v=4"}}
      : {number: 3, title: "Open", body: "## Rationale\n\nA new amendment.", user: {login: "proposer", avatar_url: "https://example.com/untrusted.png"}}]} : {mergeable: true, draft: false};
    return {ok: true, json: async () => data};
  };
  const items = await loadBylawsPullRequests(fetcher, "27 Nov 2026");
  assert.deepEqual(items.map(pr => pr.description), ["Earlier amendment.", "A new amendment."]);
  assert.deepEqual(items.map(pr => pr.author), ["original-author", "proposer"]);
  assert.deepEqual(items.map(pr => pr.avatar), ["https://avatars.githubusercontent.com/u/1?v=4", undefined]);
  assert.equal(calls.length, 3);
});
