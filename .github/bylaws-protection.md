# Bylaws approval policy

The independent `bylaws-approval` commit status protects `docs/bylaws.md` and
`docs/ledger.md` (including additions, amendments, removals, and both rename directions)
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
`docs/bylaws.md`. Ledger changes, additions, deletions, renames, verifier
changes, and mixed PRs are excluded. The ledger protection takes effect once
the updated trusted verifier is merged into main. This is a repository review exception, not a substitute
for any legally required governance action.

The cutoff applies at verification time. The trusted workflow rechecks open
PRs daily at 00:07 UTC and can be dispatched manually from main. GitHub
may delay scheduled execution; an already successful status is not
automatically revoked at the exact cutoff. Recheck outstanding exempt PRs
at expiration and remove the transition exception when no longer needed.
