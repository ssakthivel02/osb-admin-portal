# Siddhar Editorial Decision Supersession and Re-review Lineage

**Date:** 2026-12-23  
**Prepared branch:** `quality/siddhar-editorial-lineage`  
**Review branch:** `quality/ci-gate`  
**Review base:** `audit/repository-baseline`  
**Production impact:** None  
**Automatic manifest changes:** 0  
**Publication approvals:** 0

## Objective

Complete the next verified remediation task from the prior stale-decision fingerprint record: preserve editorial decisions as immutable history while allowing controlled human re-review and replacement decisions.

The gate must allow a stale historical decision to remain as audit evidence without treating it as the current decision, require exactly one current lineage head per packet, reject malformed supersession graphs, preserve all existing fingerprint/reviewer/rights/contradiction safeguards, and make no production or publication change.

## Live baseline before work

- PR #2 remained open, draft, mergeable, and unmerged.
- Head was `quality/ci-gate` at `d70e77c97ced8f2eeab3d2cf2112f70b10d3aa6f`.
- Base was `audit/repository-baseline`.
- No branch or commit already implemented supersession / re-review lineage.
- The prior repository progress record explicitly named this task as next.
- There were zero real evidence packets, rights decisions, or editorial decisions, so the truthful baseline had to remain empty.

## Exact repository changes

### Added

1. `scripts/check-siddhar-editorial-lineage.test.mjs`
2. `docs/quality/2026-12-23-siddhar-editorial-lineage.md`

### Updated

3. `config/siddhar-editorial-disposition-governance.json`
4. `docs/content-intake/evidence/editorial/siddhar-editorial-decision-template.json`
5. `scripts/check-siddhar-editorial-disposition.mjs`
6. `scripts/check-siddhar-editorial-disposition.test.mjs`
7. `docs/content-intake/evidence/editorial/README.md`
8. `package-lock.json`

The temporary audit-maintenance workflow was deleted after use. No temporary maintenance workflow remains.

## Core lineage contract

Every editorial decision now carries:

```json
{
  "supersedesDecisionId": "NONE"
}
```

Rules:

- the first decision for a packet uses `NONE`;
- a replacement decision names the exact prior `SID-ED-DEC-*` record;
- the predecessor must exist;
- replacement and predecessor must reference the same packet and manifest control;
- replacement date must be strictly later;
- a decision cannot supersede itself;
- lineage cannot branch;
- lineage cannot cycle;
- a packet with editorial history must have exactly one current lineage head;
- superseded records remain in the repository as history;
- only the current lineage head is reconciled against the current packet, current reviewer authorisation, current rights state, current review roles, current fingerprint, and current readiness;
- a superseded historical record may therefore legitimately have a stale subject fingerprint after a later human re-review;
- stale historical records do not become current approvals;
- structurally malformed historical records still fail validation.

## Thirty quality controls completed

1. Fix the lineage-root sentinel to `NONE`.
2. Require `supersedesDecisionId` on editorial decisions.
3. Accept exactly one initial root decision per packet history.
4. Preserve earlier decisions instead of deleting them.
5. Require replacements to reference a real earlier decision.
6. Reject malformed predecessor IDs.
7. Reject missing predecessor records.
8. Reject self-supersession.
9. Require predecessor and replacement to use the same packet.
10. Require predecessor and replacement to use the same manifest item.
11. Require replacement chronology to move strictly forward.
12. Reject equal decision dates in a replacement edge.
13. Reject backward decision chronology.
14. Reject branching lineage where one decision has multiple direct replacements.
15. Detect two-decision supersession cycles.
16. Detect longer supersession cycles.
17. Reject packet histories with no current lineage head.
18. Reject more than one current lineage head for a packet.
19. Permit independent current histories for distinct controlled packets.
20. Exempt superseded historical decisions from current reviewer-active status while retaining reviewer-ID structure.
21. Continue requiring the current decision reviewer to be active, conflict-cleared, and editorial-authorised.
22. Allow superseded historical decisions to be stale after legitimate re-review.
23. Continue rejecting a stale current lineage head.
24. Require a fresh current replacement decision after the packet changes.
25. Use only the current decision for editorial readiness.
26. Use only the current decision for current fingerprint readiness counts.
27. Report superseded stale fingerprints separately for audit history.
28. Report current/superseded lineage state per manifest item.
29. Preserve the Karuvoorar `CONTRADICTED_DO_NOT_PUBLISH` block across replacements.
30. Keep automatic manifest changes, publication approvals, and production-eligible items hard-coded at zero.

