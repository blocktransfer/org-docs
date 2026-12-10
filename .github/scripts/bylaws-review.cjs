'use strict';

const STATUS_CONTEXT = 'bylaws-approval';
const BYLAWS_LABEL = 'bylaws';
const BYLAWS_PATHS = new Set(['docs/bylaws.md']);
const {isMajorArchivePath} = require('../../scripts/bylaws-release.cjs');
const POLICY_PATHS = new Set([
  'docs/ledger.md',
  'scripts/bylaws-proposals.cjs',
  'src/theme/MDXComponents.js',
  'src/theme/EditThisPage/index.tsx',
  'versions/archive-0.3.0/bylaws.md',
  'scripts/bylaws-release.cjs',
  'scripts/remark-bylaws.cjs',
  'scripts/sync-versioned-docs.cjs',
  'scripts/create-docs-version.cjs',
  'docusaurus.config.ts',
  'sidebars.ts',
  'docs/organization.md',
  'docs/governance.md',
  '.github/bylaws-protection.md',
  '.github/workflows/bylaws-review.yml',
  '.github/workflows/bylaws-review-signal.yml',
  '.github/scripts/bylaws-review.cjs',
  '.github/tests/bylaws-review.test.cjs'
]);

function touchesBylaws(file) {
  return BYLAWS_PATHS.has(file.filename) || BYLAWS_PATHS.has(file.previous_filename);
}

async function reconcileBylawsLabel({github, owner, repo, prNumber, pr, files}) {
  const wanted = files.some(touchesBylaws);
  const current = pr.labels?.some(label => label.name === BYLAWS_LABEL) || false;
  if (current === wanted) return;
  const {data: latest} = await github.rest.pulls.get({owner, repo, pull_number: prNumber});
  if (latest.head.sha !== pr.head.sha || latest.base.ref !== pr.base.ref || latest.state !== pr.state) {
    throw new Error('PR changed during label reconciliation');
  }
  const labeled = latest.labels?.some(label => label.name === BYLAWS_LABEL) || false;
  if (labeled === wanted) return;
  if (wanted) {
    await github.rest.issues.addLabels({owner, repo, issue_number: prNumber, labels: [BYLAWS_LABEL]});
  } else {
    try {
      await github.rest.issues.removeLabel({owner, repo, issue_number: prNumber, name: BYLAWS_LABEL});
    } catch (error) {
      if (error.status !== 404) throw error;
    }
  }
}

