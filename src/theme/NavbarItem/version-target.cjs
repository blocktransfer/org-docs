"use strict";

function versionTarget(version, activeDocContext, pathname) {
  const alternate = activeDocContext.alternateDocVersions[version.name];
  if (alternate) return {path: alternate.path, missing: false};

  // Keep the requested route when switching versions, even from a 404.
  const activeVersion = activeDocContext.activeVersion;
  const normalize = (value) => value.replace(/\/+$/, "");
  if (activeVersion) {
    const source = normalize(activeVersion.path);
    const current = normalize(pathname);
    if (current === source || current.startsWith(source + "/")) {
      const path = normalize(version.path) + current.slice(source.length);
      const exists = version.docs.some((doc) => normalize(doc.path) === path);
      return {path, missing: !exists};
    }
  }

  // Pages outside the docs still open the selected version's introduction.
  return {path: version.docs.find((doc) => doc.id === version.mainDocId).path, missing: false};
}

module.exports = {versionTarget};
