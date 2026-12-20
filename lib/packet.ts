import {
  assessCase,
  canMakePacket,
  deadlineFor,
  formatDate,
  maskIdentifier,
  maskedClaim,
  ruleClockApplies,
  vehicleFamilyLabel,
  type DemoCase,
  type Finding,
} from './cases.ts';
import { isLanguage, pick, t, type Language } from './i18n.ts';
import { OFFICIAL_ECHALLAN_URL } from './safety-links.ts';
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
  synthetic: 'deterministic_fixture_in_browser',
  manual: 'local_manual_user_confirmed_browser_workflow',
  ai: 'consented_openai_extraction_then_user_confirmed_browser_workflow',
};

const transmission = {
  none: 'none',
  application_route_only: 'selected_files_sent_to_application_route_after_consent_OpenAI_not_contacted',
  openai_completed:
    'selected_files_sent_to_OpenAI_after_explicit_consent_with_store_false_OpenAI_API_data_controls_apply',
  openai_attempted_unconfirmed:
    'transmission_attempted_after_explicit_consent_provider_completion_unconfirmed',
};

export function shownChallanNumber(caseFile: DemoCase, packetMode: PacketMode, language: Language): string {
  const numbers =
    caseFile.kind === 'duplicate-event'
      ? ['challanA', 'challanB'].map((key) => caseFile.facts.find((fact) => fact.key === key)?.value.trim())
      : [caseFile.challanNumber.trim()];
  const shown = numbers.map((number) => {
    if (!number) return t(language, 'Not confirmed', 'पुष्ट नहीं');
    return packetMode === 'official' ? number : maskIdentifier(number);
  });
  if (packetMode === 'redacted' && numbers.every(Boolean) && shown[0] === shown[1]) {
    return t(language, 'Both numbers withheld', 'दोनों नंबर छिपाए गए हैं');
  }
  return shown.join(' / ');
}

export function shownPlateValue(caseFile: DemoCase, packetMode: PacketMode): string {
  if (caseFile.kind === 'duplicate-event') return '';
  const plate = caseFile.facts.find((fact) => fact.key === 'rcPlate')?.value.trim() ?? '';
  return !plate || packetMode === 'official' ? plate : maskIdentifier(plate);
}

function findingTitle(finding: Finding, language: Language) {
  switch (finding.rule) {
    case 'REGISTRATION_MARK_CONFLICT':
      return t(language, 'The plate in the photo differs', 'फ़ोटो में नंबर अलग है');
    case 'VEHICLE_FAMILY_CONFLICT':
      return t(language, 'The vehicle types differ', 'वाहन के प्रकार अलग हैं');
    case 'EXACT_DUPLICATE_EVENT':
      return t(language, 'The capture details match', 'घटना के विवरण मेल खाते हैं');
    default:
      return pick(language, finding.title);
  }
}

function sourceRoleName(kind: DemoCase['kind'], key: UploadKey): string {
  if (kind !== 'duplicate-event' || key === 'supporting') return key;
  return key === 'challan' ? 'first_challan' : 'second_challan';
}

type PreviewRequest = Review & Pick<PacketRequest, 'language' | 'packetMode'>;

/** The same evidence and privacy rules apply on screen and at export time. */
export function previewFor(request: PreviewRequest, now = new Date()) {
  const { caseFile, confirmed, packetMode, language } = request;
  if (!isLanguage(language) || (packetMode !== 'redacted' && packetMode !== 'official')) {
    throw new Error('Choose a valid language and packet mode.');
  }
  const assessment = assessCase(caseFile, confirmed, now);
  if (!canMakePacket(assessment)) throw new Error('Review and confirm current evidence first.');
  const masked = packetMode === 'redacted';
  const duplicate = caseFile.kind === 'duplicate-event';
  // A finding may use fewer than all the reviewed fields. Unclear, unrelated
  // and unconfirmed information must never accompany an otherwise valid claim.
  const keys = new Set(assessment.findings.flatMap((finding) => finding.anchors));
  const sourceFacts = masked
    ? []
    : Array.from(keys, (key) => {
        const fact = caseFile.facts.find((item) => item.key === key);
        if (!fact || fact.clarity !== 'clear' || !confirmed.has(key)) {
          throw new Error('Check the current evidence before continuing.');
        }
        return {
          key,
          label: pick(language, fact.label),
          value:
            key === 'photoFamily' || key === 'rcFamily'
              ? vehicleFamilyLabel(fact.value, language)
              : fact.value.trim(),
        };
      });
  // Withholding only the issue date would still expose it via the estimate.
  const deadline = !masked && ruleClockApplies(caseFile.issueDate, now) ? deadlineFor(caseFile, now) : null;
  const hiddenDate = t(language, 'Withheld', 'तारीख़ छिपाई गई');
  return {
    caseId: masked ? 'CJ-MASKED' : caseFile.id,
    synthetic: caseFile.synthetic,
    language,
    packetMode,
    generatedAt: now.toISOString(),
    number: shownChallanNumber(caseFile, packetMode, language),
    hasNumber: duplicate || Boolean(caseFile.challanNumber.trim()),
    plate: shownPlateValue(caseFile, packetMode),
    issue: masked ? hiddenDate : formatDate(caseFile.issueDate, language),
    hasEstimate: Boolean(deadline),
    estimate: masked
      ? hiddenDate
      : deadline
        ? formatDate(deadline.date, language)
        : t(language, 'Check the portal', 'पोर्टल पर जाँचें'),
    duplicate,
    sourceFacts,
    claims: assessment.findings.map((finding) => ({
      id: finding.id,
      rule: finding.rule,
      title: findingTitle(finding, language),
      statement: masked ? maskedClaim(finding, caseFile) : finding.neutralClaim,
      anchors: [...finding.anchors],
      limits: finding.limitations,
    })),
  };
}

