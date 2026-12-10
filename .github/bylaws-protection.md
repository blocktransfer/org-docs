# Bylaws approval policy

The published bylaws at `/docs/bylaws` are rendered from the latest adopted major documentation archive. Version 0.3.0 is the migration baseline; its archived bylaws preserve the pre-amendment text.

Edit `docs/bylaws.md` to propose amendments. It is the only working source. Ordinary amendments and minor or patch documentation snapshots do not activate the proposals. The public Bylaws page renders the effective archive, not the working file. The Governance sidebar links to the current, generated `/docs/bylaws-proposed` route; it has no Markdown source. The trusted review workflow maintains the `bylaws` label from exact changed paths (including renames), and the finder searches that label. Labels are not approval evidence. Historical documentation renders the bylaws effective at that version; pre-migration archives remain unchanged.

Publish a canonical major version (such as `1.0.0`) with the existing documentation archive command to incorporate the proposed text. The `bylaws-approval` status requires an independent human administrator's APPROVED review on the current head SHA for all additions, modifications, removals, and renames of major archives and their archived sidebars, the baseline bylaws, the stock ledger (`docs/ledger.md`, including additions, modifications, deletions, and both rename directions), and the protected policy, rendering, and selection machinery. It also protects against removal or relocation of the working file. Stale, self, bot, dismissed, and non-admin reviews do not qualify. API failures fail closed. The separate `version-archives` approval policy continues to apply.

Presentation and PR metadata changes in the amendment components and finder, stylesheet changes, and release regression tests do not independently require bylaws approval. Changes to `sidebars.ts` and `docusaurus.config.ts` do not independently require bylaws approval. Changes to the effective source, release selection, the governance release explanation (`docs/governance.md`), or trusted approval machinery remain protected.

A repository approval records the publication decision. Bylaw amendments require ratification by a simple DUNA vote and any other required corporate approvals before publication. A draft or GitHub approval alone does not amend the corporation's governing documents.

## Trusted status-check execution

The read-only signal workflow handles PR updates and review events. Its artifact contains only a PR number, which the privileged `workflow_run` verifier treats as untrusted input. The verifier checks out main only and independently reads the current PR and its reviews through the GitHub API. This avoids the default GitHub Actions block on `pull_request_target` in affected public repositories. If a signal is missing or cannot run, use the trusted workflow's manual recheck.
