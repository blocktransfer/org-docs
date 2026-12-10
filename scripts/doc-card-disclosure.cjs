"use strict";

// Docusaurus's compact version context omits tags. Publish only the
// disclosure status needed by DocCard, keyed by plugin, version, and doc ID.
function disclosureEntry(doc, version) {
  const tags = new Set(doc.tags.map(tag => tag.label.toLowerCase()));
  if (tags.has("public") && tags.has("redacted")) {
    throw new Error(`Conflicting disclosure tags on ${version}/${doc.id}`);
  }
  if (tags.has("redacted")) return {status: "redacted"};
  if (tags.has("public")) return {status: "public"};

  // Preserve presentation of immutable pre-migration archives. Current
  // documents must opt in via page tags, never via description prefixes.
  if (version !== "current") {
    const legacy = /^(Public|Redacted):\s*/.exec(doc.description);
    if (legacy) {
      return {
        status: legacy[1].toLowerCase(),
        legacyDescription: doc.description.slice(legacy[0].length),
      };
    }
  }
}

function buildDisclosureIndex(allContent) {
  return Object.fromEntries(Object.entries(allContent["docusaurus-plugin-content-docs"] ?? {}).map(
    ([pluginId, content]) => [pluginId, Object.fromEntries(content.loadedVersions.map(
      version => [version.versionName, Object.fromEntries(version.docs.flatMap(doc => {
        const entry = disclosureEntry(doc, version.versionName);
        return entry ? [[doc.id, entry]] : [];
      }))],
    ))],
  ));
}

module.exports = function docCardDisclosure() {
  return {
    name: "doc-card-disclosure",
    allContentLoaded({allContent, actions}) {
      actions.setGlobalData(buildDisclosureIndex(allContent));
    },
  };
};
module.exports.buildDisclosureIndex = buildDisclosureIndex;
