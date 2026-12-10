'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, bylawsProtectedFiles, touchesBylaws } = require('../scripts/bylaws-review.cjs');

const author = { id: 100, login: 'author', type: 'User' };
const draft = { filename: 'docs/bylaws.md', status: 'modified' };
const amendment = { filename: 'scripts/bylaws-release.cjs', status: 'modified' };
const context = { repo: { owner: 'blocktransfer', repo: 'org-docs' },
  payload: { pull_request: { number: 1 } }, serverUrl: 'https://github.com', runId: 10 };
const approval = { id: 1, user: { login: 'reviewer', type: 'User' }, state: 'APPROVED', commit_id: 'head' };

function fake({ files = [amendment], reviews = [], permission = 'admin',
  prAuthor = author, throwFiles = false, throwPermissions = false, labels = [], state = 'open', throwLabels = false } = {}) {
  const statuses = [], failures = [], labelCalls = [], warnings = [];
  const github = { rest: {
    pulls: {
      get: async () => ({ data: { state, base: { ref: 'main' }, head: { sha: 'head' }, user: prAuthor, labels: labels.map(name => ({name})) } }),
      listFiles() {}, listReviews() {}
    },
    issues: {
      addLabels: async item => { if (throwLabels) throw new Error('label failed'); labelCalls.push(['add', item.labels]); },
      removeLabel: async item => { if (throwLabels) throw new Error('label failed'); labelCalls.push(['remove', item.name]); }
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
  return { github, statuses, failures, labelCalls, warnings, core: { setFailed: error => failures.push(error), warning: message => warnings.push(message) } };
}
async function check(options, expected) {
  const f = fake(options);
  await run({ github: f.github, core: f.core, context });
  assert.equal(f.statuses.at(-1).state, expected);
  assert.ok(f.statuses.every(s => s.context === 'bylaws-approval' && s.sha === 'head'));
  assert.equal(f.failures.length, expected === 'failure' ? 1 : 0);
  return f;
}

test('ordinary docs and archive changes do not require bylaws approval', async () => {
  await check({ files: [{ filename: 'docs/intro.md' }, { filename: 'versions/archive-0.1.0/bylaws.md' }] }, 'success');
});

test('ordinary directory README renames exempt only exact sidebar and navbar references', async () => {
  const rename = { filename: 'docs/finance/README.md', previous_filename: 'docs/finance/index.md', status: 'renamed' };
  const sidebar = {
    filename: 'sidebars.ts', status: 'modified', additions: 1, deletions: 1,
    patch: "@@ -1,2 +1,2 @@\n-        id: 'finance/index'\n+        id: 'finance/README'\n       },"
  };
  const navbar = {
    filename: 'docusaurus.config.ts', status: 'modified', additions: 1, deletions: 1,
    patch: "@@ -1 +1 @@\n-            {type: 'doc', docId: 'finance/index', label: 'Financials'},\n+            {type: 'doc', docId: 'finance/README', label: 'Financials'},"
  };
  const files = [rename, sidebar, navbar];
  assert.deepEqual(bylawsProtectedFiles(files), []);
  await check({ files }, 'success');
  await check({ files: [...files, amendment] }, 'failure');

  for (const file of [
    { ...sidebar, patch: undefined },
    { ...sidebar, additions: 2, deletions: 2 },
    { ...sidebar, patch: sidebar.patch.split('\n').slice(0, -1).join('\n') },
    { ...sidebar, status: 'renamed', previous_filename: 'old.ts' },
    { ...sidebar, patch: sidebar.patch.replace('finance/README', 'finance/other') },
    { ...navbar, patch: navbar.patch.replace("label: 'Financials'},\n+","label: 'Original'},\n+") },
    { ...sidebar, additions: 2, deletions: 2,
      patch: sidebar.patch + "\n@@ -10 +10 @@\n-        id: 'bylaws'\n+        id: 'intro'" },
    { ...navbar, additions: 2, deletions: 2,
      patch: navbar.patch + "\n@@ -10 +10 @@\n-  routeBasePath: 'docs',\n+  routeBasePath: 'other'," }
  ]) await check({ files: [rename, file] }, 'failure');
  await check({ files: [sidebar, navbar] }, 'failure');

  const governanceRename = { filename: 'docs/governance/README.md',
    previous_filename: 'docs/governance/index.md', status: 'renamed' };
  await check({ files: [governanceRename, {
    ...sidebar, patch: sidebar.patch.replaceAll('finance/', 'governance/')
  }] }, 'failure');
});

test('bylaws path and both rename directions are protected', () => {
  for (const file of [
    { filename: 'docs/bylaws.md', status: 'added' },
    { filename: 'docs/bylaws.md', status: 'removed' },
    { filename: 'docs/relocated.md', previous_filename: 'docs/bylaws.md' },
    { filename: 'docs/bylaws.md', previous_filename: 'docs/old.md' }
  ]) assert.deepEqual(bylawsProtectedFiles([file]), ['docs/bylaws.md']);
});
test('stock ledger path and both rename directions are protected', () => {
  for (const file of [
    { filename: 'docs/ledger.md', status: 'added' },
    { filename: 'docs/ledger.md', status: 'modified' },
    { filename: 'docs/ledger.md', status: 'removed' },
    { filename: 'docs/relocated.md', previous_filename: 'docs/ledger.md', status: 'renamed' },
    { filename: 'docs/ledger.md', previous_filename: 'docs/old.md', status: 'renamed' }
  ]) assert.deepEqual(bylawsProtectedFiles([file]), ['docs/ledger.md']);
});
test('stock ledger requires independent current-head admin approval', async () => {
  const files = [{ filename: 'docs/ledger.md', status: 'modified' }];
  await check({ files }, 'failure');
  await check({ files, reviews: [approval] }, 'success');
  await check({ files, reviews: [approval], permission: 'write' }, 'failure');
  await check({ files, reviews: [{ ...approval, commit_id: 'old' }] }, 'failure');
  await check({ files: [draft, ...files] }, 'failure');
});
test('stock ledger changes do not receive the bylaws proposal label', async () => {
  const result = await check({ files: [{ filename: 'docs/ledger.md', status: 'modified' }] }, 'failure');
  assert.deepEqual(result.labelCalls, []);
});
test('the bylaws verifier and policy protect themselves', async () => {
  for (const filename of [
    '.github/bylaws-protection.md', '.github/workflows/bylaws-review.yml',
    '.github/workflows/bylaws-review-signal.yml', '.github/scripts/bylaws-review.cjs',
    '.github/tests/bylaws-review.test.cjs', 'scripts/bylaws-proposals.cjs',
    'src/theme/MDXComponents.js',
    'src/theme/EditThisPage/index.tsx'
  ]) await check({ files: [{ filename }] }, 'failure');
});
test('amendment presentation, metadata, and release regression tests do not require admin review', async () => {
  const files = [
    'src/components/Bylaws.jsx',
    'src/components/BylawsProposalsPage.jsx',
    'src/components/bylaws-pull-requests.cjs',
    'scripts/bylaws-release.test.cjs',
    'src/css/custom.css'
  ].map(filename => ({ filename, status: 'modified' }));
  assert.deepEqual(bylawsProtectedFiles(files), []);
  await check({ files }, 'success');
  await check({ files: [...files, amendment] }, 'failure');
  await check({ files: [...files, { filename: 'versions/sidebars/version-1.0.0.json', status: 'added' }] }, 'failure');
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

test('draft edits and minor snapshots do not require admin review', async () => {
  await check({ files: [{ filename: 'docs/bylaws.md', status: 'modified' }] }, 'success');
  await check({ files: [{ filename: 'versions/archive-1.1.0/bylaws.md', status: 'added' }] }, 'success');
  await check({ files: [{ filename: 'versions/sidebars/version-1.0.1.json', status: 'added' }] }, 'success');
});

test('major release, baseline, selection logic, and draft relocation require admin review', async () => {
  for (const file of [
    { filename: 'versions/archive-1.0.0/bylaws.md', status: 'added' },
    { filename: 'versions/archive-2.0.0/intro.md', status: 'added' },
    { filename: 'versions/sidebars/version-1.0.0.json', status: 'added' },
    { filename: 'versions/sidebars/version-2.0.0.json', status: 'modified' },
    { filename: 'versions/sidebars/version-1.0.0.json', status: 'removed' },
    { filename: 'versions/sidebars/version-1.1.0.json', previous_filename: 'versions/sidebars/version-1.0.0.json', status: 'renamed' },
    { filename: 'versions/archive-1.0.0/bylaws.md', status: 'removed' },
    { filename: 'docs/old.md', previous_filename: 'versions/archive-1.0.0/bylaws.md', status: 'renamed' },
    { filename: 'versions/archive-0.3.0/bylaws.md', status: 'modified' },
    { filename: 'scripts/bylaws-release.cjs', status: 'modified' },
    { filename: 'docusaurus.config.ts', status: 'modified' },
    { filename: 'docs/governance.md', status: 'modified' },
    { filename: 'docs/bylaws.md', status: 'removed' }
  ]) {
    await check({ files: [file] }, 'failure');
    await check({ files: [file], reviews: [approval] }, 'success');
  }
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

  assert.match(signal, /\n  pull_request:\n    branches: \[main\]\n    types: \[opened, reopened, synchronize, ready_for_review, edited, closed\]/);
  assert.match(signal, /\n  pull_request_review:\n    types: \[submitted, dismissed, edited\]/);
  assert.match(signal, /\npermissions:\n  contents: read\n\njobs:/);
  assert.doesNotMatch(signal, /actions\/checkout|statuses: write/);
  assert.doesNotMatch(verifier, /pull_request_target/);
  assert.match(verifier, /\n  workflow_run:\n    workflows: \[Bylaws review signal\]\n    types: \[completed\]/);
  assert.match(verifier, /event == 'pull_request' \|\| github.event.workflow_run.event == 'pull_request_review'/);
  assert.match(verifier, /github.event.workflow_run.conclusion == 'success'/);
  assert.match(verifier, /\n  statuses: write\n/);
  assert.match(verifier, /\n  pull-requests: write\n/);
  assert.match(verifier, /\n          ref: main\n          persist-credentials: false/);
  assert.match(verifier, /\n  push:\n    branches: \[main\]/);
  assert.match(verifier, /\n  schedule:\n/);
  assert.match(verifier, /\n  workflow_dispatch:\n/);
  assert.match(verifier, /state: 'open', base: 'main'/);
});

test('bylaws labels match live files and rename directions but not archive snapshots', () => {
  assert.equal(touchesBylaws({filename: 'docs/bylaws.md'}), true);
  assert.equal(touchesBylaws({filename: 'docs/bylaws-proposed.md'}), false);
  assert.equal(touchesBylaws({filename: 'docs/other.md', previous_filename: 'docs/bylaws.md'}), true);
  assert.equal(touchesBylaws({filename: 'versions/archive-1.0.0/bylaws.md'}), false);
});

test('labels are added and removed without changing approval policy', async () => {
  const added = await check({files: [{filename: 'docs/bylaws.md', status: 'modified'}]}, 'success');
  assert.deepEqual(added.labelCalls, [['add', ['bylaws']]]);
  const removed = await check({files: [{filename: 'docs/intro.md'}], labels: ['bylaws', 'other']}, 'success');
  assert.deepEqual(removed.labelCalls, [['remove', 'bylaws']]);
  const unchanged = await check({files: [draft], labels: ['bylaws']}, 'success');
  assert.deepEqual(unchanged.labelCalls, []);
  const failed = await check({files: [draft, amendment], reviews: [approval], throwLabels: true}, 'success');
  assert.match(failed.warnings[0], /label failed/);
});

test('closed PRs reconcile historical labels without changing approval status', async () => {
  const f = fake({state: 'closed', files: [draft]});
  await run({github: f.github, core: f.core, context});
  assert.deepEqual(f.labelCalls, [['add', ['bylaws']]]);
  assert.deepEqual(f.statuses, []);
});

for (const eventName of ['push', 'schedule', 'workflow_dispatch']) {
  test(eventName + ' scan reports missing approval only on the PR head', async () => {
    const f = fake();
    const failures = [], warnings = [];
    const core = { setFailed: message => failures.push(message), warning: message => warnings.push(message) };
    await run({ github: f.github, core, context: { ...context, eventName }, pull_number: 1 });
    const statuses = f.statuses;
    assert.deepEqual(statuses.map(s => s.state), ['pending', 'failure']);
    assert.ok(statuses.every(s => s.sha === 'head' && s.context === 'bylaws-approval'));
    assert.equal(failures.length, 0);
    assert.match(warnings[0], /PR #1: Changes to .* require a fresh APPROVED review/);
  });

  test(eventName + ' scan still rejects verifier API errors', async () => {
    const f = fake({ throwFiles: true });
    const core = { setFailed() {}, warning() {} };
    await assert.rejects(run({ github: f.github, core, context: { ...context, eventName }, pull_number: 1 }), /files API failed/);
    assert.equal(f.statuses.at(-1).state, 'failure');
  });
}
