"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {versionTarget} = require("../../src/theme/NavbarItem/version-target.cjs");

const current = {name: "current", path: "/docs", mainDocId: "intro", docs: [
  {id: "intro", path: "/docs/intro"},
  {id: "bylaws", path: "/docs/bylaws"},
  {id: "renamed", path: "/docs/new-name"},
]};
const archive = {name: "0.1.0", path: "/docs/0.1.0", mainDocId: "intro", docs: [
  {id: "intro", path: "/docs/0.1.0/intro"},
  {id: "renamed", path: "/docs/0.1.0/old-name"},
]};
const context = (activeVersion, alternateDocVersions = {}) => ({activeVersion, alternateDocVersions});

test("missing archived document targets its archive URL, not the introduction", () => {
  assert.deepEqual(versionTarget(archive, context(current), "/docs/bylaws"),
    {path: "/docs/0.1.0/bylaws", missing: true});
});

test("a 404 can switch back to a version that has the page", () => {
  assert.deepEqual(versionTarget(current, context(archive), "/docs/0.1.0/bylaws/"),
    {path: "/docs/bylaws", missing: false});
});

test("matching document IDs retain their actual version-specific permalink", () => {
  assert.deepEqual(versionTarget(archive, context(current, {"0.1.0": archive.docs[1]}), "/docs/new-name"),
    {path: "/docs/0.1.0/old-name", missing: false});
});

test("existing routes remain valid even without an alternate ID", () => {
  assert.deepEqual(versionTarget(archive, context(current), "/docs/intro"),
    {path: "/docs/0.1.0/intro", missing: false});
});

test("non-document pages still use the version introduction", () => {
  assert.deepEqual(versionTarget(archive, context(undefined), "/"),
    {path: "/docs/0.1.0/intro", missing: false});
});

test("the source version path must match a complete path segment", () => {
  assert.deepEqual(versionTarget(archive, context(current), "/docs-other/bylaws"),
    {path: "/docs/0.1.0/intro", missing: false});
});

test("the live proposal finder has no historical version", () => {
  assert.deepEqual(versionTarget(archive, context(current), "/docs/bylaws-proposed"),
    {path: "/docs/0.1.0/bylaws-proposed", missing: true});
  assert.deepEqual(versionTarget(current, context(archive), "/docs/0.1.0/bylaws-proposed"),
    {path: "/docs/bylaws-proposed", missing: false});
});
