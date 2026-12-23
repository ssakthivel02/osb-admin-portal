import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { validateSiddharEditorialDisposition } from './check-siddhar-editorial-disposition.mjs';
import {
  SIDDHAR_NO_RIGHTS_DECISION_FINGERPRINT,
  SIDDHAR_SUBJECT_FINGERPRINT_ALGORITHM,
  fingerprintCanonicalJson,
} from './siddhar-subject-fingerprint.mjs';

const roots = [];
const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
const currentReviewer = 'SID-REV-CURR01';
const oldReviewer = 'SID-REV-OLD001';

const contract = {
  schemaVersion: 1,
  packetStatuses: ['DRAFT', 'REJECTED', 'SUBMITTED_FOR_REVIEW'],
  sourceTypes: ['PRIMARY_SOURCE_IMAGE'],
  reviewRoles: ['EDITORIAL', 'TRANSCRIPTION', 'TRANSLATION', 'TRANSLITERATION'],
  reviewStatuses: ['COMPLETE', 'NOT_APPLICABLE', 'PENDING'],
  rightsStatuses: [
    'PERMISSION_GRANTED',
    'PUBLIC_DOMAIN_CLAIM_UNVERIFIED',
    'RESTRICTED',
    'UNRESOLVED',
  ],
  proposedDispositions: [
    'CORRECTION_EVIDENCE_ONLY',
    'HOLD_FOR_REVIEW',
    'REJECT_EVIDENCE',
    'SOURCE_REVIEW_ONLY',
  ],
  allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/tiff'],
  allowedFileExtensions: ['.jpeg', '.jpg', '.pdf', '.png', '.tif', '.tiff'],
  maxFileSizeBytes: 104857600,
};

const editorialGovernance = {
  schemaVersion: 1,
  decisionIdPattern: '^SID-ED-DEC-[0-9]{8}-[0-9]{3}$',
  decisionPathPrefix: 'docs/content-intake/evidence/editorial/decisions/',
  fingerprintAlgorithm: 'SHA256_CANONICAL_JSON_V1',
  fingerprintPattern: '^sha256:[a-f0-9]{64}$',
  noRightsDecisionFingerprint: 'NONE',
  supersessionRootValue: 'NONE',
  finalDispositions: [
    'CORRECTION_EVIDENCE_ONLY',
    'HOLD_FOR_REVIEW',
    'REJECT_EVIDENCE',
    'SOURCE_REVIEW_ONLY',
  ],
  releaseCandidateDispositions: ['SOURCE_REVIEW_ONLY'],
  contradictedManifestStatus: 'CONTRADICTED_DO_NOT_PUBLISH',
  contradictedAllowedDispositions: [
    'CORRECTION_EVIDENCE_ONLY',
    'HOLD_FOR_REVIEW',
    'REJECT_EVIDENCE',
  ],
  requiredReviewRolesByDisposition: {
    CORRECTION_EVIDENCE_ONLY: ['EDITORIAL'],
    HOLD_FOR_REVIEW: ['EDITORIAL'],
    REJECT_EVIDENCE: ['EDITORIAL'],
    SOURCE_REVIEW_ONLY: ['EDITORIAL', 'TRANSCRIPTION', 'TRANSLATION', 'TRANSLITERATION'],
  },
  allowedRightsStatesByDisposition: {
    CORRECTION_EVIDENCE_ONLY: [
      'PERMISSION_GRANTED_REVIEWED',
      'PUBLIC_DOMAIN_UNVERIFIED',
      'RESTRICTED_REVIEWED',
      'UNRESOLVED',
    ],
    HOLD_FOR_REVIEW: [
      'PERMISSION_GRANTED_REVIEWED',
      'PUBLIC_DOMAIN_UNVERIFIED',
      'RESTRICTED_REVIEWED',
      'UNRESOLVED',
    ],
    REJECT_EVIDENCE: [
      'PERMISSION_GRANTED_REVIEWED',
      'PUBLIC_DOMAIN_UNVERIFIED',
      'RESTRICTED_REVIEWED',
      'UNRESOLVED',
    ],
    SOURCE_REVIEW_ONLY: ['PERMISSION_GRANTED_REVIEWED', 'RESTRICTED_REVIEWED'],
  },
  requiredPacketSubmissionStatus: 'SUBMITTED_FOR_REVIEW',
  requiredDeclarations: [
    'contradictionBlockAcknowledged',
    'noAutomaticManifestChange',
    'noProductionApproval',
    'noPublicationClaim',
  ],
  forbiddenDecisionFields: [
    'approvedEditorialStatus',
    'authenticatedStatus',
    'newManifestStatus',
    'productionApproved',
    'productionEligible',
    'productionStatus',
    'publishApproved',
    'releaseApproved',
  ],
};

