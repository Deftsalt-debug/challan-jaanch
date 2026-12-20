/** Only fixed public service destinations are opened. Message content never supplies an href. */
export const OFFICIAL_ECHALLAN_URL = 'https://echallan.parivahan.gov.in/index/check-challan-status';
export const CYBERCRIME_REPORT_URL = 'https://www.cybercrime.gov.in/';
export const CYBERCRIME_SUSPECT_URL = 'https://www.cybercrime.gov.in/home';
export const CHAKSHU_URL = 'https://sancharsaathi.gov.in/sfc/';
export const CERT_IN_ECHALLAN_ADVISORY_URL =
  'https://www.cert-in.org.in/s2cMainServlet?CACODE=CICA-2026-3492&pageid=PUBADV01';
export const officialSafetyUrls = [
  OFFICIAL_ECHALLAN_URL,
  CYBERCRIME_REPORT_URL,
  CYBERCRIME_SUSPECT_URL,
  CHAKSHU_URL,
  CERT_IN_ECHALLAN_ADVISORY_URL,
] as const;
