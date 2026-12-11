"use strict";

const path = require("node:path");
const {effectiveBylaws} = require("./bylaws-release.cjs");

function pageInfo(siteDir, filename) {
  if (!filename) return null;
  const relative = path.relative(siteDir, path.resolve(filename)).split(path.sep).join("/");
  const match = relative.match(/^(?:docs|versioned_docs\/version-([^/]+))\/bylaws\.md$/);
  return match ? {version: match[1] || "current"} : null;
}

function element(name, props, children = []) {
  return {type: "mdxJsxFlowElement", name, attributes: Object.entries(props)
    .map(([name, value]) => ({type: "mdxJsxAttribute", name, value})), children};
}

function noticeLabel(value) {
  return element("span", {className: "bylaws-notice"}, [{type: "text", value}]);
}

function versionNotice(version, date, proposals) {
  const children = [noticeLabel("Version " + version)];
  if (date) children.push(noticeLabel("Published " + date));
  if (proposals) {
    children.push(element("a", {
      className: "button button--outline button--primary button--sm",
      href: "/docs/bylaws-proposed"
    }, [{type: "text", value: "Proposed amendments"}]));
  }
  return element("div", {className: "bylaws-notices"}, children);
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
    // Use intrinsic elements: the static notice needs no MDX import or
    // shared component registry, including during server-side rendering.
    insertNotice(tree, versionNotice(
      effective.version,
      versions[effective.version]?.label,
      page.version === "current"
    ));
  };
}

module.exports = remarkBylaws;
module.exports.pageInfo = pageInfo;
