# Bylaws approval policy

The published bylaws at `/docs/bylaws` are rendered from the latest
adopted major documentation archive. Version 0.3.0 is the migration
baseline; its archived bylaws preserve the pre-amendment text.

Edit `docs/bylaws-proposed.md` to propose amendments. Ordinary amendments
and minor or patch documentation snapshots do not activate the proposals.
The Governance sidebar distinguishes the published text from proposals.
The current proposal page lists open bylaws-changing pull requests and
those merged since the published archive date, when configured. The trusted
review workflow maintains the `bylaws` label from exact changed paths (including
renames), and the finder searches that label. Labels are not approval evidence. Its source
Markdown remains the working draft used for subsequent major releases.
Historical proposal pages retain their archived draft rather than listing
present-day pull requests.
Historical documentation renders the bylaws effective at that version;
pre-migration archives remain unchanged.

Publish a canonical major version (such as `1.0.0`) with the existing
documentation archive command to incorporate the proposed text. The
`bylaws-approval` status requires an independent human administrator's
APPROVED review on the current head SHA for all changes to major archives,
the baseline bylaws, the effective page, and the protected policy and
selection machinery. It also protects against removal or relocation of the
draft page. Stale, self, bot, dismissed, and non-admin reviews do not qualify.
API failures fail closed. The separate `version-archives` approval policy continues to apply.

A repository approval records the publication decision; any legally
required corporate adoption must precede publication. A draft or GitHub
approval alone does not amend the corporation's governing documents.

## Trusted status-check execution

The read-only signal workflow handles PR updates and review events. Its artifact
contains only a PR number, which the privileged `workflow_run` verifier treats
as untrusted input. The verifier checks out main only and independently reads
the current PR and its reviews through the GitHub API. This avoids the default
GitHub Actions block on `pull_request_target` in affected public repositories.
If a signal is missing or cannot run, use the trusted workflow's manual recheck.
