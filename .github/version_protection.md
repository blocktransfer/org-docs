# Version archive approval policy

The **sole source of truth** for archived versions is the directory suffixes under `versions/archive-<version>/`. No committed version manifest is needed.

Docusaurus itself still requires a root `versions.json`. The build, development, and version-creation scripts reconstruct that file **temporarily** from the archive directories, then delete it and the generated Docusaurus inputs. The root manifest is ignored by Git. Do **not** create `versions/history.json`.

Protected changes include:

- All paths under `versions/`, including archived snapshots and sidebars.
- The version generation, staging, cleanup, and bylaws release-selection scripts under `scripts/`.
- The version-protection policy and the privileged verifier workflow and helper files to prevent unreviewed bypasses.

Changes to `package.json`, `.gitignore`, `scripts/build-docusaurus.cjs`, and `scripts/start-docusaurus.cjs` do not require archive approval. Changes to the archive-generation scripts or protected snapshots still do.

A PR adding one entirely new non-major archive and its sidebar may pass without an independent review when the archive is an exact Git-tree copy of `docs/` from the PR's pinned main base commit, the sidebar is structurally equal to that commit's static `sidebars.ts`, and neither live source changes in the PR. All existing archive and sidebar entries must be unchanged. Mixed protected changes, renames, partial snapshots, and unverifiable sidebar syntax do not qualify for the exemption.

Canonical major releases (`X.0.0`, where X is positive) never qualify for the exemption, even when the snapshot is exact. Additions, modifications, removals, and renames of major archive documents or their archived sidebars require a fresh independent human administrator's approval on the current head SHA. This also applies when only the archived sidebar changes. The separate `bylaws-approval` status enforces administrator review as well.

Any other PR targeting main that modifies a protected path (including removals and old names of renamed files) requires an explicit APPROVED review of the PR's **current head commit** from another human with write/admin permission on this repository. A stale, self, bot, dismissed, or read-only review does not qualify.

Other PRs automatically receive a passing `version-archives` status without any approval requirement. GitHub API failures fail closed.

## Configure the ruleset after merging

As with SEC-publications, the enforcement is a GitHub branch ruleset requiring a verified status check; **CODEOWNERS is not used**. Committing workflows does not itself enable GitHub branch protection.

In [Repository settings → Rules → Rulesets](https://github.com/blocktransfer/org-docs/settings/rules), create an active branch ruleset called **Version archive protection**:

1. Target the default branch (`main`).
2. Require a pull request before merging, with 0 generally required approvals (the status check handles path-specific approvals).
3. In the ruleset's **Require status checks to pass before merging** rule, add the exact commit-status context `version-archives`. Where available, choose GitHub Actions as its expected source. This is a commit **status** posted by the verification workflow, not a ruleset-managed required workflow. Do not use the separate organization-level **Require workflows to pass** rule for this SEC-publications-style implementation.
4. Prohibit force pushes and deletions; do not configure bypass permissions.
5. Verify a test PR changing `versions/archive-0.1.0/` is blocked until another write/admin collaborator approves the current head SHA. Confirm that a `docs/`-only PR and an exact new non-major archive pass without this approval. Confirm that an exact new major archive or a major archived sidebar change requires an independent administrator, not just a write collaborator.

After merging the workflow, its main-push recheck publishes statuses for open PRs. It can also be dispatched manually from main if a signal is missing.

## Testing and version creation

- `npm run test:versions` verifies archive detection, manifest generation, staging, and cleanup.
- `npm run build` reconstructs the temporary manifest, runs Docusaurus, then cleans it up **even on failure**.
- `npm start` reconstructs the same inputs for the development server and cleans up when the server exits.
- `npm run version:docs -- <version>` reconstructs the current versions, runs Docusaurus version creation, copies the new archive and sidebar to `versions/`, and removes the temporary manifest. Existing archives cannot be overwritten by this command.

The version number list is generated newest-first using numeric-aware sorting of folder suffixes, matching Docusaurus's required ordering.

## Trusted status-check execution

The privileged `version-archive-review.yml` workflow checks out **main** only, never PR-controlled code. An unprivileged `version-archive-review-signal.yml` workflow emits an untrusted numeric PR number for PR updates and review events. The privileged `workflow_run` verifier validates that number before use. It also rechecks open PRs on pushes to main, daily at 00:17 UTC, and on manual dispatch from main. This avoids the default GitHub Actions block on `pull_request_target` in affected public repositories. The trusted workflow independently fetches the changed paths, pinned Git trees, sidebar blobs, and reviews through the GitHub API. It parses static sidebar data without evaluating PR code.

Run `node --test .github/tests/version-archive-review.test.cjs` to verify approval logic.