const reviewerGovernance = {
  schemaVersion: 1,
  reviewerIdPattern: '^SID-REV-[A-Z0-9]{6,24}$',
  attestationPattern: '^SID-REV-ATTEST-[0-9]{8}-[0-9]{3}$',
  unassignedValue: 'UNASSIGNED',
  reviewRoles: ['EDITORIAL', 'TRANSCRIPTION', 'TRANSLATION', 'TRANSLITERATION'],
  approvalRoles: ['EDITORIAL'],
  preparationRoles: ['TRANSCRIPTION', 'TRANSLATION', 'TRANSLITERATION'],
  forbiddenIdentityTerms: [
    'AI REVIEWER',
    'AUTOMATED REVIEWER',
    'CHATGPT',
    'DUMMY',
    'EXAMPLE',
    'GEMINI',
    'PLACEHOLDER',
    'REVIEW BOT',
    'SYNTHETIC',
    'TBD',
    'TEST REVIEWER',
    'TODO',
  ],
  reviewers: [
    {
      reviewerId: currentReviewer,
      publicLabel: 'Current editorial reviewer',
      affiliation: 'Independent editorial panel',
      approvedRoles: ['EDITORIAL'],
      active: true,
      conflictOfInterestDeclared: true,
      attestationReference: 'SID-REV-ATTEST-20260701-001',
      registeredOn: '2026-07-01',
    },
    {
      reviewerId: oldReviewer,
      publicLabel: 'Historical editorial reviewer',
      affiliation: 'Independent editorial panel',
      approvedRoles: ['EDITORIAL'],
      active: false,
      conflictOfInterestDeclared: true,
      attestationReference: 'SID-REV-ATTEST-20260701-002',
      registeredOn: '2026-07-01',
    },
  ],
};

const rightsGovernance = {
  schemaVersion: 1,
  decisionIdPattern: '^SID-RGT-DEC-[0-9]{8}-[0-9]{3}$',
  permissionRecordIdPattern: '^SID-RGT-PERM-[0-9]{8}-[0-9]{3}$',
  decisionPathPrefix: 'docs/content-intake/evidence/rights/decisions/',
  permissionEvidencePathPrefix: 'docs/content-intake/evidence/uploads/rights/',
  authoritativeStatuses: ['PERMISSION_GRANTED', 'RESTRICTED'],
  nonAuthoritativeStatuses: ['PUBLIC_DOMAIN_CLAIM_UNVERIFIED', 'UNRESOLVED'],
  allowedReuseScopes: {
    PERMISSION_GRANTED: [
      'DISPLAY_AND_DISTRIBUTION',
      'DISPLAY_ONLY',
      'INTERNAL_REVIEW_ONLY',
      'NO_REUSE_APPROVED',
    ],
    PUBLIC_DOMAIN_CLAIM_UNVERIFIED: ['NO_REUSE_APPROVED'],
    RESTRICTED: ['INTERNAL_REVIEW_ONLY', 'NO_REUSE_APPROVED'],
    UNRESOLVED: ['NO_REUSE_APPROVED'],
  },
  authorisedReviewerIds: [currentReviewer],
  forbiddenBroadAssertions: [
    'ALL ANCIENT TEXTS ARE PUBLIC DOMAIN',
    'COPYRIGHT FREE',
    'FREE TO USE',
    'NO COPYRIGHT',
    'PUBLIC DOMAIN WORLDWIDE',
    'ROYALTY FREE',
  ],
};

