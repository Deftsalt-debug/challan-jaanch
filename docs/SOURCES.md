# Sources and limits

The comparison rules check values a person has confirmed. They never query a government system. When changing the rules, record the issuing body, date and scope and add examples where the comparison must stop.

## Comparing duplicate events

On 1 January 2027, Challan Jaanch updated its [record comparison](../lib/cases.ts) for Indian notices. The evidence comes from the two notices the person confirms. Challan Jaanch defines this product rule. It compares the records without deciding whether either notice is valid in a particular jurisdiction.

The notice numbers must differ and the capture identifiers must match. Each event must supply a time, a camera or location, and an amount. The app compares the three values separately and accepts Devanagari digits. Use the same separator for both field boundaries. A grouped amount can look like two numeric fields, so use middle dots or an explicit currency marker to disambiguate a numeric camera. [Examples](../tests/duplicate-event.test.mjs) cover missing fields, conflicting records and complete matches.

A label such as “Camera No.” or “कैमरा नंबर” needs a value. A missing-value marker before or after the label cannot establish a match. The comparison still includes the full identifier, so “Camera No. 17” and “Location 17” differ. A date, time, amount or field heading alone cannot identify a camera. Codes such as “CAM-12:34” and “RS123A” retain their letters and punctuation. Check numeric codes against the notices. The tool cannot tell what an unlabelled number represents.

## Dates

The [Gazette of India](https://egazette.gov.in/WriteReadData/2026/269493.pdf#page=1) published G.S.R. 48(E) on 21 January 2026. See the [commencement clause](https://egazette.gov.in/WriteReadData/2026/269493.pdf#page=4) and the [Ministry’s answer to Rajya Sabha question 3764](https://sansad.in/getFile/annex/270/AU3764_TntZ75.pdf?source=pqars), dated 25 March 2026.

The app illustrates 45 calendar days from the issue date, using Indian civil time. It withholds the estimate for missing, invalid, future and earlier dates. State procedures and individual notices can differ. For a pair of notices the estimate uses only the first. Check each one separately.

## Payment navigation

| Starting point | What to check |
| --- | --- |
| [NextGen eChallan](https://echallan.parivahan.nic.in/) | Receipt services and [pending transactions](https://echallan.parivahan.nic.in/challan/payment-verification) |
| [National eChallan](https://echallan.parivahan.gov.in/) | Issuing portal, current service and any redirection |
| [Virtual Courts FAQ](https://vcourts.gov.in/virtualcourt/faq.php) | Case lookup and receipt reprint |
| [Google Pay help](https://support.google.com/pay/india/answer/16376992) | Support for the in-app bill-payment flow |

The [original research notes](https://github.com/Deftsalt-debug/challan-jaanch/blob/0dd1b668fbb8689f62c50e879c7f67211bbfe6df/docs/PAYMENT_RESEARCH.md) date from 5 September 2026. The legacy portal and Google Pay instructions need a fresh owner check. Never infer settlement from a bank debit or a message.

## Suspicious messages

The app uses fixed links to the [national cybercrime portal](https://www.cybercrime.gov.in/) and [Chakshu](https://sancharsaathi.gov.in/sfc/). Check current reporting options on those services. A domain match cannot identify a sender. The text rules can miss warning signs or flag ordinary wording. Test only with fictional messages.

The current destination lists live in [payment help](../lib/payment-help.ts), [official routes](../lib/routes.ts) and [message checks](../lib/scam-shield.ts). Recheck them before publication.
