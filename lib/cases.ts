import { bi, type Bilingual } from './i18n.ts';
import {
  classKeys,
  duplicateKeys,
  plateKeys,
  type Assessment,
  type CaseFact,
  type DemoCase,
  type Finding,
} from './case-types.ts';
import {
  eventProblem,
  factLimit,
  identifierProblem,
  isValidIsoDate,
  possibleOmission,
  readRegistration,
  registrationProblem,
  unsafeText,
} from './evidence-input.ts';
import { indiaDate, indiaDateTime } from './notice-dates.ts';
import { compareNotices } from './compare-notices.ts';
import { VEHICLE_FAMILIES, vehicleFamilyHindi } from './vehicles.ts';

// Public case API. The rules below do not depend on UI state, sample records or the document reader.
export type * from './case-types.ts';
export { cases, cloneCase } from './sample-cases.ts';
export { buildManualCase } from './manual-case.ts';
export { maskIdentifier, redactCaseText, plateComparison, maskedClaim } from './plate-display.ts';
export { VEHICLE_FAMILIES, vehicleFamilyLabel, colourLabel } from './vehicles.ts';
export {
  RULE_167_EFFECTIVE_FROM,
  RULE_167_WINDOW_DAYS,
  indiaDate,
  ruleClockApplies,
  addCalendarDays,
  deadlineFor,
  formatDate,
} from './notice-dates.ts';
export {
  factLimit,
  formatEvent,
  identifierProblem,
  isValidIsoDate,
  normaliseIdentifier,
  normaliseRegistration,
  parseEvent,
  registrationProblem,
  type EventFields,
} from './evidence-input.ts';

/** Acknowledging an unreadable source must never require inventing a value. */
export function factProblem(fact: CaseFact, now = new Date()): Bilingual | null {
  const unsafe = unsafeText(fact.value, factLimit(fact.key));
  if (unsafe) return unsafe;
  if (fact.clarity === 'unclear' && (!classKeys.includes(fact.key) || !fact.value.trim())) return null;
  if (plateKeys.includes(fact.key)) return registrationProblem(fact.value);
  if (fact.key.startsWith('event')) {
    const india = indiaDateTime(now);
    return eventProblem(fact.value, india.slice(0, 10), india.slice(11, 19));
  }
  if (classKeys.includes(fact.key)) {
    return VEHICLE_FAMILIES.some((family) => family === fact.value)
      ? null
      : bi('Choose a listed vehicle type.', 'सूची से वाहन का प्रकार चुनें।');
  }
  if (duplicateKeys.includes(fact.key)) return identifierProblem(fact.value);
  return fact.value.trim() ? null : bi('Enter the value shown in the record.', 'रिकॉर्ड में दिख रहा मान भरें।');
}

function confirmableAt(fact: CaseFact, now: Date): boolean {
  return (fact.clarity === 'clear' || fact.clarity === 'unclear') && !factProblem(fact, now);
}

export function canConfirm(fact: CaseFact): boolean {
  return confirmableAt(fact, new Date());
}

export function canMakePacket(assessment: Assessment): boolean {
  return (
    assessment.outcome === 'supported' &&
    assessment.findings.length > 0 &&
    assessment.findings.every((finding) => finding.packetEligible)
  );
}

export function hasNoticeDetails(file: DemoCase) {
  return (
    !!file.entryMethod && !!(file.issueDate || (file.kind !== 'duplicate-event' && file.challanNumber.trim()))
  );
}

export function invalidNoticeDate(file: DemoCase, now = new Date()): boolean {
  return Boolean(file.issueDate && (!isValidIsoDate(file.issueDate) || file.issueDate > indiaDate(now)));
}

export function noticeProblem(file: DemoCase, now = new Date()): Bilingual | null {
  if (invalidNoticeDate(file, now)) {
    return bi(
      'Check the issue date or leave it blank. It cannot be in the future.',
      'जारी तारीख़ जाँचें या ख़ाली छोड़ें। यह भविष्य की नहीं हो सकती।',
    );
  }
  if (file.kind !== 'duplicate-event' && file.challanNumber.trim() && identifierProblem(file.challanNumber)) {
    return bi(
      'Enter the complete notice number without the field label, or leave it blank.',
      'सिर्फ़ पूरा चालान नंबर भरें, उसका शीर्षक नहीं। चाहें तो ख़ाली छोड़ दें।',
    );
  }
  return null;
}