const manifest = {
  schemaVersion: 1,
  productionEligible: false,
  items: [
    {
      id: 'SID-EV-001',
      siddhar: 'Agastiyar',
      itemTitle: 'Source witness',
      priority: 'P0',
      status: 'UNRESOLVED',
      productionEligible: false,
    },
    {
      id: 'SID-EV-002',
      siddhar: 'Karuvoorar',
      itemTitle: 'Contradicted attribution',
      priority: 'P0',
      status: 'CONTRADICTED_DO_NOT_PUBLISH',
      productionEligible: false,
    },
  ],
};

function createRoot() {
  const value = mkdtempSync(join(tmpdir(), 'siddhar-lineage-'));
  roots.push(value);
  return value;
}

function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function writeSource(root, packetId) {
  const path = `docs/content-intake/evidence/uploads/source-${packetId}.pdf`;
  const absolute = join(root, path);
  const content = Buffer.concat([
    pdf,
    Buffer.from(`% packet-fixture:${packetId}\n`),
  ]);
  mkdirSync(dirname(absolute), { recursive: true });
  writeFileSync(absolute, content);
  return {
    path,
    sha256: sha256(content),
    mimeType: 'application/pdf',
    sizeBytes: content.length,
  };
}

function unresolvedRights() {
  return {
    status: 'UNRESOLVED',
    rightsHolder: 'UNRESOLVED',
    basis: 'UNRESOLVED',
    permissionReference: 'UNRESOLVED',
    reuseScope: 'NO_REUSE_APPROVED',
    decisionId: 'UNRESOLVED',
    decisionRecordPath: 'UNRESOLVED',
    rightsReviewerId: 'UNASSIGNED',
    decidedOn: null,
  };
}

function reviews(reviewer = currentReviewer) {
  return {
    EDITORIAL: {
      status: 'COMPLETE',
      reviewer,
      reviewedOn: '2026-07-06',
      notes: 'Editorial review completed against the current packet.',
    },
    TRANSCRIPTION: {
      status: 'NOT_APPLICABLE',
      reviewer: 'UNASSIGNED',
      reviewedOn: null,
      notes: 'Not required for this disposition.',
    },
    TRANSLATION: {
      status: 'NOT_APPLICABLE',
      reviewer: 'UNASSIGNED',
      reviewedOn: null,
      notes: 'Not required for this disposition.',
    },
    TRANSLITERATION: {
      status: 'NOT_APPLICABLE',
      reviewer: 'UNASSIGNED',
      reviewedOn: null,
      notes: 'Not required for this disposition.',
    },
  };
}

function packet({
  root,
  id = 'SID-SUB-20260701-001',
  manifestItemId = 'SID-EV-001',
  manifestStatusObserved = 'UNRESOLVED',
  proposedDisposition = 'HOLD_FOR_REVIEW',
  reviewer = currentReviewer,
  note = 'Current reviewed evidence packet.',
} = {}) {
  return {
    schemaVersion: 1,
    packetId: id,
    manifestItemId,
    manifestStatusObserved,
    submissionStatus: 'SUBMITTED_FOR_REVIEW',
    submittedOn: '2026-07-01',
    productionEligible: false,
    source: {
      type: 'PRIMARY_SOURCE_IMAGE',
      repository: 'Documented Repository',
      recordId: 'REC-001',
      title: 'Documented source witness',
      author: 'Documented Author',
      editor: 'Documented Editor',
      publisher: 'Documented Publisher',
      edition: 'Documented Edition',
      publicationYear: '1900',
      language: 'Tamil',
      script: 'Tamil',
      officialUrl: 'https://example.org/source-record',
      accessedOn: '2026-07-01',
    },
    locator: {
      bundleNumber: '',
      workNumber: '',
      accessionNumber: 'ACC-001',
      folioOrPage: 'p. 1',
      verseOrLine: 'line 1',
      adjacentContextIncluded: true,
    },
    files: [writeSource(root, id)],
    review: reviews(reviewer),
    rights: unresolvedRights(),
    proposedDisposition,
    declarations: {
      noAutomaticStatusPromotion: true,
      noProductionUse: true,
      noMedicalUse: true,
      containsNoSecretsOrPersonalData: true,
    },
    notes: note,
  };
}

