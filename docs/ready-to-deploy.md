# Ready to deploy — Naptime Printing Co

Overall decision: **Not ready**. This report is initialized, not assessed. R01–R19 remain **Unverified**. Instantiation and selected development checks do not constitute a readiness assessment.

## Candidate and evidence context

- Owner: Voytek Michalek.
- Profile: combined public website/private application, advanced backend.
- Adopted revision: b26c3b14c98aa17a2b929d1f211e8d11cbb0440b, retrieved 2026-11-14T22:48:11.856Z.
- Candidate: uncommitted initial working tree. No release, pushed candidate or complete GitHub CI result exists.
- Assessment date/verifier: not yet assigned.
- Available development evidence: [validation evidence](validation-evidence.md). A future assessor must map evidence to a fixed candidate and each requirement.
- Services: Next.js site, Express API/admin, PostgreSQL, private S3-compatible storage.

## Checklist results

| ID | Requirement | Result | Evidence or applicability reason |
| --- | --- | --- | --- |
| R01 | Passkey sign-in | Unverified | Not assessed; instantiation does not establish readiness. |
| R02 | First-admin setup | Unverified | Not assessed; instantiation does not establish readiness. |
| R03 | Users table | Unverified | Not assessed; instantiation does not establish readiness. |
| R04 | Add user | Unverified | Not assessed; instantiation does not establish readiness. |
| R05 | Accept invitation | Unverified | Not assessed; instantiation does not establish readiness. |
| R06 | Invitation safeguards | Unverified | Not assessed; instantiation does not establish readiness. |
| R07 | Change role | Unverified | Not assessed; instantiation does not establish readiness. |
| R08 | Delete user | Unverified | Not assessed; instantiation does not establish readiness. |
| R09 | Protect the last administrator | Unverified | Not assessed; instantiation does not establish readiness. |
| R10 | Lost-passkey recovery | Unverified | Not assessed; instantiation does not establish readiness. |
| R11 | Manage own passkeys | Unverified | Not assessed; instantiation does not establish readiness. |
| R12 | Logout | Unverified | Not assessed; instantiation does not establish readiness. |
| R13 | Confirm destructive actions | Unverified | Not assessed; instantiation does not establish readiness. |
| R14 | Build identity | Unverified | Not assessed; instantiation does not establish readiness. |
| R15 | Automatic database setup | Unverified | Not assessed; instantiation does not establish readiness. |
| R16 | No production Compose | Unverified | Not assessed; instantiation does not establish readiness. |
| R17 | Minimal environment examples | Unverified | Not assessed; instantiation does not establish readiness. |
| R18 | Environment examples per deployed service | Unverified | Not assessed; instantiation does not establish readiness. |
| R19 | Quiet, meaningful logs | Unverified | Not assessed; instantiation does not establish readiness. |

## Outstanding assessment

For each R01–R19 row, the missing evidence is a scoped assessment of that requirement against the final fixed candidate. No row is marked as a known failure. Next action: an assigned assessor follows [the adopted readiness procedure](sops/ready-to-deploy.md) and [authoritative checklist](checklists/ready-to-deploy.md), maps reusable evidence, runs only missing targeted checks and records result, expected/observed behaviour, commands and owner for every outstanding row. Responsible assessor: unassigned.

## Decision rationale and validity

Ready to deploy requires every applicable R01–R19 row to pass and every Not applicable result to have a concrete reason. This initial report has no such assessment, so it remains Not ready. Product launch inputs, release publication, registry availability, backups, production provisioning and live deployment follow their own policies; they do not expand the R01–R19 decision scope. See [deployment](deployment.md) for operational work.
