"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {buildDisclosureIndex} = require("./doc-card-disclosure.cjs");

function doc(id, description, tags = []) {
  return {id, description, tags: tags.map(label => ({label}))};
}

function index(current, archive = []) {
  return buildDisclosureIndex({
    "docusaurus-plugin-content-docs": {
      default: {loadedVersions: [
        {versionName: "current", docs: current},
        {versionName: "0.3.0", docs: archive},
      ]},
    },
  }).default;
}

test("current disclosure is determined exclusively by page tags", () => {
  assert.deepEqual(index([
    doc("public", "Public records", ["public"]),
    doc("redacted", "Redacted records", ["redacted"]),
    doc("ordinary", "Redacted: Not tagged"),
  ]).current, {
    public: {status: "public"},
    redacted: {status: "redacted"},
  });
});

test("legacy archive metadata remains version-specific", () => {
  const result = index([doc("same", "Current", ["public"])], [
    doc("same", "Redacted: Historical"),
    doc("tagged", "Tagged", ["public"]),
  ]);
  assert.deepEqual(result.current.same, {status: "public"});
  assert.deepEqual(result["0.3.0"], {
    same: {status: "redacted", legacyDescription: "Historical"},
    tagged: {status: "public"},
  });
});

test("conflicting tags fail instead of choosing a misleading icon", () => {
  assert.throws(() => index([doc("bad", "Text", ["public", "redacted"])]),
    /Conflicting disclosure tags/);
});
