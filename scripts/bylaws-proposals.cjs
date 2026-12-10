"use strict";

const fs = require("node:fs");
const path = require("node:path");
const {effectiveBylaws} = require("./bylaws-release.cjs");

function bylawsProposals(context, {versions = {}} = {}) {
  return {
    name: "bylaws-proposals",
    getPathsToWatch() {
      return [
        path.join(context.siteDir, "versions", "archive-*", "bylaws.md"),
        path.join(context.siteDir, "docs", "bylaws.md")
      ];
    },
    async loadContent() {
      // The sole editable source must remain an ordinary Markdown bylaws document.
      // Do not allow a draft to set the published page's slug or front matter.
      const working = fs.readFileSync(path.join(context.siteDir, "docs", "bylaws.md"), "utf8");
      if (!/^# Bylaws of BlockTrans Syndicate\r?\n/.test(working)) {
        throw new Error("docs/bylaws.md must begin with its canonical heading and have no front matter");
      }
      const effective = effectiveBylaws(context.siteDir);
      return {date: versions[effective.version]?.label ?? null};
    },
    async contentLoaded({content, actions}) {
      actions.addRoute({
        path: "/docs/bylaws-proposed",
        component: "@site/src/components/BylawsProposalsPage.jsx",
        exact: true,
        modules: {data: await actions.createData("bylaws-proposals.json", JSON.stringify(content))}
      });
    }
  };
}

module.exports = bylawsProposals;
