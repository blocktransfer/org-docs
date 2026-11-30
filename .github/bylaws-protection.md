# Bylaws approval policy

The independent `bylaws-approval` commit status protects `docs/bylaws.md`
(including additions, amendments, removals, and both rename directions)
and this policy, its verifier, its review signal, and its regression tests.

A protected change on a PR targeting main requires an explicit APPROVED
review of the current head SHA by a different human with repository admin
permission. Write access alone, stale reviews, self approvals, bots, and
dismissed or superseded approvals do not qualify. Unrelated changes
automatically receive a successful bylaws status. API failures fail closed.

## Temporary exception

Until December 31, 2026, at 00:00 UTC, a PR authored by the human GitHub
account `JFWooten4` (ID `60260750`) can pass without independent approval
if the author retains admin permission and the PR only modifies
`docs/bylaws.md`. Additions, deletions, renames, verifier changes, and mixed
PRs are excluded. This is a repository review exception, not a substitute
for any legally required governance action.

The cutoff applies at verification time. The trusted workflow rechecks open
PRs daily at 00:07 UTC and can be dispatched manually from main. GitHub
may delay scheduled execution; an already successful status is not
automatically revoked at the exact cutoff. Recheck outstanding exempt PRs
at expiration and remove the transition exception when no longer needed.

## Separate required check

After this workflow is merged to main, run Bylaws review against open PRs
to establish the new commit status. In repository settings, create an active
branch ruleset targeting the default branch that requires the exact status
context `bylaws-approval` with no bypass actors. Keep the existing
`version-archives` required status and archive policy unchanged.
Do not make this new status required before the trusted workflow is deployed.

The workflows check out trusted main only. Review events trigger a separate
unprivileged signal that passes only a validated decimal PR number.
The privileged verifier fetches changed paths, reviews, and permissions
through the GitHub API. Never execute PR-controlled code with status-write
permissions. The archive verifier remains independent; a mixed PR must
satisfy both checks when applicable.

Run `node --test .github/scripts/bylaws-review.test.cjs` for regression tests.