export function assessCase(caseFile: DemoCase, confirmed: Set<string>, now = new Date()): Assessment {
  const byKey = Object.fromEntries(caseFile.facts.map((fact) => [fact.key, fact]));

  const required = caseFile.kind === 'duplicate-event' ? duplicateKeys : [...plateKeys, ...classKeys];
  if (
    (hasNoticeDetails(caseFile) && (!confirmed.has('notice') || noticeProblem(caseFile, now))) ||
    Object.keys(byKey).length !== caseFile.facts.length ||
    required.some((key) => !byKey[key]?.decisive || !confirmableAt(byKey[key], now) || !confirmed.has(key))
  ) {
    return pendingAssessment(
      bi(
        'Review each decisive value and its source clarity before comparing.',
        'तुलना से पहले हर निर्णायक मान और उसके स्रोत की स्पष्टता जाँचें।',
      ),
    );
  }

  if (caseFile.kind === 'duplicate-event') return compareNotices(byKey, caseFile.issueDate);

  const photoPlate = byKey.photoPlate;
  if (plateKeys.some((key) => byKey[key].clarity !== 'clear' || byKey[key].alternatives?.length)) {
    const alternate = photoPlate.alternatives?.[0]?.value;
    return {
      outcome: 'unable',
      eyebrow: bi('Unable to assess safely', 'सुरक्षित रूप से आकलन संभव नहीं'),
      headline: bi('A plate number is missing or unclear.', 'एक या अधिक नंबर मिले नहीं या साफ़ नहीं हैं।'),
      explanation: bi(
        'A missing or uncertain character could change the result. Check the full number on each original before comparing.',
        'एक भी अक्षर या अंक छूटने या ग़लत पढ़ने से नतीजा बदल सकता है। तुलना से पहले हर मूल रिकॉर्ड में पूरा नंबर जाँचें।',
      ),
      findings: [],
      counterChecks: [
        {
          label: bi('Complete plate readings', 'पूरे पंजीकरण नंबर'),
          result: 'unresolved',
          explanation: bi(
            'Each plate number must be clear on the challan, in the photo and on the vehicle record.',
            'चालान, फ़ोटो और वाहन रिकॉर्ड में पूरा नंबर साफ़ दिखना चाहिए।',
          ),
        },
        ...(alternate
          ? [
              {
                label: bi('Another possible reading', 'दूसरी संभावना'),
                result: 'unresolved' as const,
                explanation: bi(`${alternate} remains plausible.`, `${alternate} अब भी संभव है।`),
              },
            ]
          : []),
      ],
      nextBestEvidence: bi(
        'Review clearer original registration records and the uncropped enforcement photograph.',
        'मूल पंजीकरण रिकॉर्ड की साफ़ प्रति और चालान की पूरी फ़ोटो जाँचें।',
      ),
    };
  }

  const recordPlate = readRegistration(byKey.recordPlate.value);
  const visiblePlate = readRegistration(photoPlate.value);
  const rcPlate = readRegistration(byKey.rcPlate.value);
  if (!recordPlate || !visiblePlate || !rcPlate) {
    return pendingAssessment(bi('Review the registration readings.', 'पंजीकरण नंबरों को फिर से जाँचें।'));
  }
  const plateConflict = visiblePlate.key !== rcPlate.key;
  const readings = [recordPlate, visiblePlate, rcPlate];
  const shortSerial = readings.some((plate) => plate.shortSerial);
  const unconfirmedSerial =
    shortSerial &&
    (plateConflict || recordPlate.key !== rcPlate.key || readings.every((plate) => plate.shortSerial));
  const possibleGap =
    plateConflict &&
    [byKey.recordPlate, byKey.rcPlate].some((fact) => possibleOmission(fact.value, photoPlate.value));
  if (unconfirmedSerial || possibleGap) {
    const explanation = bi(
      'A shorter reading could be missing a letter or digit. Check the complete registration on each source.',
      'छोटे नंबर में कोई अक्षर या अंक छूट सकता है। हर स्रोत पर पूरा पंजीकरण नंबर जाँचें।',
    );
    return {
      outcome: 'unable',
      eyebrow: bi('Check the originals', 'मूल रिकॉर्ड जाँचें'),
      headline: bi('A registration may be incomplete.', 'पंजीकरण नंबर अधूरा हो सकता है।'),
      explanation,
      findings: [],
      counterChecks: [
        { label: bi('Complete registration', 'पूरा पंजीकरण नंबर'), result: 'unresolved', explanation },
      ],
      nextBestEvidence: bi(
        'Check each letter and digit on the original records and photo.',
        'मूल रिकॉर्ड और फ़ोटो में हर अक्षर और अंक जाँचें।',
      ),
    };
  }
  // A class mismatch only means something if the supplied vehicle record
  // belongs to the registration cited by the notice.
  if (recordPlate.key !== rcPlate.key) {
    return {
      outcome: 'unable',
      eyebrow: bi('Check the originals', 'मूल रिकॉर्ड जाँचें'),
      headline: bi('The challan and the vehicle record disagree.', 'चालान और वाहन रिकॉर्ड के नंबर अलग हैं।'),
      explanation: bi(
        'There is no common registration to compare against the photo.',
        'फोटो से मिलाने के लिए दोनों रिकॉर्ड में एक जैसा नंबर नहीं है।',
      ),
      findings: [],
      counterChecks: [
        {
          label: bi('Shared registration', 'एक ही पंजीकरण नंबर'),
          result: 'unresolved',
          explanation: bi(
            'The two records identify different registrations.',
            'दोनों रिकॉर्ड में अलग-अलग पंजीकरण नंबर हैं।',
          ),
        },
      ],
      nextBestEvidence: bi(
        'Check the notice and registration certificate belong together.',
        'जाँचें कि चालान और पंजीकरण प्रमाणपत्र एक ही वाहन के हैं।',
      ),
    };
  }
  const familySourcesClear = classKeys.every(
    (key) =>
      byKey[key].clarity === 'clear' &&
      !byKey[key].alternatives?.length &&
      !['Unknown', 'Other'].includes(byKey[key].value),
  );
  const types = new Set(classKeys.map((key) => byKey[key].value));
  // Wheel count and use describe different properties of the same vehicle.
  const overlappingTypes =
    familySourcesClear &&
    types.has('Goods vehicle') &&
    (types.has('Three-wheeler') || types.has('Two-wheeler'));
  const familyConflict = familySourcesClear && !overlappingTypes && types.size === 2;
  const overlapReason = bi(
    'A vehicle described by its wheel count can also carry goods. These descriptions alone do not show a conflict.',
    'पहियों की संख्या से पहचाना गया वाहन माल भी ढो सकता है। सिर्फ़ इन विवरणों से अंतर साबित नहीं होता।',
  );
  if (!plateConflict && overlappingTypes) {
    return {
      outcome: 'unable',
      eyebrow: bi('Check the originals', 'मूल रिकॉर्ड जाँचें'),
      headline: bi('Both descriptions could fit one vehicle.', 'दोनों विवरण एक ही वाहन के हो सकते हैं।'),
      explanation: overlapReason,
      findings: [],
      counterChecks: [
        {
          label: bi('Comparable vehicle types', 'तुलना योग्य वाहन प्रकार'),
          result: 'unresolved',
          explanation: overlapReason,
        },
      ],
      nextBestEvidence: bi(
        'Look for the wheel count or vehicle type on both original records.',
        'दोनों मूल रिकॉर्ड में पहियों की संख्या या वाहन का प्रकार जाँचें।',
      ),
    };
  }

  // A clear plate contradiction is independently sufficient. Without one, an
  // unreadable vehicle family must produce an abstention rather than the much
  // stronger (and misleading) "No objective ground found" outcome.
  if (!plateConflict && !familySourcesClear) {
    return {
      outcome: 'unable',
      eyebrow: bi('Unable to assess safely', 'सुरक्षित रूप से आकलन संभव नहीं'),
      headline: bi('The vehicle type is hard to identify.', 'वाहन का प्रकार पर्याप्त साफ़ नहीं है।'),
      explanation: bi(
        'The photo and vehicle record must each identify a specific vehicle type. A missing, uncertain or “Other” type cannot establish a match or a difference.',
        'फ़ोटो और वाहन रिकॉर्ड, दोनों में वाहन का प्रकार साफ़ होना चाहिए। प्रकार अज्ञात, अस्पष्ट या “अन्य” होने पर मेल या बेमेल की पुष्टि नहीं हो सकती।',
      ),
      findings: [],
      counterChecks: [
        {
          label: bi('Vehicle type', 'वाहन का प्रकार'),
          result: 'unresolved',
          explanation: bi(
            'Check that you can identify the vehicle type in the original.',
            'जाँचें कि मूल रिकॉर्ड में वाहन का प्रकार साफ़ दिखता है।',
          ),
        },
        {
          label: bi('Plate readings', 'दर्ज किए गए नंबर'),
          result: 'resolved',
          explanation: bi('The confirmed plate readings agree.', 'आपके पुष्ट किए गए नंबर मेल खाते हैं।'),
        },
      ],
      nextBestEvidence: bi(
        'Use the original full-frame enforcement photograph or a clearer vehicle record.',
        'चालान की पूरी मूल फ़ोटो या वाहन रिकॉर्ड की साफ़ प्रति जाँचें।',
      ),
    };
  }

  const findings: Finding[] = [];
  if (plateConflict) {
    findings.push({
      id: 'F-REG-01',
      title: bi('Different number plate', 'पंजीकरण नंबर में विरोधाभास'),
      neutralClaim: bi(
        `The challan (${byKey.recordPlate.value.trim()}) and vehicle record (${byKey.rcPlate.value.trim()}) agree. The photo shows ${photoPlate.value.trim()}.`,
        `चालान (${byKey.recordPlate.value.trim()}) और वाहन रिकॉर्ड (${byKey.rcPlate.value.trim()}) के नंबर मेल खाते हैं। फ़ोटो में ${photoPlate.value.trim()} दिखता है।`,
      ),
      rule: 'REGISTRATION_MARK_CONFLICT',
      anchors: [...plateKeys],
      limitations: [
        bi(
          'Only the issuer can check why the numbers differ.',
          'नंबर अलग होने का कारण जारी करने वाला विभाग ही जाँच सकता है।',
        ),
      ],
      packetEligible: true,
    });
  }
  if (familyConflict) {
    findings.push({
      id: 'F-CLASS-01',
      title: bi('Different vehicle type', 'वाहन के प्रकार में विरोधाभास'),
      neutralClaim: bi(
        `The photo shows a ${byKey.photoFamily.value.toLowerCase()}. The vehicle record lists a ${byKey.rcFamily.value.toLowerCase()}.`,
        `कार्रवाई-फोटो में ${vehicleFamilyHindi(byKey.photoFamily.value)} दिखता है, जबकि दिए गए वाहन रिकॉर्ड में ${vehicleFamilyHindi(byKey.rcFamily.value)} लिखा है।`,
      ),
      rule: 'VEHICLE_FAMILY_CONFLICT',
      anchors: ['recordPlate', 'rcPlate', ...classKeys],
      limitations: [
        bi(
          'The comparison covers vehicle type only. It cannot identify a specific model.',
          'तुलना केवल वाहन के प्रकार की है। इससे किसी मॉडल की पहचान नहीं होती।',
        ),
      ],
      packetEligible: true,
    });
  }

  if (!findings.length) return noGroundAssessment();
  return {
    outcome: 'supported',
    eyebrow: bi('Objective ground found', 'वस्तुनिष्ठ आधार मिला'),
    headline:
      findings.length > 1
        ? bi('The registration and vehicle type both differ.', 'पंजीकरण नंबर और वाहन का प्रकार दोनों अलग हैं।')
        : plateConflict
          ? bi('The registration in the photo differs.', 'फ़ोटो में पंजीकरण नंबर अलग है।')
          : bi('The vehicle types differ.', 'वाहन के प्रकार अलग हैं।'),
    explanation: bi(
      'You can ask the issuer to review these differences. Only the authority can decide whether to change the challan.',
      'आप विभाग से इन अंतरों की जाँच का अनुरोध कर सकते हैं। चालान में बदलाव का फ़ैसला केवल संबंधित अधिकारी कर सकते हैं।',
    ),
    findings,
    counterChecks: [
      plateConflict
        ? {
            label: bi('Number plate readings', 'दर्ज किए गए नंबरों की तुलना'),
            result: 'resolved',
            explanation: bi(
              'You marked the plate as clear and confirmed it against the photograph.',
              'दिख रहे नंबर को तभी साफ़ माना गया जब नागरिक ने उसे दिए गए स्रोत से मिलाकर पुष्ट किया।',
            ),
          }
        : {
            label: bi('Plate readings', 'दर्ज किए गए नंबर'),
            result: 'resolved',
            explanation: bi('The confirmed plate readings agree.', 'आपके पुष्ट किए गए नंबर मेल खाते हैं।'),
          },
      familyConflict
        ? {
            label: bi('Vehicle types', 'वाहन के प्रकार'),
            result: 'resolved',
            explanation: bi(
              `The confirmed vehicle types — ${byKey.photoFamily.value} and ${byKey.rcFamily.value} — are different.`,
              `पुष्ट वाहन प्रकार — ${vehicleFamilyHindi(byKey.photoFamily.value)} और ${vehicleFamilyHindi(byKey.rcFamily.value)} — अलग हैं।`,
            ),
          }
        : {
            label: bi('Vehicle types', 'वाहन के प्रकार'),
            result: familySourcesClear && !overlappingTypes ? 'resolved' : 'unresolved',
            explanation: overlappingTypes
              ? overlapReason
              : familySourcesClear
                ? bi('The two vehicle types agree.', 'दोनों वाहन प्रकार मेल खाते हैं।')
                : bi(
                    'The vehicle type was unclear in at least one source. Only the plate readings support this finding.',
                    'कम से कम एक स्रोत में वाहन का प्रकार स्पष्ट नहीं था। यह नतीजा सिर्फ़ नंबरों की तुलना पर आधारित है।',
                  ),
          },
      {
        label: bi('Vehicle colour and model', 'वाहन का रंग और मॉडल'),
        result: 'not-applicable',
        explanation: bi(
          'Plate and class findings do not rely on colour or specific model data.',
          'नंबर और श्रेणी के निष्कर्ष रंग या मॉडल की जानकारी पर निर्भर नहीं हैं।',
        ),
      },
      {
        label: bi('Reason for the difference', 'अंतर का कारण'),
        result: 'unresolved',
        explanation: bi(
          'These differences alone cannot establish cloning, fraud or a recording error.',
          'उत्पाद विरोधाभास बताता है, पर क्लोनिंग, धोखाधड़ी या विभागीय ग़लती का अनुमान नहीं लगाता।',
        ),
      },
    ],
  };
}

