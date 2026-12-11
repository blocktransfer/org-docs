"use strict";

// Docusaurus's compact version context omits tags. Publish the selected
// card icon, keyed by docs plugin, version, and document ID.
function iconEntry(doc, version, tagIcons) {
  const tags = new Set(doc.tags.map(tag => tag.label.toLowerCase()));
  if (tags.has("public") && tags.has("redacted")) {
    throw new Error(`Conflicting disclosure tags on ${version}/${doc.id}`);
  }

  // Mapping order determines priority when a page has multiple icon tags.
  const match = Object.entries(tagIcons).find(([tag]) => tags.has(tag.toLowerCase()));
  if (match) return {icon: match[1]};

  // Preserve presentation of immutable pre-migration archives. Current
  // documents must opt in via page tags, never via description prefixes.
  if (version !== "current") {
    const legacy = /^(Public|Redacted):\s*/.exec(doc.description);
    if (legacy && Object.hasOwn(tagIcons, legacy[1].toLowerCase())) {
      return {
        icon: tagIcons[legacy[1].toLowerCase()],
        legacyDescription: doc.description.slice(legacy[0].length),
      };
    }
  }
}

function buildCardIconIndex(allContent, tagIcons) {
  return Object.fromEntries(Object.entries(allContent["docusaurus-plugin-content-docs"] ?? {}).map(
    ([pluginId, content]) => [pluginId, Object.fromEntries(content.loadedVersions.map(
      version => [version.versionName, Object.fromEntries(version.docs.flatMap(doc => {
        const entry = iconEntry(doc, version.versionName, tagIcons);
        return entry ? [[doc.id, entry]] : [];
      }))],
    ))],
  ));
}

module.exports = function docCardIcons(_context, {tagIcons = {}} = {}) {
  return {
    name: "doc-card-icons",
    allContentLoaded({allContent, actions}) {
      actions.setGlobalData(buildCardIconIndex(allContent, tagIcons));
    },
  };
};
module.exports.buildCardIconIndex = buildCardIconIndex;
