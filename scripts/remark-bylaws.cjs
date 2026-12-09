"use strict";

const fs = require("node:fs");
const path = require("node:path");
const {effectiveBylaws} = require("./bylaws-release.cjs");

function pageInfo(siteDir, filename) {
  if (!filename) return null;
  const relative = path.relative(siteDir, path.resolve(filename)).split(path.sep).join("/");
  const match = relative.match(/^(?:docs|versioned_docs\/version-([^/]+))\/(bylaws(?:-proposed)?)\.md$/);
  return match ? {version: match[1] || "current", proposed: match[2] === "bylaws-proposed"} : null;
}

function component(name, props) {
  return {type: "mdxJsxFlowElement", name, attributes: Object.entries(props)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => ({type: "mdxJsxAttribute", name, value})), children: []};
}

function insertNotice(tree, node) {
  const heading = tree.children.findIndex(child => child.type === "heading" && child.depth === 1);
  tree.children.splice(heading < 0 ? 0 : heading + 1, 0, node);
}

function remarkBylaws({siteDir = path.resolve(__dirname, ".."), versions = {}} = {}) {
  const processor = this;
  return (tree, file) => {
    const page = pageInfo(siteDir, file?.path);
    if (!page) return;
    const effective = effectiveBylaws(siteDir, page.version);
    if (page.proposed) {
      if (page.version !== "current") {
        insertNotice(tree, component("BylawsVersion", {status: "Historical draft"}));
        return;
      }
      // Keep the draft source intact for future major releases; only replace its rendered view.
      tree.children = [
        {type: "heading", depth: 1, children: [{type: "text", value: "Proposed amendments"}]},
        component("BylawsPullRequests", {date: versions[effective?.version]?.label})
      ];
      return;
    }
    if (!effective) return; // Pre-migration historical versions retain their original content.
    const parsed = processor.parse(effective.source);
    tree.children = parsed.children.filter(child => child.type !== "yaml" && child.type !== "toml");
    const proposed = path.join(path.dirname(path.resolve(file.path)), "bylaws-proposed.md");
    insertNotice(tree, component("BylawsVersion", {
      version: effective.version,
      date: versions[effective.version]?.label,
      proposals: fs.existsSync(proposed) ? "yes" : undefined
    }));
  };
}

module.exports = remarkBylaws;
module.exports.pageInfo = pageInfo;
