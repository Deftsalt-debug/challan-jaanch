import type { Bilingual } from './i18n.ts';
import { bi } from './i18n.ts';
import type { Outcome } from './cases.ts';

/**
 * What a citizen can actually do next.
 *
 * Finding a contradiction is only half the journey. The harder half is that a
 * disputed challan can sit with the issuing authority, with a virtual court, or
 * in a settlement forum, and each of those is a different destination with a
 * different action — which is exactly the kind of thing a public-service website
 * expects you to already know.
 *
 * This module names those destinations and orders them. It deliberately does not
 * claim to know where a particular challan currently sits, how long a transfer
 * takes, or what any forum will decide. Those vary by state and by the age of the
 * record, and the app has no authorised way to read a real challan's status.
 * Saying so plainly is more useful than a confident guess.
 */

export type RouteStatus = 'act-now' | 'closing' | 'later' | 'alternative';

export interface NextRoute {
  id: string;
  status: RouteStatus;
  /** Government destination. Only official, hard-coded hosts appear here. */
  url: string;
  authority: Bilingual;
  title: Bilingual;
  /** What this route actually is, in plain words. */
  what: Bilingual;
  /** When it applies, stated without inventing a timeline. */
  when: Bilingual;
  /** A secondary official link, where one genuinely exists. */
  secondary?: { url: string; label: Bilingual };
}

export interface RoutePlan {
  lead: Bilingual;
  caution: Bilingual;
  routes: NextRoute[];
}

export const GRIEVANCE_URL = 'https://echallan.parivahan.gov.in/gsticket/';
export const GRIEVANCE_STATUS_URL = 'https://echallan.parivahan.gov.in/gsticket/search';
export const VIRTUAL_COURT_URL = 'https://vcourts.gov.in/virtualcourt/';
export const LOK_ADALAT_URL = 'https://nalsa.gov.in/regular-lok-adalat/';

/** Mirrors the `status` field of `deadlineFor()`. */
export type ClockStatus = 'open' | 'today' | 'passed';

/**
 * Builds the route plan.
 *
 * `outcome` changes only the framing, never the destinations: a citizen with no
 * supported finding still has every one of these routes available for grounds
 * this tool cannot see, and it would be wrong to hide them. What changes is
 * whether the app implies it has given them something to attach.
 */
