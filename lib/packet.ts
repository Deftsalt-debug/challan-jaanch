import {
  assessCase,
  canMakePacket,
  deadlineFor,
  formatDate,
  maskIdentifier,
  redactCaseText,
  ruleClockApplies,
  type DemoCase,
} from './cases.ts';
import { pick, t, type Language } from './i18n.ts';
import { OFFICIAL_ECHALLAN_URL } from './scam-shield.ts';
import {
  roleName,
  selectedUploads,
  type FileHashes,
  type TransmissionState,
  type UploadedFiles,
  type UploadKey,
} from './uploads.ts';
import type { Review } from './workflow.ts';

export type PacketMode = 'official' | 'redacted';
export interface EvidenceSources {
  files: UploadedFiles;
  fileHashes: FileHashes;
  transmissionState: TransmissionState;
}
export interface PacketRequest extends EvidenceSources, Review {
  language: Language;
  packetMode: PacketMode;
  attested: boolean;
}

const processing = {
  none: 'local_manual_user_confirmed_browser_workflow',
  application_route_only: 'consented_application_route_attempt_then_manual_user_confirmed_browser_workflow',
  openai_completed: 'consented_openai_extraction_then_user_confirmed_browser_workflow',
  openai_attempted_unconfirmed: 'consented_openai_attempt_then_manual_user_confirmed_browser_workflow',
};

const transmission = {
  none: 'none',
  application_route_only: 'selected_files_sent_to_application_route_after_consent_OpenAI_not_contacted',
  openai_completed:
    'selected_files_sent_to_OpenAI_after_explicit_consent_with_store_false_OpenAI_API_data_controls_apply',
  openai_attempted_unconfirmed: 'transmission_attempted_after_explicit_consent_provider_completion_unconfirmed',
};

export function shownChallanNumber(caseFile: DemoCase, packetMode: PacketMode, language: Language): string {
  if (!caseFile.challanNumber.trim()) return t(language, 'Not confirmed', 'पुष्ट नहीं');
  return packetMode === 'redacted'
    ? caseFile.challanNumber.split(' / ').map(maskIdentifier).join(' / ')
    : caseFile.challanNumber;
}

export function shownPlateValue(caseFile: DemoCase, packetMode: PacketMode): string {
  const plate = caseFile.facts.find((fact) => fact.key === 'rcPlate')?.value.trim() ?? '';
  return !plate || packetMode === 'official' ? plate : maskIdentifier(plate);
}

function sourceRoleName(kind: DemoCase['kind'], key: UploadKey): string {
  if (kind !== 'duplicate-event' || key === 'supporting') return key;
  return key === 'challan' ? 'first_challan' : 'second_challan';
}

/** Re-evaluate evidence when the user exports. No previously rendered result can authorize this. */
export function packetFor(request: PacketRequest, now = new Date()) {
  const { caseFile, confirmed, packetMode, attested, language } = request;
  const assessment = assessCase(caseFile, confirmed);
  if (!attested || !canMakePacket(assessment)) throw new Error('Review and confirm current evidence first.');
  const masked = packetMode === 'redacted';
  const safe = (text: string) => (masked ? redactCaseText(text, caseFile) : text);
  const deadline = ruleClockApplies(caseFile.issueDate, now) ? deadlineFor(caseFile, now) : null;
  return {
    caseId: caseFile.id,
    synthetic: caseFile.synthetic,
    language,
    packetMode,
    generatedAt: now.toISOString(),
    number: shownChallanNumber(caseFile, packetMode, language),
    plate: shownPlateValue(caseFile, packetMode),
    issue: formatDate(caseFile.issueDate, language),
    estimate: deadline
      ? formatDate(deadline.date, language)
      : t(language, 'Check the portal', 'पोर्टल पर जाँचें'),
    duplicate: caseFile.kind === 'duplicate-event',
    claims: assessment.findings.map((finding) => ({
      id: finding.id,
      rule: finding.rule,
      title: pick(language, finding.title),
      statement: { en: safe(finding.neutralClaim.en), hi: safe(finding.neutralClaim.hi) },
      anchors: finding.anchors,
      limits: finding.limitations,
    })),
  };
}
export type Packet = ReturnType<typeof packetFor>;