## Regression coverage

A dedicated lineage suite adds **26 tests** covering:

- zero-history baseline;
- one root decision;
- multiple unrelated roots;
- root → replacement;
- inactive historical reviewer;
- unauthorised current reviewer;
- missing predecessor;
- self-supersession;
- invalid predecessor format;
- missing lineage field;
- equal and backward chronology;
- three-decision linear history;
- branching history;
- two- and three-decision cycles;
- cross-packet supersession;
- independent histories on different controlled manifest items;
- stale current head;
- fresh replacement after packet change;
- current-only readiness;
- per-manifest lineage reporting;
- Karuvoorar contradiction preservation;
- structurally invalid historical records;
- governance-root drift;
- zero production/publication promotion.

The full repository suite now contains **270 passing tests** across 21 test files.

## Evidence-driven corrections

### 1. Fixture field-placement error

The first fixture update accidentally inserted `supersedesDecisionId` into a rights decision rather than only the editorial decision. ESLint caught both the undefined identifier and the unused helper parameter.

Correction: the field was removed from rights fixtures and inserted only in editorial decision fixtures.

### 2. Test-environment cloning assumption

The lineage tests initially used global `structuredClone`, which this repository's ESLint environment does not expose as a defined global.

Correction: tests use a JSON-safe clone helper because all fixtures are canonical JSON data.

### 3. Duplicate evidence bytes in independent-history test

The independent-history test initially created two different source paths with identical PDF bytes. The pre-existing evidence-integrity gate correctly rejected the duplicate content.

Correction: fixture PDFs now include packet-specific comment bytes so the independent packets contain genuinely distinct evidence content. Duplicate-evidence protection was not weakened.

### 4. Live dependency advisories

After all validators, lint, type-check, 270 tests, and build passed, npm's current advisory database reported:

- `cross-spawn`: critical/high command and argument injection advisories;
- `parse5`: high denial-of-service advisory;
- `minimatch`: low advisory.

All were transitive and marked fixable.

A temporary, child-branch-only maintenance workflow used npm 11 to run a non-major `npm audit fix`. The resulting security commit changed only `package-lock.json`. The temporary workflow was then deleted.

Final audit:

```json
{
  "info": 0,
  "low": 0,
  "moderate": 0,
  "high": 0,
  "critical": 0,
  "total": 0
}
```

No lint, test, type, security, lineage, evidence, reviewer, rights, or publication safeguard was weakened.

## Final verified implementation head before this evidence record

`88540b5e183fdf60c10fb67b5ea7f23170bfb6e8`

GitHub Actions:

- Quality Gate #368 — run `51355985542` — **SUCCESS**
- CodeQL #262 — run `51355985499` — **SUCCESS**

Quality Gate proof:

```text
21 test files passed
270 tests passed
0 failures
0 errors

public environment policy: PASS
Siddhar evidence manifest: PASS
submission packets: PASS
source-file integrity: PASS
source orphan/coverage: PASS
reviewer governance: PASS
rights provenance: PASS
editorial disposition + fingerprint + lineage: PASS
ESLint: PASS
strict TypeScript: PASS
production build: PASS
dependency audit: PASS
```

### Key run #368 artifacts

- editorial disposition / lineage report — artifact `17672816707` — `sha256:c4811312641a2ba0433fdcd389b665cd0569bba5f1cf573819a88636e7f3e036`
- test evidence — artifact `17671664826` — `sha256:584ab49de29789568a333874cd2c66d47cceee0c997159d79ec44acd600ec14f`
- dependency audit — artifact `17672960737` — `sha256:97474513d870b4f5955991c8a095b6bf7f6fa0b15d8d5bc5da67c7f3e8a383cc`
- production build — artifact `17672592283` — `sha256:b0989dd7df6d0fb3b41840bba3db1212b68777c88a931669235cea40e704146a`
- rights provenance — artifact `17672173141` — `sha256:057a0791874e91051ce37963db4691906c69b5df8172c5d88c55e9d7724eb0b9`

Artifacts use seven-day retention.

## Current truthful lineage state

The machine-readable report records:

