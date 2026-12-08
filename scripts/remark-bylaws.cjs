'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {effectiveBylaws} = require('./bylaws-release.cjs');

function pageInfo(siteDir, filename) {
  if (!filename) return null;
  const relative = path.relative(siteDir, path.resolve(filename)).split(path.sep).join('/');
  const match = relative.match(/^(?:docs|versioned_docs\/version-([^/]+))\/(bylaws(?:-proposed)?)\.md$/);
  return match ? {version: match[1] || 'current', proposed: match[2] === 'bylaws-proposed'} : null;
}

function notice(message, link) {
  const children = [{type: 'text', value: message}];
  if (link) children.push({type: 'text', value: ' '}, {
    type: 'link', url: './bylaws-proposed.md',
    children: [{type: 'text', value: 'View proposed amendments.'}]
  });
  return {type: 'blockquote', children: [{type: 'paragraph', children}]};
}

function insertNotice(tree, node) {
  const heading = tree.children.findIndex(child => child.type === 'heading' && child.depth === 1);
  tree.children.splice(heading < 0 ? 0 : heading + 1, 0, node);
}

function remarkBylaws({siteDir = path.resolve(__dirname, '..')} = {}) {
  const processor = this;
  return (tree, file) => {
    const page = pageInfo(siteDir, file?.path);
    if (!page) return;
    if (page.proposed) {
      insertNotice(tree, notice('Proposed amendments — not effective bylaws.'));
      return;
    }
    const effective = effectiveBylaws(siteDir, page.version);
    if (!effective) return; // Pre-migration historical versions retain their original content.
    const parsed = processor.parse(effective.source);
    tree.children = parsed.children.filter(child => child.type !== 'yaml' && child.type !== 'toml');
    const proposed = path.join(path.dirname(path.resolve(file.path)), 'bylaws-proposed.md');
    insertNotice(tree, notice('Published effective bylaws · Documentation version ' + effective.version + '.', fs.existsSync(proposed)));
  };
}

module.exports = remarkBylaws;
module.exports.pageInfo = pageInfo;