/** A saved preview or stale UI state cannot authorize a new export. */
export function packetFor(request: PacketRequest, now = new Date()) {
  if (request.attested !== true) throw new Error('Review and confirm current evidence first.');
  return previewFor(request, now);
}
export type Packet = ReturnType<typeof packetFor>;

export function buildManifest(request: PacketRequest) {
  const packet = packetFor(request);
  const { caseFile, transmissionState, fileHashes, files, packetMode } = request;
  const redacted = packetMode === 'redacted';
  const entryMethod = packet.synthetic ? 'synthetic' : (caseFile.entryMethod ?? 'manual');
  return {
    schemaVersion: '1.2',
    packetId: `${packet.caseId}-${Date.parse(packet.generatedAt)}`,
    caseId: packet.caseId,
    mode: redacted ? 'redacted_share' : 'official_handoff',
    comparisonType: packet.duplicate ? 'exact_duplicate_event' : 'registration_and_vehicle_family',
    synthetic: packet.synthetic,
    generatedAt: packet.generatedAt,
    language: packet.language,
    entryMethod,
    processing: processing[entryMethod],
    ...(!redacted && {
      challanNumber: packet.hasNumber ? packet.number : null,
      issueDate: caseFile.issueDate || null,
      issueDateAppliesTo: caseFile.issueDate ? (packet.duplicate ? 'first_notice' : 'single_notice') : null,
      sourceFacts: packet.sourceFacts,
    }),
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
      ? caseFile.documentNames.map((name, index) => ({
          path: redacted ? `synthetic-source-${index + 1}` : name,
          sourceRole: 'synthetic_fixture',
          sha256: null,
          integrity: 'not_computed_no_source_bytes',
          included: false,
          purpose: t(packet.language, 'Fictional source reference only', 'सिर्फ़ काल्पनिक स्रोत का संदर्भ'),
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
            purpose: t(packet.language, 'Citizen-supplied source reference only', 'सिर्फ़ दिए गए स्रोत का संदर्भ'),
          };
        }),
    privacy: {
      originalUploadsIncluded: false,
      omittedFieldsScope: t(
        packet.language,
        'Dedicated fields only. Original filenames and user-entered values may contain personal details.',
        'यह सूची सिर्फ़ अलग से रखे गए फ़ील्ड की है। मूल फ़ाइल नामों और भरे गए मानों में निजी जानकारी हो सकती है।',
      ),
      omittedFields: [
        'owner name',
        'address',
        'phone',
        'email',
        'engine number',
        'chassis number',
        'QR payload',
        'EXIF',
        ...(redacted ? ['source names', 'file hashes', 'source values', 'issue date'] : []),
      ],
      applicationRetention: 'browser_memory_until_reset',
      upstreamTransmission: transmission[transmissionState],
      telemetry: false,
    },
    legal: {
      legalConclusionMade: false,
      officialSubmissionPerformed: false,
      disclaimer: t(
        packet.language,
        'Reports observed differences and matches only. Independent of the authorities. No legal advice.',
        'सिर्फ़ देखे गए अंतर और मेल का सार। विभाग से स्वतंत्र। यह क़ानूनी सलाह नहीं है।',
      ),
    },
  };
}

export function buildBrief(packet: Packet): string {
  const { language } = packet;
  const masked = packet.packetMode === 'redacted';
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
    packet.synthetic ? t(language, 'Fictional example. Do not submit.', 'काल्पनिक उदाहरण। जमा न करें।') : '',
    masked
      ? t(language, 'Masked identifiers · case dates withheld', 'पहचान नंबर और मामले की तारीख़ें छिपाई गई हैं')
      : t(language, 'Full identifiers · private', 'पूरे पहचान नंबर · निजी'),
    (masked || !packet.duplicate) &&
      `${packet.duplicate ? t(language, 'Challans', 'दोनों चालान') : t(language, 'Challan', 'चालान')} · ${packet.number}`,
    masked && packet.plate && `${t(language, 'Registration', 'पंजीकरण')} · ${packet.plate}`,
    !masked &&
      `${packet.duplicate ? t(language, 'First notice issue date', 'पहला चालान जारी होने की तारीख़') : t(language, 'Issue date', 'जारी तारीख़')} · ${packet.issue}`,
    ...packet.sourceFacts.map(({ label, value }) => `${label} · ${value}`),
    ...packet.claims.flatMap((claim) => [
      `${claim.id} · ${claim.title}`,
      pick(language, claim.statement),
      ...claim.limits.map((item) => pick(language, item)),
    ]),
    packet.hasEstimate && `${t(language, 'Rule 167 estimate', 'नियम 167 का अनुमान')} · ${packet.estimate}`,
    packet.hasEstimate && packet.duplicate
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
