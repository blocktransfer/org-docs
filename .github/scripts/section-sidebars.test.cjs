'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const {parseSidebarSource} = require('./version-archive-review.cjs');
const root = path.resolve(__dirname, '../..');

const sidebars = parseSidebarSource(fs.readFileSync(path.join(root, 'sidebars.ts'), 'utf8'));

function docIds(items) {
  return items.flatMap(item => {
    if (typeof item === 'string') return [item];
    const id = item.type === 'doc' ? item.id : item.link?.type === 'doc' ? item.link.id : null;
    return [...(id ? [id] : []), ...docIds(item.items ?? [])];
  });
}

function documents(dir) {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? documents(full) : /\.mdx?$/.test(entry.name) ? [full] : [];
  });
}

test('every current document belongs to exactly one of four section sidebars', () => {
  assert.deepEqual(Object.keys(sidebars), ['organizationSidebar', 'operationsSidebar', 'complianceSidebar', 'financialsSidebar']);
  const all = Object.values(sidebars).flatMap(docIds);
  assert.equal(new Set(all).size, all.length);
  const dir = path.join(root, 'docs');
  const expected = documents(dir).map(file => path.relative(dir, file).split(path.sep).join('/').replace(/\.mdx?$/, ''));
  assert.deepEqual(all.sort(), expected.sort());
});

test('navbar dropdown targets belong to their corresponding section sidebar', () => {
  const config = fs.readFileSync(path.join(root, 'docusaurus.config.ts'), 'utf8');
  for (const [label, key] of [['Organization', 'organizationSidebar'], ['Operations', 'operationsSidebar'], ['Compliance', 'complianceSidebar'], ['Financials', 'financialsSidebar']]) {
    const block = config.split("label: '" + label + "'")[1]?.split('],')[0];
    assert.ok(block, label);
    const targets = [...block.matchAll(/docId:\s*'([^']+)'/g)].map(match => match[1]);
    assert.ok(targets.length, label);
    for (const id of targets) assert.ok(docIds(sidebars[key]).includes(id), label + ': ' + id);
  }
});

test('navbar headings link to generated section overviews rather than submenu documents', () => {
  const config = fs.readFileSync(path.join(root, 'docusaurus.config.ts'), 'utf8');
  const sections = [
    ['Organization', 'organizationSidebar', '/organization'],
    ['Operations', 'operationsSidebar', '/operations'],
    ['Compliance', 'complianceSidebar', '/compliance'],
    ['Financials', 'financialsSidebar', '/financials'],
  ];
  for (const [label, key, slug] of sections) {
    const block = config.split("label: '" + label + "'")[1]?.split('],')[0];
    assert.ok(block, label);
    assert.equal(sidebars[key].length, 1, label);
    const [overview] = sidebars[key];
    assert.equal(overview.type, 'category', label);
    assert.deepEqual(overview.link, {type: 'generated-index', title: label, slug}, label);
    assert.ok(overview.items.length, label);
    assert.equal(block.match(/\bto:\s*'([^']+)'/)?.[1], '/docs' + slug, label);
  }
});

test('existing category hierarchy stays within the correct section', () => {
  assert.deepEqual(sidebars.organizationSidebar[0].items.filter(x => typeof x === 'object').map(x => x.label), ['Governance']);
  assert.deepEqual(sidebars.operationsSidebar[0].items.map(x => x.label), ['Operations', 'Platform', 'Investors']);
  assert.deepEqual(sidebars.complianceSidebar[0].items.filter(x => typeof x === 'object').map(x => x.label), ['Examinations', 'Incidents']);
  assert.deepEqual(sidebars.financialsSidebar[0].items.map(x => x.label), ['Taxes & Financials']);
  assert.equal(docIds(sidebars.complianceSidebar).filter(id => /^examinations\/1\/response-\d+$/.test(id)).length, 8);
});
