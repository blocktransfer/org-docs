'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const {parseSidebarSource} = require('../scripts/version-archive-review.cjs');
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

test('every current document is in exactly one section sidebar or is explicitly standalone', () => {
  assert.deepEqual(Object.keys(sidebars), ['organizationSidebar', 'operationsSidebar', 'complianceSidebar', 'financialsSidebar']);
  const all = Object.values(sidebars).flatMap(docIds);
  assert.equal(new Set(all).size, all.length);
  const dir = path.join(root, 'docs');
  const expected = documents(dir).map(file => path.relative(dir, file).split(path.sep).join('/').replace(/\.mdx?$/, ''));
  const standaloneIds = ['organization', 'operations', 'compliance', 'financials', 'ledger'];
  for (const id of standaloneIds) assert.ok(!all.includes(id), id);
  assert.deepEqual([...all, ...standaloneIds].sort(), expected.sort());
  const bylaws = fs.readFileSync(path.join(dir, 'bylaws.md'), 'utf8');
  assert.match(bylaws, /\]\(\.\/ledger\.md\)/);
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

test('navbar headings open standalone landing pages with the matching sidebar but no sidebar entry', () => {
  const config = fs.readFileSync(path.join(root, 'docusaurus.config.ts'), 'utf8');
  const sections = [
    ['Organization', 'organizationSidebar', 'organization'],
    ['Operations', 'operationsSidebar', 'operations'],
    ['Compliance', 'complianceSidebar', 'compliance'],
    ['Financials', 'financialsSidebar', 'financials'],
  ];
  for (const [label, key, id] of sections) {
    const block = config.split("label: '" + label + "'")[1]?.split('],')[0];
    assert.ok(block, label);
    const source = fs.readFileSync(path.join(root, 'docs', id + '.md'), 'utf8');
    const frontMatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
    assert.equal(frontMatter.match(/^displayed_sidebar: (\w+)$/m)?.[1], key, label);
    assert.equal(frontMatter.match(/^slug: (\/[^\r\n]+)$/m)?.[1], '/' + id, label);
    assert.equal(block.match(/\bto:\s*'([^']+)'/)?.[1], '/docs/' + id, label);
    assert.ok(!docIds(sidebars[key]).includes(id), label);
    assert.ok(!sidebars[key].some(item => typeof item === 'object' && item.label === 'Overview'), label);
    for (const match of source.matchAll(/\]\(\.\/([^\n)]+)\.md\)/g)) {
      assert.ok(docIds(sidebars[key]).includes(match[1]), label + ': ' + match[1]);
    }
  }
});

test('existing category hierarchy stays within the correct section', () => {
  assert.deepEqual(sidebars.organizationSidebar.filter(x => typeof x === 'object').map(x => x.label), ['Governance']);
  assert.deepEqual(sidebars.operationsSidebar.map(x => x.label), ['Operations', 'Platform', 'Investors']);
  assert.deepEqual(sidebars.complianceSidebar.filter(x => typeof x === 'object').map(x => x.label), ['Examinations', 'Incidents']);
  assert.deepEqual(sidebars.financialsSidebar.map(x => x.label), ['Taxes & Financials']);
  assert.equal(docIds(sidebars.complianceSidebar).filter(id => /^examinations\/1\/response-\d+$/.test(id)).length, 8);
});
