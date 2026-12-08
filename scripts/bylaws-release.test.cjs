'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {effectiveVersion, effectiveBylaws, isMajorRelease} = require('./bylaws-release.cjs');
const remarkBylaws = require('./remark-bylaws.cjs');

test('only canonical major releases activate bylaws, with numeric ordering and historical cutoffs', () => {
  const versions = ['0.4.0', '1.0.0', '1.1.0', '2.0.0', '10.0.0', '99.0.0-rc.1', '01.0.0'];
  assert.equal(effectiveVersion(versions), '10.0.0');
  assert.equal(effectiveVersion(versions, '0.4.0'), '0.3.0');
  assert.equal(effectiveVersion(versions, '1.1.0'), '1.0.0');
  assert.equal(effectiveVersion(versions, '2.1.0'), '2.0.0');
  assert.equal(effectiveVersion(versions, '0.2.0'), null);
  assert.equal(isMajorRelease('0.0.0'), false);
  assert.equal(isMajorRelease('1.0.1'), false);
  assert.equal(isMajorRelease('1.0.0-rc.1'), false);
});

function fixture(run) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'org-bylaws-'));
  function put(file, content) {
    const full = path.join(root, file);
    fs.mkdirSync(path.dirname(full), {recursive: true});
    fs.writeFileSync(full, content);
  }
  try {
    put('versions/archive-0.3.0/bylaws.md', '# Original\n');
    put('versions/archive-0.4.0/bylaws-proposed.md', '# Unadopted\n');
    put('versions/archive-1.0.0/bylaws.md', '# Stub\n');
    put('versions/archive-1.0.0/bylaws-proposed.md', '# Adopted\n');
    put('docs/bylaws-proposed.md', '# New draft\n');
    return run(root, put);
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
}

test('published source never uses the working draft or a minor archive', () => fixture(root => {
  assert.deepEqual(effectiveBylaws(root), {version: '1.0.0', source: '# Adopted\n'});
  assert.deepEqual(effectiveBylaws(root, '0.4.0'), {version: '0.3.0', source: '# Original\n'});
}));

test('an incomplete major release fails closed instead of using the draft or an older release', () => fixture((root, put) => {
  put('versions/archive-2.0.0/bylaws.md', '# Stub\n');
  assert.throws(() => effectiveBylaws(root), /ENOENT/);
}));

test('renderer selects archived effective text, labels proposals, and preserves old versions', () => fixture(root => {
  const heading = value => ({type: 'heading', depth: 1, children: [{type: 'text', value}]});
  const parse = source => ({type: 'root', children: [heading(source.trim())]});
  const transform = remarkBylaws.call({parse}, {siteDir: root});
  const tree = parse('# Stub');
  transform(tree, {path: path.join(root, 'docs/bylaws.md')});
  assert.equal(tree.children[0].children[0].value, '# Adopted');
  assert.match(tree.children[1].children[0].children[0].value, /1\.0\.0/);
  assert.equal(tree.children[1].children[0].children[2].url, './bylaws-proposed.md');
  const proposal = parse('# New draft');
  transform(proposal, {path: path.join(root, 'docs/bylaws-proposed.md')});
  assert.equal(proposal.children[0].children[0].value, '# New draft');
  assert.match(proposal.children[1].children[0].children[0].value, /not effective/);
  const historical = parse('# Historical');
  transform(historical, {path: path.join(root, 'versioned_docs/version-0.4.0/bylaws.md')});
  assert.equal(historical.children[0].children[0].value, '# Original');
  const legacy = parse('# Legacy');
  transform(legacy, {path: path.join(root, 'versioned_docs/version-0.2.0/bylaws.md')});
  assert.deepEqual(legacy, parse('# Legacy'));
}));