function packetFile(value) {
  return {
    path: `docs/content-intake/evidence/submissions/${value.packetId}.json`,
    value,
  };
}

function completedRoles(packetValue) {
  return contract.reviewRoles.filter(
    (role) => packetValue.review[role].status === 'COMPLETE',
  );
}

function decision({
  packetValue,
  id,
  decidedOn,
  supersedesDecisionId = 'NONE',
  reviewerId = currentReviewer,
  finalDisposition = packetValue.proposedDisposition,
  basis = 'Controlled editorial decision recorded after the required review was completed.',
  fingerprintPacket = packetValue,
  overrides = {},
}) {
  return {
    path: `docs/content-intake/evidence/editorial/decisions/${id}.json`,
    value: {
      schemaVersion: 1,
      decisionId: id,
      packetId: packetValue.packetId,
      manifestItemId: packetValue.manifestItemId,
      supersedesDecisionId,
      finalDisposition,
      editorialReviewerId: reviewerId,
      decidedOn,
      subjectFingerprintAlgorithm: SIDDHAR_SUBJECT_FINGERPRINT_ALGORITHM,
      packetFingerprint: fingerprintCanonicalJson(fingerprintPacket),
      rightsDecisionFingerprint: SIDDHAR_NO_RIGHTS_DECISION_FINGERPRINT,
      manifestStatusObserved: fingerprintPacket.manifestStatusObserved,
      packetSubmissionStatusObserved: fingerprintPacket.submissionStatus,
      packetProposedDispositionObserved: fingerprintPacket.proposedDisposition,
      rightsStatusObserved: fingerprintPacket.rights.status,
      rightsDecisionIdObserved: fingerprintPacket.rights.decisionId,
      completedReviewRolesObserved: completedRoles(fingerprintPacket),
      basis,
      declarations: {
        contradictionBlockAcknowledged: true,
        noAutomaticManifestChange: true,
        noProductionApproval: true,
        noPublicationClaim: true,
      },
      ...overrides,
    },
  };
}

function validate({
  root = createRoot(),
  packets = [],
  decisions = [],
  governance = editorialGovernance,
  reviewers = reviewerGovernance,
  manifestValue = manifest,
  today = '2026-07-29',
} = {}) {
  return validateSiddharEditorialDisposition({
    governanceDocument: governance,
    reviewerGovernance: reviewers,
    rightsGovernance,
    manifest: manifestValue,
    packetFiles: packets,
    rightsDecisionFiles: [],
    editorialDecisionFiles: decisions,
    repositoryRootPath: root,
    submissionContract: contract,
    today,
  });
}

afterEach(() => {
  for (const value of roots.splice(0)) {
    rmSync(value, { recursive: true, force: true });
  }
});

