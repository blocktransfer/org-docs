"use strict";

const assert = require("node:assert/strict");
const {test} = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const referenceRoutesPlugin = require("../../scripts/reference-routes.cjs");
const {referenceRoutes} = referenceRoutesPlugin;
const os = require("node:os");
const root = path.resolve(__dirname, "../..");

function files(dir) {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? files(full) : [full];
  });
}

// Netlify uses exact, unforced routes so physical .pdf files are never shadowed.
const rules = referenceRoutes(path.join(root, "static"));
const config = {
  redirects: rules.filter(rule => rule[2] === 301),
  rewrites: rules.filter(rule => rule[2] === 200)
};
function route(rules, url) {
  return rules.find(rule => rule[0] === url)?.[1];
}

test("reference assets have format-specific paths and legacy redirects", () => {
  for (const file of files(path.join(root, "static/ref"))) {
    assert.match(file, /\.(xlsx|csv)$/);
    const url = "/ref/" + path.relative(path.join(root, "static/ref"), file).split(path.sep).map(encodeURIComponent).join("/");
    assert.equal(route(config.redirects, url), undefined);
    assert.equal(route(config.rewrites, url), undefined);
  }
  for (const ext of ["pdf", "md"]) {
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
  assert.ok(config.redirects.every(rule => rule[2] === 301));
  assert.equal(route(config.rewrites, "/docs/records"), undefined);
  assert.equal(route(config.rewrites, "/ref/financials/2025/Balance%20Sheet.xlsx"), undefined);
});

test("current document reference links resolve to existing assets", () => {
  for (const file of files(path.join(root, "docs")).filter(file => /\.mdx?$/.test(file))) {
    const content = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(content, /\/ref\/[^\s)"#?]+\.(pdf|md)(?=[\s)"#?]|$)/, file);
    for (const match of content.matchAll(/\/(pdf|ref|md)\/[^\s)"#?]+/g)) {
      const url = decodeURIComponent(match[0]);
      const asset = path.join(root, "static", url + (match[1] === "pdf" && !url.endsWith(".pdf") ? ".pdf" : ""));
      assert.ok(fs.existsSync(asset), file + ": " + url);
    }
  }
});

test("the production build writes Netlify rules before fallback routes", async () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "reference-routes-"));
  try {
    const target = path.join(outDir, "_redirects");
    fs.writeFileSync(target, "/* /404.html 404\n");
    await referenceRoutesPlugin({siteDir: root}).postBuild({outDir});
    const lines = fs.readFileSync(target, "utf8").trimEnd().split("\n");
    assert.ok(lines.includes("/pdf/exams/3 /pdf/exams/3.pdf 200"));
    assert.ok(lines.includes("/ref/exams/3.pdf /pdf/exams/3 301"));
    assert.equal(lines.at(-1), "/* /404.html 404");
    assert.equal(lines.some(line => line.startsWith("/pdf/exams/3.pdf ")), false);
  } finally {
    fs.rmSync(outDir, {recursive: true, force: true});
  }
});