function ordinaryReadmeNavigation(file, files) {
  if (!['sidebars.ts', 'docusaurus.config.ts'].includes(file.filename) ||
      file.status !== 'modified' || file.previous_filename ||
      !Number.isSafeInteger(file.additions) || file.additions <= 0 ||
      file.additions !== file.deletions || typeof file.patch !== 'string') return false;

  // Only exact doc-ID substitutions for actual non-governance directory renames.
  // Do not evaluate proposed TypeScript or exempt changes to surrounding code.
  const linePattern = file.filename === 'sidebars.ts'
    ? /^([ \t]+(?:id: )?')((?:examinations|finance|taxes|incidents)(?:\/[a-z0-9-]+)*\/index)(',?[ \t]*)$/
    : /^([ \t]+\{type: 'doc', docId: ')((?:examinations|finance|taxes|incidents)(?:\/[a-z0-9-]+)*\/index)(', label: '[^'\\\r\n]*'\},?[ \t]*)$/;
  let removed = [], added = [], hunk = null, deletions = 0, additions = 0;
  function finishBlock() {
    if (removed.length !== added.length) return false;
    for (let i = 0; i < removed.length; i++) {
      const match = removed[i].match(linePattern);
      if (!match) return false;
      const [, prefix, oldId, suffix] = match;
      const newId = oldId.replace(/\/index$/, '/README');
      if (added[i] !== prefix + newId + suffix ||
          !files.some(candidate => candidate.status === 'renamed' &&
            candidate.previous_filename === 'docs/' + oldId + '.md' &&
            candidate.filename === 'docs/' + newId + '.md')) return false;
    }
    removed = [];
    added = [];
    return true;
  }
  function finishHunk() {
    return finishBlock() && hunk.oldRemaining === 0 && hunk.newRemaining === 0;
  }
  const lines = file.patch.split('\n');
  if (lines.at(-1) === '') lines.pop();
  for (const line of lines) {
    const header = line.match(/^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@(?: .*)?$/);
    if (header) {
      if (hunk && !finishHunk()) return false;
      hunk = {oldRemaining: Number(header[1] ?? 1), newRemaining: Number(header[2] ?? 1)};
    } else if (!hunk) {
      return false;
    } else if (line.startsWith(' ')) {
      if (!finishBlock()) return false;
      hunk.oldRemaining--;
      hunk.newRemaining--;
    } else if (line.startsWith('-')) {
      if (added.length) return false;
      removed.push(line.slice(1));
      hunk.oldRemaining--;
      deletions++;
    } else if (line.startsWith('+')) {
      added.push(line.slice(1));
      hunk.newRemaining--;
      additions++;
    } else {
      return false;
    }
    if (hunk.oldRemaining < 0 || hunk.newRemaining < 0) return false;
  }
  // GitHub may omit or truncate patches; never infer an exemption from partial data.
  return !!hunk && finishHunk() && additions === file.additions && deletions === file.deletions;
}

function bylawsProtectedFiles(files) {
  const matches = new Set();
  for (const file of files) {
    for (const path of [file.filename, file.previous_filename]) {
      if (typeof path !== 'string') continue;
      if (isMajorArchivePath(path) ||
          (POLICY_PATHS.has(path) && !ordinaryReadmeNavigation(file, files))) matches.add(path);
      // Draft edits are free, but changing its location or removing it is not.
      if (path === 'docs/bylaws.md' &&
          (file.status !== 'modified' || file.previous_filename)) matches.add(path);
    }
  }
  return [...matches].sort();
}

function approvedReviewers(reviews, headSha, author) {
  const decisions = new Map();
  for (const review of [...reviews].sort((a, b) => a.id - b.id)) {
    const login = review.user?.login;
    if (!login || login.toLowerCase() === author.toLowerCase()) continue;
    if (['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)) {
      decisions.set(login.toLowerCase(), review);
    }
  }
  return [...decisions.values()].filter(review =>
    review.state === 'APPROVED' && review.commit_id === headSha &&
    review.user.type === 'User' && !review.user.login.endsWith('[bot]')
  ).map(review => review.user.login);
}

async function run({ github, context, core, pull_number }) {
  const { owner, repo } = context.repo;
  const prNumber = pull_number || context.payload.pull_request?.number;
  if (!prNumber) throw new Error('No PR associated with event');
  const { data: pr } = await github.rest.pulls.get({ owner, repo, pull_number: prNumber });
  if (pr.base.ref !== 'main') return;
  const sha = pr.head.sha;
  async function status(state, description) {
    await github.rest.repos.createCommitStatus({
      owner, repo, sha, context: STATUS_CONTEXT, state,
      description: description.slice(0, 140),
      target_url: context.serverUrl + '/' + owner + '/' + repo + '/actions/runs/' + context.runId
    });
  }
  async function isAdmin(username) {
    const { data } = await github.rest.repos.getCollaboratorPermissionLevel({ owner, repo, username });
    return data.permission === 'admin';
  }
  try {
    const files = await github.paginate(github.rest.pulls.listFiles, {
      owner, repo, pull_number: prNumber, per_page: 100
    });
    if (files.length >= 3000) throw new Error('PR has 3000+ files; cannot verify complete changes');
    try {
      await reconcileBylawsLabel({github, owner, repo, prNumber, pr, files});
    } catch (error) {
      // Labels are discovery metadata, never evidence of corporate approval.
      core.warning('Unable to reconcile bylaws label for PR #' + prNumber + ': ' + error.message);
    }
    if (pr.state === 'closed') return;
    const paths = bylawsProtectedFiles(files);
    if (!paths.length) {
      await status('success', 'No bylaws approval required');
      return;
    }
    await status('pending', 'Checking bylaws approval');
    const reviews = await github.paginate(github.rest.pulls.listReviews, {
      owner, repo, pull_number: prNumber, per_page: 100
    });
    for (const reviewer of approvedReviewers(reviews, sha, pr.user.login)) {
      if (await isAdmin(reviewer)) {
        await status('success', 'Bylaws changes approved by ' + reviewer);
        return;
      }
    }
    await status('failure', 'Bylaws changes require admin approval');
    const message = 'Changes to ' + paths.join(', ') +
      ' require a fresh APPROVED review from a different human with admin access on SHA ' + sha;
    // The PR status is authoritative; a completed batch scan is not a policy failure.
    if (['push', 'schedule', 'workflow_dispatch'].includes(context.eventName)) {
      core.warning('PR #' + prNumber + ': ' + message);
    } else {
      core.setFailed(message);
    }
  } catch (error) {
    if (pr.state !== 'closed') await status('failure', 'Unable to verify bylaws approvals');
    throw error;
  }
}

module.exports = { run, bylawsProtectedFiles, approvedReviewers, touchesBylaws, reconcileBylawsLabel };