export function nextRoutes(
  outcome: Outcome,
  deadline: { status: ClockStatus; daysLeft: number } | null,
): RoutePlan {
  const supported = outcome === 'supported';
  // A deadline that could not be calculated is treated as urgent rather than
  // relaxed: not knowing how long is left is a reason to check sooner.
  const urgent = !deadline || deadline.status !== 'open' || deadline.daysLeft <= 7;

  const lead = supported
    ? bi(
        'Describe what the records show and ask the issuer to check it. Nothing has been submitted. Choose the service that currently holds your challan.',
        'रिकॉर्ड में जो दिखता है, उसका विवरण देकर जाँच का अनुरोध कर सकते हैं। अभी कुछ जमा नहीं हुआ है। जिस सेवा पर आपका चालान फ़िलहाल दर्ज है, उसे चुनें।',
      )
    : bi(
        'These checks could not support a packet. That is not the same as the challan being correct. You can still ask the issuing authority to review your concerns.',
        'इन जाँचों के आधार पर पैकेट नहीं बन सकता। इससे चालान सही साबित नहीं होता। आप फिर भी जारी करने वाले विभाग से अपनी आपत्ति की जाँच का अनुरोध कर सकते हैं।',
      );

  const caution = bi(
    'We cannot see live status. Check the notice, any orders and your state’s procedure promptly. Confirm that your objection was formally recorded and save its acknowledgement.',
    'हम चालान की मौजूदा स्थिति नहीं देख सकते। नोटिस, कोई भी आदेश और अपने राज्य की प्रक्रिया जल्द जाँचें। पुष्टि करें कि आपकी आपत्ति औपचारिक रूप से दर्ज हुई है और उसकी पावती सहेजें।',
  );

  const routes: NextRoute[] = [
    {
      id: 'grievance',
      status: urgent ? 'act-now' : 'closing',
      url: GRIEVANCE_URL,
      authority: bi('Ministry of Road Transport and Highways', 'सड़क परिवहन और राजमार्ग मंत्रालय'),
      title: bi('Raise a grievance with the issuer', 'जारी करने वाले विभाग में शिकायत दर्ज करें'),
      what: bi(
        'Open Raise Grievance. Follow the instructions for the issuing department and state. The page may direct you to Delhi Traffic Police or NextGen eChallan.',
        'Raise Grievance (शिकायत दर्ज करें) खोलें। चालान जारी करने वाले विभाग और राज्य के निर्देश देखें। यह पेज आपको दिल्ली यातायात पुलिस या NextGen ई-चालान पर भेज सकता है।',
      ),
      when: bi(
        'For a new objection, check the filing rules and accepted files on that portal. For an existing ticket, return to the service that issued it.',
        'नई आपत्ति के लिए उसी पोर्टल पर प्रक्रिया और मान्य फ़ाइल प्रकार देखें। पहले से टिकट है तो उसकी स्थिति उसी सेवा पर जाँचें जिसने टिकट दिया था।',
      ),
      secondary: {
        url: GRIEVANCE_STATUS_URL,
        label: bi('Track a national eChallan E-Ticket', 'राष्ट्रीय ई-चालान के ई-टिकट की स्थिति देखें'),
      },
    },
    {
      id: 'virtual-court',
      status: 'later',
      url: VIRTUAL_COURT_URL,
      authority: bi('eCourts, Department of Justice', 'ई-कोर्ट्स, न्याय विभाग'),
      title: bi('Check a Virtual Court case', 'वर्चुअल कोर्ट में मामला देखें'),
      what: bi(
        'Choose your state and search by challan or vehicle number. Open View for the options in your case. These may include Pay Fine or Request to Contest.',
        'राज्य चुनें और चालान या वाहन नंबर से मामला खोजें। View (विवरण) में उपलब्ध विकल्प देखें। इनमें Pay Fine (जुर्माना भरें) या Request to Contest (मामला लड़ने का अनुरोध) हो सकते हैं।',
      ),
      when: bi(
        'Use this route when your case is listed there. After a contest request, save the acknowledgement with the assigned court and date. Follow any existing court order promptly.',
        'यह रास्ता तभी चुनें जब आपका मामला वहाँ दर्ज हो। आपत्ति का अनुरोध करने के बाद तय अदालत और तारीख़ वाली पावती सहेजें। अदालत का आदेश मिला हो तो उस पर तुरंत ध्यान दें।',
      ),
    },
    {
      id: 'lok-adalat',
      status: 'alternative',
      url: LOK_ADALAT_URL,
      authority: bi('National Legal Services Authority', 'राष्ट्रीय विधिक सेवा प्राधिकरण'),
      title: bi('Check eligibility for a Lok Adalat', 'लोक अदालत के लिए पात्रता जाँचें'),
      what: bi(
        'A Lok Adalat can help settle eligible cases. Ask the court or local legal services authority whether your matter can be included in an announced session.',
        'लोक अदालत में पात्र मामलों का समझौता हो सकता है। अदालत या स्थानीय विधिक सेवा प्राधिकरण से पूछें कि क्या आपका मामला घोषित सत्र में शामिल हो सकता है।',
      ),
      when: bi(
        'Check the local listing and terms. Keep following the deadlines on your notice or court order while you check.',
        'स्थानीय सूची और शर्तें देखें। इस बीच नोटिस या अदालत के आदेश में दी गई समय-सीमा का पालन करते रहें।',
      ),
    },
  ];

  return { lead, caution, routes };
}

/** Every destination this module can produce, for the boundary test. */
export const officialRouteUrls = [
  GRIEVANCE_URL,
  GRIEVANCE_STATUS_URL,
  VIRTUAL_COURT_URL,
  LOK_ADALAT_URL,
] as const;