describe('Siddhar editorial supersession lineage', () => {
  it('passes the zero-decision baseline', () => {
    const result = validate();

    expect(result.ok).toBe(true);
    expect(result.currentEditorialDecisionCount).toBe(0);
    expect(result.supersededEditorialDecisionCount).toBe(0);
    expect(result.lineageCoverageByManifestItem.every((item) => item.lineageState === 'NO_DECISION')).toBe(true);
  });

  it('accepts one root decision as the only current decision', () => {
    const root = createRoot();
    const value = packet({ root });
    const first = decision({
      packetValue: value,
      id: 'SID-ED-DEC-20260707-001',
      decidedOn: '2026-07-07',
    });
    const result = validate({ root, packets: [packetFile(value)], decisions: [first] });

    expect(result.ok).toBe(true);
    expect(result.lineageRootDecisionCount).toBe(1);
    expect(result.currentEditorialDecisionCount).toBe(1);
    expect(result.supersededEditorialDecisionCount).toBe(0);
  });

  it('rejects two unrelated current roots for the same packet', () => {
    const root = createRoot();
    const value = packet({ root });
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({ packetValue: value, id: 'SID-ED-DEC-20260707-001', decidedOn: '2026-07-07' }),
        decision({ packetValue: value, id: 'SID-ED-DEC-20260708-001', decidedOn: '2026-07-08' }),
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.multipleCurrentDecisionCount).toBe(1);
  });

  it('accepts a replacement that supersedes the root decision', () => {
    const root = createRoot();
    const oldPacket = packet({ root, note: 'Original reviewed packet.' });
    const currentPacket = cloneJson(oldPacket);
    currentPacket.notes = 'Re-reviewed packet after editorial correction.';
    currentPacket.review = reviews(currentReviewer);
    const firstId = 'SID-ED-DEC-20260707-001';
    const result = validate({
      root,
      packets: [packetFile(currentPacket)],
      decisions: [
        decision({
          packetValue: oldPacket,
          fingerprintPacket: oldPacket,
          id: firstId,
          decidedOn: '2026-07-07',
          reviewerId: oldReviewer,
        }),
        decision({
          packetValue: currentPacket,
          id: 'SID-ED-DEC-20260708-001',
          decidedOn: '2026-07-08',
          supersedesDecisionId: firstId,
        }),
      ],
    });

    expect(result.ok).toBe(true);
    expect(result.currentEditorialDecisionCount).toBe(1);
    expect(result.supersededEditorialDecisionCount).toBe(1);
    expect(result.supersededStaleFingerprintDecisionCount).toBe(1);
    expect(result.staleFingerprintDecisionCount).toBe(0);
  });

  it('does not require a superseded historical reviewer to remain active', () => {
    const root = createRoot();
    const oldPacket = packet({ root, reviewer: oldReviewer, note: 'Historical packet.' });
    const currentPacket = cloneJson(oldPacket);
    currentPacket.review = reviews(currentReviewer);
    currentPacket.notes = 'Current packet after re-review.';
    const firstId = 'SID-ED-DEC-20260707-001';
    const result = validate({
      root,
      packets: [packetFile(currentPacket)],
      decisions: [
        decision({
          packetValue: oldPacket,
          fingerprintPacket: oldPacket,
          id: firstId,
          decidedOn: '2026-07-07',
          reviewerId: oldReviewer,
        }),
        decision({
          packetValue: currentPacket,
          id: 'SID-ED-DEC-20260708-001',
          decidedOn: '2026-07-08',
          supersedesDecisionId: firstId,
        }),
      ],
    });

    expect(result.ok).toBe(true);
    expect(result.unauthorisedEditorialReviewerCount).toBe(0);
  });

  it('still requires the current reviewer to be active and authorised', () => {
    const root = createRoot();
    const value = packet({ root, reviewer: oldReviewer });
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({
          packetValue: value,
          id: 'SID-ED-DEC-20260707-001',
          decidedOn: '2026-07-07',
          reviewerId: oldReviewer,
        }),
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.unauthorisedEditorialReviewerCount).toBe(1);
  });

  it('rejects a missing superseded decision', () => {
    const root = createRoot();
    const value = packet({ root });
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({
          packetValue: value,
          id: 'SID-ED-DEC-20260708-001',
          decidedOn: '2026-07-08',
          supersedesDecisionId: 'SID-ED-DEC-20260707-999',
        }),
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.missingSupersededDecisionCount).toBe(1);
  });

  it('rejects self-supersession', () => {
    const root = createRoot();
    const value = packet({ root });
    const id = 'SID-ED-DEC-20260707-001';
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({
          packetValue: value,
          id,
          decidedOn: '2026-07-07',
          supersedesDecisionId: id,
        }),
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.selfSupersessionCount).toBe(1);
  });

  it('rejects an invalid supersedesDecisionId format', () => {
    const root = createRoot();
    const value = packet({ root });
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({
          packetValue: value,
          id: 'SID-ED-DEC-20260707-001',
          decidedOn: '2026-07-07',
          supersedesDecisionId: 'previous',
        }),
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ field: 'supersedesDecisionId' }),
    );
  });

  it('rejects a missing supersedesDecisionId field', () => {
    const root = createRoot();
    const value = packet({ root });
    const first = decision({
      packetValue: value,
      id: 'SID-ED-DEC-20260707-001',
      decidedOn: '2026-07-07',
    });
    delete first.value.supersedesDecisionId;
    const result = validate({ root, packets: [packetFile(value)], decisions: [first] });

    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ field: 'supersedesDecisionId' }),
    );
  });

  it('rejects replacement chronology equal to its parent', () => {
    const root = createRoot();
    const value = packet({ root });
    const firstId = 'SID-ED-DEC-20260707-001';
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({ packetValue: value, id: firstId, decidedOn: '2026-07-07' }),
        decision({
          packetValue: value,
          id: 'SID-ED-DEC-20260707-002',
          decidedOn: '2026-07-07',
          supersedesDecisionId: firstId,
        }),
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.supersessionChronologyViolationCount).toBe(1);
  });

  it('rejects replacement chronology before its parent', () => {
    const root = createRoot();
    const value = packet({ root });
    const firstId = 'SID-ED-DEC-20260708-001';
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({ packetValue: value, id: firstId, decidedOn: '2026-07-08' }),
        decision({
          packetValue: value,
          id: 'SID-ED-DEC-20260707-001',
          decidedOn: '2026-07-07',
          supersedesDecisionId: firstId,
        }),
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.supersessionChronologyViolationCount).toBe(1);
  });

  it('accepts a three-decision linear history with one current head', () => {
    const root = createRoot();
    const value = packet({ root });
    const firstId = 'SID-ED-DEC-20260707-001';
    const secondId = 'SID-ED-DEC-20260708-001';
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({ packetValue: value, id: firstId, decidedOn: '2026-07-07' }),
        decision({
          packetValue: value,
          id: secondId,
          decidedOn: '2026-07-08',
          supersedesDecisionId: firstId,
        }),
        decision({
          packetValue: value,
          id: 'SID-ED-DEC-20260709-001',
          decidedOn: '2026-07-09',
          supersedesDecisionId: secondId,
        }),
      ],
    });

    expect(result.ok).toBe(true);
    expect(result.supersessionEdgeCount).toBe(2);
    expect(result.currentEditorialDecisionCount).toBe(1);
    expect(result.supersededEditorialDecisionCount).toBe(2);
  });

  it('rejects branching supersession history', () => {
    const root = createRoot();
    const value = packet({ root });
    const firstId = 'SID-ED-DEC-20260707-001';
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({ packetValue: value, id: firstId, decidedOn: '2026-07-07' }),
        decision({
          packetValue: value,
          id: 'SID-ED-DEC-20260708-001',
          decidedOn: '2026-07-08',
          supersedesDecisionId: firstId,
        }),
        decision({
          packetValue: value,
          id: 'SID-ED-DEC-20260709-001',
          decidedOn: '2026-07-09',
          supersedesDecisionId: firstId,
        }),
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.supersessionBranchCount).toBe(1);
  });

  it('rejects a two-decision supersession cycle', () => {
    const root = createRoot();
    const value = packet({ root });
    const firstId = 'SID-ED-DEC-20260707-001';
    const secondId = 'SID-ED-DEC-20260708-001';
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({
          packetValue: value,
          id: firstId,
          decidedOn: '2026-07-07',
          supersedesDecisionId: secondId,
        }),
        decision({
          packetValue: value,
          id: secondId,
          decidedOn: '2026-07-08',
          supersedesDecisionId: firstId,
        }),
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.supersessionCycleCount).toBe(2);
    expect(result.packetWithoutCurrentDecisionCount).toBe(1);
  });

  it('rejects a three-decision supersession cycle', () => {
    const root = createRoot();
    const value = packet({ root });
    const a = 'SID-ED-DEC-20260707-001';
    const b = 'SID-ED-DEC-20260708-001';
    const c = 'SID-ED-DEC-20260709-001';
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({ packetValue: value, id: a, decidedOn: '2026-07-07', supersedesDecisionId: c }),
        decision({ packetValue: value, id: b, decidedOn: '2026-07-08', supersedesDecisionId: a }),
        decision({ packetValue: value, id: c, decidedOn: '2026-07-09', supersedesDecisionId: b }),
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.supersessionCycleCount).toBe(3);
  });

  it('rejects superseding a decision from another packet', () => {
    const root = createRoot();
    const firstPacket = packet({ root, id: 'SID-SUB-20260701-001' });
    const secondPacket = packet({ root, id: 'SID-SUB-20260701-002' });
    const firstId = 'SID-ED-DEC-20260707-001';
    const result = validate({
      root,
      packets: [packetFile(firstPacket), packetFile(secondPacket)],
      decisions: [
        decision({ packetValue: firstPacket, id: firstId, decidedOn: '2026-07-07' }),
        decision({
          packetValue: secondPacket,
          id: 'SID-ED-DEC-20260708-001',
          decidedOn: '2026-07-08',
          supersedesDecisionId: firstId,
        }),
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.crossSubjectSupersessionCount).toBe(1);
  });

  it('allows independent current histories for different packets and manifest controls', () => {
    const root = createRoot();
    const firstPacket = packet({ root, id: 'SID-SUB-20260701-001' });
    const secondPacket = packet({
      root,
      id: 'SID-SUB-20260701-002',
      manifestItemId: 'SID-EV-002',
      manifestStatusObserved: 'CONTRADICTED_DO_NOT_PUBLISH',
      proposedDisposition: 'CORRECTION_EVIDENCE_ONLY',
    });
    const result = validate({
      root,
      packets: [packetFile(firstPacket), packetFile(secondPacket)],
      decisions: [
        decision({
          packetValue: firstPacket,
          id: 'SID-ED-DEC-20260707-001',
          decidedOn: '2026-07-07',
        }),
        decision({
          packetValue: secondPacket,
          id: 'SID-ED-DEC-20260707-002',
          decidedOn: '2026-07-07',
          finalDisposition: 'CORRECTION_EVIDENCE_ONLY',
        }),
      ],
    });

    expect(result.ok).toBe(true);
    expect(result.currentEditorialDecisionCount).toBe(2);
    expect(result.multipleCurrentDecisionCount).toBe(0);
  });

  it('rejects a stale current lineage head', () => {
    const root = createRoot();
    const oldPacket = packet({ root, note: 'Signed packet.' });
    const currentPacket = cloneJson(oldPacket);
    currentPacket.notes = 'Changed without replacement decision.';
    const current = decision({
      packetValue: currentPacket,
      fingerprintPacket: oldPacket,
      id: 'SID-ED-DEC-20260707-001',
      decidedOn: '2026-07-07',
    });
    const result = validate({
      root,
      packets: [packetFile(currentPacket)],
      decisions: [current],
    });

    expect(result.ok).toBe(false);
    expect(result.staleFingerprintDecisionCount).toBe(1);
  });

  it('accepts a fresh replacement after the packet changed', () => {
    const root = createRoot();
    const oldPacket = packet({ root, note: 'Signed packet.' });
    const currentPacket = cloneJson(oldPacket);
    currentPacket.notes = 'Changed and re-reviewed packet.';
    const firstId = 'SID-ED-DEC-20260707-001';
    const result = validate({
      root,
      packets: [packetFile(currentPacket)],
      decisions: [
        decision({
          packetValue: oldPacket,
          fingerprintPacket: oldPacket,
          id: firstId,
          decidedOn: '2026-07-07',
        }),
        decision({
          packetValue: currentPacket,
          id: 'SID-ED-DEC-20260708-001',
          decidedOn: '2026-07-08',
          supersedesDecisionId: firstId,
        }),
      ],
    });

    expect(result.ok).toBe(true);
    expect(result.freshFingerprintDecisionCount).toBe(1);
    expect(result.supersededStaleFingerprintDecisionCount).toBe(1);
  });

  it('uses only the current decision for readiness', () => {
    const root = createRoot();
    const value = packet({ root, proposedDisposition: 'HOLD_FOR_REVIEW' });
    const firstId = 'SID-ED-DEC-20260707-001';
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({
          packetValue: value,
          id: firstId,
          decidedOn: '2026-07-07',
          finalDisposition: 'REJECT_EVIDENCE',
        }),
        decision({
          packetValue: value,
          id: 'SID-ED-DEC-20260708-001',
          decidedOn: '2026-07-08',
          supersedesDecisionId: firstId,
          finalDisposition: 'HOLD_FOR_REVIEW',
        }),
      ],
    });

    expect(result.ok).toBe(true);
    expect(result.readinessCounts.HOLD).toBe(1);
    expect(result.readinessCounts.REJECTED).toBeUndefined();
  });

  it('reports current and superseded lineage per manifest item', () => {
    const root = createRoot();
    const value = packet({ root });
    const firstId = 'SID-ED-DEC-20260707-001';
    const currentId = 'SID-ED-DEC-20260708-001';
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({ packetValue: value, id: firstId, decidedOn: '2026-07-07' }),
        decision({
          packetValue: value,
          id: currentId,
          decidedOn: '2026-07-08',
          supersedesDecisionId: firstId,
        }),
      ],
    });

    expect(result.ok).toBe(true);
    expect(result.lineageCoverageByManifestItem).toContainEqual(
      expect.objectContaining({
        manifestItemId: 'SID-EV-001',
        decisionCount: 2,
        currentDecisionCount: 1,
        supersededDecisionCount: 1,
        currentDecisionId: currentId,
        lineageState: 'CURRENT',
      }),
    );
  });

  it('preserves the Karuvoorar contradiction block on a replacement decision', () => {
    const root = createRoot();
    const value = packet({
      root,
      manifestItemId: 'SID-EV-002',
      manifestStatusObserved: 'CONTRADICTED_DO_NOT_PUBLISH',
      proposedDisposition: 'CORRECTION_EVIDENCE_ONLY',
    });
    const firstId = 'SID-ED-DEC-20260707-001';
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({
          packetValue: value,
          id: firstId,
          decidedOn: '2026-07-07',
          finalDisposition: 'CORRECTION_EVIDENCE_ONLY',
        }),
        decision({
          packetValue: value,
          id: 'SID-ED-DEC-20260708-001',
          decidedOn: '2026-07-08',
          supersedesDecisionId: firstId,
          finalDisposition: 'CORRECTION_EVIDENCE_ONLY',
        }),
      ],
    });

    expect(result.ok).toBe(true);
    expect(result.nonProductionReadyManifestItems).toBe(0);
    expect(result.productionEligibleItems).toBe(0);
    expect(result.publicationApprovals).toBe(0);
  });

  it('rejects a structurally invalid superseded historical decision', () => {
    const root = createRoot();
    const value = packet({ root });
    const firstId = 'SID-ED-DEC-20260707-001';
    const historical = decision({
      packetValue: value,
      id: firstId,
      decidedOn: '2026-07-07',
      basis: 'TBD',
    });
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        historical,
        decision({
          packetValue: value,
          id: 'SID-ED-DEC-20260708-001',
          decidedOn: '2026-07-08',
          supersedesDecisionId: firstId,
        }),
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ field: 'basis' }),
    );
  });

  it('rejects governance drift in supersessionRootValue', () => {
    const result = validate({
      governance: { ...editorialGovernance, supersessionRootValue: 'ROOT' },
    });

    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ field: 'supersessionRootValue' }),
    );
  });

  it('never promotes production or publication state through supersession', () => {
    const root = createRoot();
    const value = packet({ root });
    const firstId = 'SID-ED-DEC-20260707-001';
    const result = validate({
      root,
      packets: [packetFile(value)],
      decisions: [
        decision({ packetValue: value, id: firstId, decidedOn: '2026-07-07' }),
        decision({
          packetValue: value,
          id: 'SID-ED-DEC-20260708-001',
          decidedOn: '2026-07-08',
          supersedesDecisionId: firstId,
        }),
      ],
    });

    expect(result.ok).toBe(true);
    expect(result.automaticManifestChanges).toBe(0);
    expect(result.productionEligibleItems).toBe(0);
    expect(result.publicationApprovals).toBe(0);
  });
});
