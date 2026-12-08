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
PRs daily at 00:07 UTC, on pushes to main, and when manually dispatched from main. GitHub
may delay scheduled execution; an already successful status is not
automatically revoked at the exact cutoff. Recheck outstanding exempt PRs
at expiration and remove the transition exception when no longer needed.

## Trusted status-check execution

The read-only signal workflow handles PR updates and review events. Its artifact
contains only a PR number, which the privileged `workflow_run` verifier treats
as untrusted input. The verifier checks out main only and independently reads
the current PR and its reviews through the GitHub API. This avoids the default
GitHub Actions block on `pull_request_target` in affected public repositories.
If a signal is missing or cannot run, use the trusted workflow's manual recheck.
