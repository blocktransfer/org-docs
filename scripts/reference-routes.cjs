"use strict";

const fs = require("node:fs");
const path = require("node:path");

function referenceFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, {withFileTypes: true})
    .sort((a, b) => a.name.localeCompare(b.name, "en"))
    .flatMap(entry => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? referenceFiles(full) : entry.isFile() ? [full] : [];
    });
}

function referenceRoutes(staticDir) {
  const rules = [];
  for (const ext of ["pdf", "md"]) {
    const dir = path.join(staticDir, ext);
    for (const file of referenceFiles(dir)) {
      if (path.extname(file) !== "." + ext) continue;
      const relative = path.relative(dir, file).split(path.sep).map(encodeURIComponent).join("/");
      const physical = "/" + ext + "/" + relative;
      if (ext === "pdf") {
        const stem = relative.slice(0, -4);
        const alias = "/pdf/" + stem;
        rules.push(["/ref/" + relative, alias, 301]);
        rules.push(["/ref/" + stem, alias, 301]);
        rules.push([alias, physical, 200]);
      } else {
        rules.push(["/ref/" + relative, physical, 301]);
      }
    }
  }
  const seen = new Set();
  for (const [source] of rules) {
    if (seen.has(source)) throw new Error("Duplicate reference route: " + source);
    seen.add(source);
  }
  return rules;
}

function referenceRoutesPlugin(context) {
  return {
    name: "reference-routes",
    async postBuild({outDir}) {
      const rules = referenceRoutes(path.join(context.siteDir, "static"));
      const target = path.join(outDir, "_redirects");
      const generated = rules.map(rule => rule.join(" ")).join("\n") + "\n";
      // Specific asset routes must precede any existing fallback rule.
      const existing = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : "";
      fs.writeFileSync(target, generated + existing);
    }
  };
}

module.exports = referenceRoutesPlugin;
module.exports.referenceRoutes = referenceRoutes;
