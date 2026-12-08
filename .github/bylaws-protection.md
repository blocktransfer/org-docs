# Bylaws approval policy

The published bylaws at `/docs/bylaws` are rendered from the latest
adopted major documentation archive. Version 0.3.0 is the migration
baseline; its archived bylaws match the previously published document.

Edit `docs/bylaws-proposed.md` to propose amendments. Ordinary amendments
and minor or patch documentation snapshots do not activate the proposals.
The Governance sidebar distinguishes the published text from proposals.
Historical documentation renders the bylaws effective at that version;
pre-migration archives remain unchanged.

Publish a canonical major version (such as `1.0.0`) with the existing
documentation archive command to incorporate the proposed text. The
`bylaws-approval` status requires an independent human administrator's
APPROVED review on the current head SHA for all changes to major archives,
the baseline bylaws, the effective page, and the protected policy and
selection machinery. It also protects against removal or relocation of the
draft page. Stale, self, bot, dismissed, and non-admin reviews do not qualify.
The separate `version-archives` approval policy continues to apply.

A repository approval records the publication decision; any legally
required corporate adoption must precede publication. A draft or GitHub
approval alone does not amend the corporation's governing documents.
