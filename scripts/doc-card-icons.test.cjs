"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {buildCardIconIndex} = require("./doc-card-icons.cjs");

const tagIcons = {redacted: "🔒", public: "👁️", policy: "⚖️", finance: "💰"};

function doc(id, description, tags = []) {
  return {id, description, tags: tags.map(label => ({label}))};
}

function index(current, archive = [], mapping = tagIcons) {
  return buildCardIconIndex({
    "docusaurus-plugin-content-docs": {
      default: {loadedVersions: [
        {versionName: "current", docs: current},
        {versionName: "0.3.0", docs: archive},
      ]},
    },
  }, mapping).default;
}

test("current icons are determined exclusively by configured page tags", () => {
  assert.deepEqual(index([
    doc("public", "Public records", ["public"]),
    doc("redacted", "Redacted records", ["redacted"]),
    doc("policy", "Policy", ["Policy"]),
    doc("finance", "Finance", ["finance"]),
    doc("ordinary", "Redacted: Not tagged", ["unmapped"]),
  ]).current, {
    public: {icon: "👁️"},
    redacted: {icon: "🔒"},
    policy: {icon: "⚖️"},
    finance: {icon: "💰"},
  });
});

test("new icon mappings need no changes to the plugin", () => {
  assert.deepEqual(index([doc("new", "Text", ["research"])], [], {
    research: "🔬",
  }).current, {new: {icon: "🔬"}});
});

test("configured order determines priority independently of page tag order", () => {
  assert.deepEqual(index([
    doc("first", "Text", ["policy", "redacted"]),
    doc("second", "Text", ["finance", "policy"]),
  ]).current, {first: {icon: "🔒"}, second: {icon: "⚖️"}});
});

test("legacy archive metadata remains version-specific", () => {
  const result = index([doc("same", "Current", ["public"])], [
    doc("same", "Redacted: Historical"),
    doc("tagged", "Tagged", ["public"]),
  ]);
  assert.deepEqual(result.current.same, {icon: "👁️"});
  assert.deepEqual(result["0.3.0"], {
    same: {icon: "🔒", legacyDescription: "Historical"},
    tagged: {icon: "👁️"},
  });
});

test("conflicting disclosure tags fail instead of choosing a misleading icon", () => {
  assert.throws(() => index([doc("bad", "Text", ["public", "redacted"])]),
    /Conflicting disclosure tags/);
});