export function buildManifest(request: PacketRequest) {
  const packet = packetFor(request);
  const { caseFile, transmissionState, fileHashes, files, packetMode } = request;
  const redacted = packetMode === 'redacted';
  return {
    schemaVersion: '1.1',
    packetId: `${packet.caseId}-${Date.parse(packet.generatedAt)}`,
    caseId: packet.caseId,
    mode: redacted ? 'redacted_share' : 'official_handoff',
    comparisonType: packet.duplicate ? 'exact_duplicate_event' : 'registration_and_vehicle_family',
    synthetic: packet.synthetic,
    generatedAt: packet.generatedAt,
    language: packet.language,
    processing: packet.synthetic ? 'deterministic_fixture_in_browser' : processing[transmissionState],
    claims: packet.claims.map((finding) => ({
      id: finding.id,
      findingRule: finding.rule,
      neutralStatement: finding.statement.en,
      neutralStatementHindi: finding.statement.hi,
      evidenceAnchorIds: finding.anchors,
      limitations: finding.limits.map((limitation) => limitation.en),
      limitationsHindi: finding.limits.map((limitation) => limitation.hi),
    })),
    files: packet.synthetic
      ? caseFile.documentNames.map((name) => ({
          path: name,
          sourceRole: 'synthetic_fixture',
          sha256: null,
          integrity: 'not_computed_no_source_bytes',
          included: false,
          purpose: 'Synthetic source reference only',
        }))
      : selectedUploads(files).map(([key, file]) => {
          const sourceRole = sourceRoleName(caseFile.kind, key);
          return {
            path: redacted ? roleName(sourceRole, file.type) : file.name,
            sourceRole,
            included: false,
            sha256: redacted ? null : (fileHashes[key] ?? null),
            integrity: redacted
              ? 'omitted_for_privacy'
              : fileHashes[key]
                ? 'locally_computed_sha256'
                : 'not_computed',
            purpose: 'Citizen-supplied source reference only',
          };
        }),
    privacy: {
      originalUploadsIncluded: false,
      omittedFields: [
        'owner name',
        'address',
        'phone',
        'email',
        'engine number',
        'chassis number',
        'QR payload',
        'EXIF',
      ],
      applicationRetention: 'browser_memory_until_reset',
      upstreamTransmission: transmission[transmissionState],
      telemetry: false,
    },
    legal: {
      legalConclusionMade: false,
      officialSubmissionPerformed: false,
      disclaimer: 'Reports observable conflicts only. Independent of the authorities. No legal advice.',
    },
  };
}

export function buildBrief(packet: Packet): string {
  const { language } = packet;
  return [
    t(
      language,
      'CHALLAN JAANCH · Citizen-prepared evidence summary',
      'चालान जाँच · नागरिक द्वारा तैयार साक्ष्य सारांश',
    ),
    t(
      language,
      'Independent summary. No filing or payment has been made.',
      'स्वतंत्र सारांश। कोई शिकायत दर्ज या भुगतान नहीं किया गया।',
    ),
    packet.synthetic ? t(language, 'Synthetic example', 'नकली उदाहरण') : '',
    packet.packetMode === 'redacted'
      ? t(language, 'Masked identifiers', 'छिपाए गए पहचान नंबर')
      : t(language, 'Full identifiers · private', 'पूरे पहचान नंबर · निजी'),
    `${t(language, 'Challan', 'चालान')} · ${packet.number}`,
    packet.plate && `${t(language, 'Registration', 'पंजीकरण')} · ${packet.plate}`,
    `${t(language, 'Issue date', 'जारी तारीख़')} · ${packet.issue}`,
    ...packet.claims.map(
      (claim, index) =>
        `${index + 1}. ${pick(language, claim.statement)} [${claim.anchors.join(', ')}]\n${claim.limits.map((item) => pick(language, item)).join(' ')}`,
    ),
    `${t(language, 'Rule 167 estimate', 'नियम 167 का अनुमान')} · ${packet.estimate}`,
    packet.duplicate
      ? t(language, 'The estimate covers the first notice only.', 'अनुमान सिर्फ़ पहले चालान के लिए है।')
      : '',
    t(
      language,
      'Confirm the applicable procedure and deadline with the issuing authority.',
      'लागू प्रक्रिया और समय-सीमा जारी करने वाले विभाग से जाँचें।',
    ),
    OFFICIAL_ECHALLAN_URL,
  ]
    .filter(Boolean)
    .join('\n');
}
