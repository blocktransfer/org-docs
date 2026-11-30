'use strict';

const STATUS_CONTEXT = 'bylaws-approval';
// Temporary transition exception; remove after bylaws governance is established.
const BYLAWS_EXCEPTION_UNTIL = Date.parse('2026-12-31T00:00:00Z');
const POLICY_PATHS = new Set([
  'docs/bylaws.md',
  'docs/ledger.md',
  '.github/bylaws-protection.md',
  '.github/workflows/bylaws-review.yml',
  '.github/workflows/bylaws-review-signal.yml',
  '.github/scripts/bylaws-review.cjs',
  '.github/scripts/bylaws-review.test.cjs'
]);

function bylawsProtectedFiles(files) {
  const matches = new Set();
  for (const file of files) {
    for (const path of [file.filename, file.previous_filename]) {
      if (POLICY_PATHS.has(path)) matches.add(path);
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

function temporaryBylawsException(pr, files, now) {
  return now < BYLAWS_EXCEPTION_UNTIL &&
    pr.user?.id === 60260750 &&
    pr.user?.login?.toLowerCase() === 'jfwooten4' &&
    pr.user?.type === 'User' &&
    files.length === 1 &&
    files[0].filename === 'docs/bylaws.md' &&
    files[0].status === 'modified' &&
    !files[0].previous_filename;
}

async function run({ github, context, core, pull_number, now = Date.now() }) {
  const { owner, repo } = context.repo;
  const prNumber = pull_number || context.payload.pull_request?.number;
  if (!prNumber) throw new Error('No PR associated with event');
  const { data: pr } = await github.rest.pulls.get({ owner, repo, pull_number: prNumber });
  if (pr.base.ref !== 'main' || pr.state === 'closed') return;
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
    const paths = bylawsProtectedFiles(files);
    if (!paths.length) {
      await status('success', 'No bylaws approval required');
      return;
    }
    await status('pending', 'Checking bylaws approval');
    if (temporaryBylawsException(pr, files, now) && await isAdmin(pr.user.login)) {
      await status('success', 'Temporary JFWooten4 bylaws amendment exception');
      return;
    }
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
    core.setFailed('Changes to ' + paths.join(', ') +
      ' require a fresh APPROVED review from a different human with admin access on SHA ' + sha);
  } catch (error) {
    await status('failure', 'Unable to verify bylaws approvals');
    throw error;
  }
}

module.exports = { run, bylawsProtectedFiles, approvedReviewers };