```json
{
  "ok": true,
  "manifestItemCount": 24,
  "packetFileCount": 0,
  "rightsDecisionFileCount": 0,
  "editorialDecisionFileCount": 0,
  "validEditorialDecisionCount": 0,
  "lineageRootDecisionCount": 0,
  "supersessionEdgeCount": 0,
  "missingSupersededDecisionCount": 0,
  "selfSupersessionCount": 0,
  "crossSubjectSupersessionCount": 0,
  "supersessionChronologyViolationCount": 0,
  "supersessionBranchCount": 0,
  "supersessionCycleCount": 0,
  "multipleCurrentDecisionCount": 0,
  "packetWithoutCurrentDecisionCount": 0,
  "currentEditorialDecisionCount": 0,
  "supersededEditorialDecisionCount": 0,
  "supersededStaleFingerprintDecisionCount": 0,
  "freshFingerprintDecisionCount": 0,
  "staleFingerprintDecisionCount": 0,
  "invalidFingerprintDecisionCount": 0,
  "noDecisionFingerprintManifestItems": 24,
  "readinessCounts": {
    "NO_PACKET": 24
  },
  "automaticManifestChanges": 0,
  "productionEligibleItems": 0,
  "publicationApprovals": 0
}
```

All 24 controls have `NO_DECISION` lineage because no real packets or editorial decisions exist yet. This is accurate and intentionally not inflated.

`SID-EV-003` Karuvoorar remains `CONTRADICTED_DO_NOT_PUBLISH`.

## Manual work required

1. Obtain the outstanding real primary-source evidence for the P0 controls.
2. Create genuine `SID-SUB-*` packets with committed evidence files, exact SHA-256, MIME, size, repository identity, and page/folio/verse locators.
3. Nominate qualified transcription, transliteration, translation, editorial, and rights reviewers.
4. Keep private identities, contact details, qualifications, signatures, conflicts, correspondence, and legal advice outside GitHub.
5. Complete genuine human reviews and record real dates.
6. Obtain item-level rights evidence / restrictions and create controlled `SID-RGT-DEC-*` records where appropriate.
7. Generate current packet and rights fingerprints before a real editorial decision.
8. For the first decision, record `supersedesDecisionId: "NONE"`.
9. If re-review is required, retain the old decision and create a new decision pointing to the prior current decision.
10. Never edit an old decision merely to make it look current.
11. Keep `SID-EV-003` limited to correction / hold / reject handling while contradicted.
12. Do not promote content into the canonical application merely because the structural gates pass.

No manual coding is required for this batch.

## Blockers

- 0 completed evidence packets
- 0 controlled source files
- 0 registered reviewers
- 0 completed human reviews
- 0 rights decisions
- 0 editorial decisions
- 0 lineage edges
- 24 controls remain `NO_PACKET` / `NO_DECISION`
- production publication remains blocked

## Next verified task

Add a dependency-free **immutable reviewed-subject revision archive gate**.

Supersession now preserves old decision records, and fingerprints prove when an old subject differs from the current packet. However, the packet itself is still a mutable single JSON record. After a legitimate packet edit, the repository retains the old fingerprint but not the exact historical packet JSON that produced it.

The next gate should:

1. create controlled immutable packet-revision records without duplicating source-file bytes;
2. assign stable revision IDs tied to one `SID-SUB-*` packet;
3. store the exact canonical packet JSON or canonical subject snapshot used at sign-off;
4. verify the revision fingerprint equals the editorial decision's recorded packet fingerprint;
5. preserve referenced rights-decision revision identity where applicable;
6. reject revision deletion, duplicate revision IDs, cross-packet revisions, and revision-number regression;
7. require replacement editorial decisions to reference the new reviewed revision;
8. permit historical editorial decisions to reconstruct their exact reviewed subject;
9. report current and historical revision coverage across all 24 controls;
10. preserve every existing reviewer, rights, contradiction, security, publication, and production safeguard.

## Status

30 LINEAGE QUALITY CONTROLS COMPLETE  
26 NEW LINEAGE REGRESSION TESTS  
270 TESTS PASSED / 0 FAILURES / 0 ERRORS  
QUALITY GATE #368 SUCCESS  
CODEQL #262 SUCCESS  
NPM AUDIT: 0 VULNERABILITIES  
24 MANIFEST CONTROLS LINEAGE-REPORTED  
0 CURRENT / 0 SUPERSEDED / 24 NO_DECISION  
0 AUTOMATIC MANIFEST CHANGES / 0 PUBLICATION APPROVALS / 0 PRODUCTION ITEMS
