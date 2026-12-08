"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {test} = require("node:test");
const plugin = require("./csv-previews.cjs");
const {parseCsv, splitRows, previewPath, remarkCsvPreviews} = plugin;

test("preview URLs omit only the final CSV extension", () => {
  assert.equal(previewPath("/ref/financials/2025/xlm-deposits.csv"), "/ref/financials/2025/xlm-deposits");
  assert.equal(previewPath("/ref/report.v2.CSV"), "/ref/report.v2");
});

test("CSV supports BOM, quoted commas, escaped quotes, multiline cells and empty fields", () => {
  assert.deepEqual(
    parseCsv('\uFEFFa,b\r\n"x,y","line 1\r\nline 2"\r\n"""quoted""",\r\n'),
    [["a", "b"], ["x,y", "line 1\r\nline 2"], ['"quoted"', ""]]
  );
  assert.deepEqual(parseCsv(""), []);
  assert.deepEqual(parseCsv('""'), [[""]]);
  assert.deepEqual(parseCsv("a,b,\n"), [["a", "b", ""]]);
  assert.deepEqual(parseCsv("a\n\n"), [["a"], [""]]);
  assert.throws(() => parseCsv('"unclosed'), /Unterminated/);
  assert.throws(() => parseCsv('"quoted"junk'), /Unexpected/);
});

test("title rows and ragged records preserve all values", () => {
  assert.deepEqual(splitRows([["Report"], ["Name", "Amount"], ["a", "1", "extra"], ["b"]]), {
    title: "Report", header: ["Name", "Amount"],
    body: [["a", "1", "extra"], ["b"]], width: 3,
  });
  assert.deepEqual(splitRows([["Name"], ["a"]]), {
    title: null, header: ["Name"], body: [["a"]], width: 1,
  });
});

test("the published Soroban Domains CSV preserves totals and headers", () => {
  const data = splitRows(parseCsv(fs.readFileSync(
    path.join(__dirname, "../static/ref/financials/2025/xlm-deposits.csv"), "utf8"
  )));
  assert.equal(data.title, "Soroban Domains");
  assert.deepEqual(data.header, ["Registered", "Tx hash", "Name", "Deposit (XLM)", "src"]);
  assert.deepEqual(data.body.at(-1), ["", "", "Total", "70325.28", ""]);
});

test("routes are generated from public CSV assets and current doc links open previews", async t => {
  const siteDir = fs.mkdtempSync(path.join(os.tmpdir(), "csv-preview-"));
  t.after(() => fs.rmSync(siteDir, {recursive: true, force: true}));
  const directory = path.join(siteDir, "static", "ref", "nested");
  fs.mkdirSync(directory, {recursive: true});
  fs.writeFileSync(path.join(directory, "report data.csv"), "Name,Value\none,1\n");
  fs.writeFileSync(path.join(directory, "other.pdf"), "");
  fs.mkdirSync(path.join(siteDir, "static", "other"));
  fs.writeFileSync(path.join(siteDir, "static", "other", "unlisted.csv"), "hidden\n");

  const instance = plugin({siteDir});
  const content = await instance.loadContent();
  assert.equal(content.length, 1);
  assert.equal(content[0].rawUrl, "/ref/nested/report%20data.csv");
  assert.deepEqual(content[0].body, [["one", "1"]]);
  const routes = [];
  await instance.contentLoaded({content, actions: {
    createData: async (name, value) => {
      assert.deepEqual(JSON.parse(value), content[0]);
      return name;
    },
    addRoute: route => routes.push(route),
  }});
  assert.equal(routes.length, 1);
  assert.equal(routes[0].path, "/ref/nested/report%20data");

  const original = [
    "/ref/nested/report%20data.csv",
    "/ref/nested/missing.csv",
    "https://example.org/ref/nested/report%20data.csv",
    "/ref/nested/report%20data.csv?download=1",
    "/ref/nested/other.pdf",
  ];
  const nodes = () => ({type: "root", children: original.map(url => ({type: "link", url}))});
  const transform = remarkCsvPreviews({siteDir});
  const current = nodes();
  transform(current, {path: path.join(siteDir, "docs", "records.md")});
  assert.deepEqual(current.children.map(node => node.url), [
    "/ref/nested/report%20data", ...original.slice(1),
  ]);
  const archive = nodes();
  transform(archive, {path: path.join(siteDir, "versioned_docs", "version-0.3.0", "records.md")});
  assert.deepEqual(archive.children.map(node => node.url), original);
});
