'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, bylawsProtectedFiles } = require('../scripts/bylaws-review.cjs');

const author = { id: 100, login: 'author', type: 'User' };
const exceptionAuthor = { id: 60260750, login: 'JFWooten4', type: 'User' };
const amendment = { filename: 'docs/bylaws.md', status: 'modified' };
const beforeExpiry = Date.parse('2026-12-30T23:59:59Z');
const atExpiry = Date.parse('2026-12-31T00:00:00Z');
const context = { repo: { owner: 'blocktransfer', repo: 'org-docs' },
  payload: { pull_request: { number: 1 } }, serverUrl: 'https://github.com', runId: 10 };
const approval = { id: 1, user: { login: 'reviewer', type: 'User' }, state: 'APPROVED', commit_id: 'head' };

function fake({ files = [amendment], reviews = [], permission = 'admin',
  prAuthor = author, throwFiles = false, throwPermissions = false } = {}) {
  const statuses = [], failures = [];
  const github = { rest: {
    pulls: {
      get: async () => ({ data: { state: 'open', base: { ref: 'main' }, head: { sha: 'head' }, user: prAuthor } }),
      listFiles() {}, listReviews() {}
    },
    repos: {
      createCommitStatus: async item => { statuses.push(item); },
      getCollaboratorPermissionLevel: async () => {
        if (throwPermissions) throw new Error('permission API failed');
        return { data: { permission } };
      }
    }
  }};
  github.paginate = async method => {
    if (method === github.rest.pulls.listFiles) {
      if (throwFiles) throw new Error('files API failed');
      return files;
    }
    return reviews;
  };
  return { github, statuses, failures, core: { setFailed: error => failures.push(error) } };
}
async function check(options, expected, now = beforeExpiry) {
  const f = fake(options);
  await run({ github: f.github, core: f.core, context, now });
  assert.equal(f.statuses.at(-1).state, expected);
  assert.ok(f.statuses.every(s => s.context === 'bylaws-approval' && s.sha === 'head'));
  assert.equal(f.failures.length, expected === 'failure' ? 1 : 0);
  return f;
}

test('ordinary docs and archive changes do not require bylaws approval', async () => {
  await check({ files: [{ filename: 'docs/intro.md' }, { filename: 'versions/archive-0.1.0/bylaws.md' }] }, 'success');
});
test('bylaws path and both rename directions are protected', () => {
  for (const file of [
    { filename: 'docs/bylaws.md', status: 'added' }, amendment,
    { filename: 'docs/bylaws.md', status: 'removed' },
    { filename: 'docs/relocated.md', previous_filename: 'docs/bylaws.md' },
    { filename: 'docs/bylaws.md', previous_filename: 'docs/old.md' }
  ]) assert.deepEqual(bylawsProtectedFiles([file]), ['docs/bylaws.md']);
});
test('the bylaws verifier and policy protect themselves', async () => {
  for (const filename of [
    '.github/bylaws-protection.md', '.github/workflows/bylaws-review.yml',
    '.github/workflows/bylaws-review-signal.yml', '.github/scripts/bylaws-review.cjs',
    '.github/tests/bylaws-review.test.cjs'
  ]) await check({ files: [{ filename }] }, 'failure');
});
test('independent current-head admin approval passes', async () => {
  await check({ reviews: [approval] }, 'success');
});
for (const [label, options] of [
  ['missing review', {}],
  ['write permission', { reviews: [approval], permission: 'write' }],
  ['read permission', { reviews: [approval], permission: 'read' }],
  ['self approval', { reviews: [{ ...approval, user: author }] }],
  ['bot approval', { reviews: [{ ...approval, user: { login: 'bot[bot]', type: 'Bot' } }] }],
  ['stale approval', { reviews: [{ ...approval, commit_id: 'old' }] }],
  ['dismissed approval', { reviews: [approval, { ...approval, id: 2, state: 'DISMISSED' }] }],
  ['changes requested', { reviews: [approval, { ...approval, id: 2, state: 'CHANGES_REQUESTED' }] }]
]) test('rejects ' + label, async () => { await check(options, 'failure'); });

test('temporary exception permits the designated admin to amend only the bylaws', async () => {
  const f = await check({ prAuthor: exceptionAuthor }, 'success');
  assert.match(f.statuses.at(-1).description, /Temporary JFWooten4/);
});
for (const [label, options, now = beforeExpiry] of [
  ['different account', { prAuthor: { ...exceptionAuthor, id: 101 } }],
  ['non-admin author', { permission: 'write' }],
  ['bot author', { prAuthor: { ...exceptionAuthor, type: 'Bot' } }],
  ['expiration', {}, atExpiry],
  ['deletion', { files: [{ ...amendment, status: 'removed' }] }],
  ['addition', { files: [{ ...amendment, status: 'added' }] }],
  ['rename', { files: [{ ...amendment, status: 'renamed', previous_filename: 'docs/old.md' }] }],
  ['mixed archive changes', { files: [amendment, { filename: 'versions/archive-0.1.0/bylaws.md' }] }],
  ['policy changes', { files: [{ filename: '.github/bylaws-protection.md' }] }],
  ['mixed ordinary changes', { files: [amendment, { filename: 'docs/intro.md' }] }]
]) test('temporary exception rejects ' + label, async () => {
  await check({ prAuthor: exceptionAuthor, ...options }, 'failure', now);
});

test('API errors and incomplete changed-file listings fail closed', async () => {
  for (const [options, error] of [
    [{ throwFiles: true }, /files API failed/],
    [{ reviews: [approval], throwPermissions: true }, /permission API failed/],
    [{ files: Array.from({ length: 3000 }, (_, i) => ({ filename: 'docs/' + i })) }, /3000/]
  ]) {
    const f = fake(options);
    await assert.rejects(run({ github: f.github, core: f.core, context }), error);
    assert.equal(f.statuses.at(-1).state, 'failure');
  }
});

test('PR and review signals keep privileged verification on trusted main', () => {
  const { readFileSync } = require('node:fs');
  const { join } = require('node:path');
  const workflow = name => readFileSync(join(__dirname, '../workflows', name), 'utf8');
  const signal = workflow('bylaws-review-signal.yml');
  const verifier = workflow('bylaws-review.yml');

  assert.match(signal, /\n  pull_request:\n    branches: \[main\]\n    types: \[opened, reopened, synchronize, ready_for_review, edited\]/);
  assert.match(signal, /\n  pull_request_review:\n    types: \[submitted, dismissed, edited\]/);
  assert.match(signal, /\npermissions:\n  contents: read\n\njobs:/);
  assert.doesNotMatch(signal, /actions\/checkout|statuses: write/);
  assert.doesNotMatch(verifier, /pull_request_target/);
  assert.match(verifier, /\n  workflow_run:\n    workflows: \[Bylaws review signal\]\n    types: \[completed\]/);
  assert.match(verifier, /event == 'pull_request' \|\| github.event.workflow_run.event == 'pull_request_review'/);
  assert.match(verifier, /github.event.workflow_run.conclusion == 'success'/);
  assert.match(verifier, /\n  statuses: write\n/);
  assert.match(verifier, /\n          ref: main\n          persist-credentials: false/);
  assert.match(verifier, /\n  push:\n    branches: \[main\]/);
  assert.match(verifier, /\n  schedule:\n/);
  assert.match(verifier, /\n  workflow_dispatch:\n/);
  assert.match(verifier, /state: 'open', base: 'main'/);
});
