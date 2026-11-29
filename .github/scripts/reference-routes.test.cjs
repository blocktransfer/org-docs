"use strict";

const assert = require("node:assert/strict");
const {test} = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const config = require("../../vercel.json");
const root = path.resolve(__dirname, "../..");

function files(dir) {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? files(full) : [full];
  });
}

// Exercise the named path patterns in the deployment configuration against
// the actual inventory. A Vercel preview is still required to verify HTTP headers.
function route(rules, url) {
  for (const rule of rules) {
    const pattern = rule.source.replace(":path(", "(?<path>");
    const match = new RegExp("^" + pattern + "$").exec(url);
    if (match) return rule.destination.replace(":path", match.groups.path);
  }
}

test("reference assets have format-specific paths and legacy redirects", () => {
  assert.equal(fs.existsSync(path.join(root, "static/ref")), false);
  for (const ext of ["pdf", "xlsx", "csv", "md"]) {
    const dir = path.join(root, "static", ext);
    for (const file of files(dir)) {
      assert.equal(path.extname(file), "." + ext);
      const relative = path.relative(dir, file).split(path.sep).map(encodeURIComponent).join("/");
      const canonical = "/" + ext + "/" + (ext === "pdf" ? relative.slice(0, -4) : relative);
      assert.equal(route(config.redirects, "/ref/" + relative), canonical);
      if (ext === "pdf") {
        assert.equal(route(config.redirects, "/ref/" + relative.slice(0, -4)), canonical);
        assert.equal(route(config.rewrites, canonical), "/pdf/" + relative);
        assert.equal(route(config.rewrites, "/pdf/" + relative), undefined);
      }
    }
  }
  assert.ok(config.redirects.every(rule => rule.permanent === true));
  assert.equal(route(config.rewrites, "/docs/records"), undefined);
  assert.equal(route(config.rewrites, "/xlsx/financials/2025/Balance%20Sheet.xlsx"), undefined);
});

test("current document reference links resolve to existing assets", () => {
  for (const file of files(path.join(root, "docs")).filter(file => /\.mdx?$/.test(file))) {
    const content = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(content, /\/ref\//, file);
    for (const match of content.matchAll(/\/(pdf|xlsx|csv|md)\/[^\s)"#?]+/g)) {
      const url = decodeURIComponent(match[0]);
      const asset = path.join(root, "static", url + (match[1] === "pdf" && !url.endsWith(".pdf") ? ".pdf" : ""));
      assert.ok(fs.existsSync(asset), file + ": " + url);
    }
  }
});