function pendingAssessment(explanation: Bilingual): Assessment {
  return {
    outcome: 'review',
    eyebrow: bi('Confirmation required', 'पुष्टि ज़रूरी'),
    headline: bi('The comparison has not run yet.', 'तुलना अभी चली नहीं है।'),
    explanation,
    findings: [],
    counterChecks: [],
  };
}

function noGroundAssessment(): Assessment {
  return {
    outcome: 'none',
    eyebrow: bi('No confirmed mismatch', 'अंतर नहीं मिला'),
    headline: bi('The plate readings and vehicle types match.', 'दर्ज नंबर और वाहन के प्रकार मेल खाते हैं।'),
    explanation: bi(
      'This comparison covers only the values you confirmed. It cannot establish whether the challan is correct.',
      'तुलना सिर्फ़ आपकी पुष्ट की गई जानकारी की है। इससे चालान के सही होने की पुष्टि नहीं होती।',
    ),
    findings: [],
    counterChecks: [
      {
        label: bi('Plate and vehicle type', 'नंबर और वाहन का प्रकार'),
        result: 'resolved',
        explanation: bi(
          'The three plate readings agree after formatting is accounted for. The vehicle types also match.',
          'लिखावट का अंतर हटाने पर तीनों नंबर मेल खाते हैं। वाहन के प्रकार भी एक जैसे हैं।',
        ),
      },
    ],
  };
}
