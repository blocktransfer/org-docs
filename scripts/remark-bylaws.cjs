"use strict";

const path = require("node:path");
const {effectiveBylaws} = require("./bylaws-release.cjs");

function pageInfo(siteDir, filename) {
  if (!filename) return null;
  const relative = path.relative(siteDir, path.resolve(filename)).split(path.sep).join("/");
  const match = relative.match(/^(?:docs|versioned_docs\/version-([^/]+))\/bylaws\.md$/);
  return match ? {version: match[1] || "current"} : null;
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
    if (!effective) return;
    const parsed = processor.parse(effective.source);
    tree.children = parsed.children.filter(child => child.type !== "yaml" && child.type !== "toml");
    // Bind the notice locally to the effective bylaws page rather than the
    // shared MDX component registry.
    const [noticeImport] = processor.parse(
      'import {BylawsVersion} from "@site/src/components/Bylaws";\n'
    ).children;
    if (noticeImport?.type !== "mdxjsEsm") {
      throw new Error("Unable to import the bylaws version notice");
    }
    insertNotice(tree, component("BylawsVersion", {
      version: effective.version,
      date: versions[effective.version]?.label,
      proposals: page.version === "current" ? "yes" : undefined
    }));
    tree.children.unshift(noticeImport);
  };
}

module.exports = remarkBylaws;
module.exports.pageInfo = pageInfo;
