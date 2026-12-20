# Challan Jaanch audit · 20 December 2026

## Decision

**Ready for a private, manual comparison and demonstration.** The strongest test is a case the app declines. Confirm an unreadable plate, then try a repeat with the same time but a different image ID. Each should explain what is missing, retain access to official next steps and withhold an evidence packet. A successful demo also shows the chain from an original record to an approved export.

**Keep provider-backed public use out of this release.** There is no service-level identity, rate or spending control in the optional endpoint. The tool cannot query the authority, authenticate a sender, determine liability, confirm a refund or establish a binding deadline. Safe manual operation is the release scope.

## Review method

The baseline was [the main branch at 7c153de](https://github.com/Deftsalt-debug/challan-jaanch/commit/7c153dedc58ef350ef8a08e939c5e91122cab339). Its 98 tracked paths cover the app, API, rules, components, tests, lockfile, CI, public assets, documentation, build metadata and historical submission. The [previous audit](https://github.com/Deftsalt-debug/challan-jaanch/blob/7c153dedc58ef350ef8a08e939c5e91122cab339/AUDIT.md) describes a different baseline.

Three independent reviews covered the evidence rules and original requirements, the citizen journey and bilingual guidance, and engineering standards and release readiness. A second review challenged the changes. Reproductions, runtime traces, actual document downloads and negative examples were used to resolve disagreements. No citizen data, messages to authorities, payment, complaint or paid extraction was used.

### Judge’s assessment

| Criterion | Verdict | What would change it |
| --- | --- | --- |
| Utility | A driver can reach a useful check without creating an account in the app. The strongest additions are the local evidence tools and a form-sized draft. | Test comprehension with drivers, especially those using Hindi or reading a paper notice. |
| Strength of evidence | Explicit confirmation, conservative comparisons and traceable claims are persuasive. A matching image cannot decide whether two different offences occurred. | Measure false positives and refusals on a permissioned, redacted and independently labelled set. Fictional tests cannot estimate accuracy. |
| Interaction | Narrow layouts now prioritise the next action and keep source details accessible. Long safety instructions still take space. | Check real keyboards, file pickers, custom text sizes, screen readers and weak-network behaviour on representative devices. |
| Engineering | Independent input, assessment, projection and export checks reduce stale-state risk. The built Worker check found a runtime incompatibility that ordinary route mocks missed. | Monitor actual deploy budgets and dependency support. Test an approved provider in isolation before enabling it. |
| Privacy | Default local processing avoids uploading case data. Masking is partial and does not anonymise documents. | Review the retained context in a masked packet, verify every covered image and define retention and access controls for any service integration. |

## Findings and dispositions

High covers a potentially false case assertion, disclosure, lost recovery step or broken core operation. Medium covers materially impaired use or misleading handoff. Low covers measurable overhead. The list consolidates related defects and includes issues caught while hardening the rebuild. File links point to the current implementation.

### 01 · High · Evidence · A single digit could support a plate discrepancy

With two matching originals, a photograph recorded as “7” could qualify for export. An empty reading marked unclear could block the user entirely.

Common registration shapes, leading zeros, missing spans, possible truncation and unsupported formats are treated separately. Users can acknowledge uncertainty and get a reason to seek clearer evidence.

[Implementation](lib/evidence-input.ts) · [Verification](tests/validation.test.mjs)

### 02 · High · Evidence · Matching fragments could establish a repeated capture

Two equal strings such as “18:07 · CAM-44” could support claims about matching dates and amounts that nobody entered.

The comparison now requires two distinct notice numbers, a meaningful shared capture ID and four explicit fields per event. Dates, time precision, camera codes and amounts are checked separately.

[Implementation](lib/compare-notices.ts) · [Verification](tests/equivalence.test.mjs)

### 03 · High · Evidence · Missing IDs and overlapping vehicle descriptions produced findings

Pasted field labels and phrases such as “No capture ID” could match. A goods vehicle and a three-wheeler may describe the same vehicle.

The engine rejects known absence phrases in both languages and withholds overlapping vehicle-type claims. A separate supported plate finding can still stand.

[Implementation](lib/cases.ts) · [Verification](tests/equivalence.test.mjs)

### 04 · High · Evidence · Edited values looked like original evidence

A duplicate review could echo typed values as if they were a second source. The number and date returned by the document reader could bypass confirmation.

Separate source views keep sample originals and user entries distinct. Confirm any retained notice details. Changing a source, value or comparison invalidates the relevant review.

[Implementation](components/EvidenceWorkbench.tsx) · [Verification](tests/browser/evidence.spec.ts)

### 05 · High · Privacy · Cancelling a transfer could erase its history

After a consented POST, cancelling and continuing manually could produce a misleading “No files were sent” statement.

A pending transfer is recorded at dispatch. Later manual entry cannot erase it. The interface and export distinguish an attempted transfer, a confirmed read and a local-only review.

[Implementation](lib/case-preparation.ts) · [Verification](tests/transfer.test.mjs)

### 06 · High · Reliability · The compiled Worker rejected the reader’s redirect option

A mocked Node request succeeded while the compiled runtime threw before making its provider call.

The Worker handles redirects manually and rejects non-success responses. A real compiled-bundle test intercepts outbound requests and checks a 307 cannot trigger a second call.

[Implementation](app/api/analyze/route.ts) · [Verification](scripts/check-worker.mjs)

### 07 · High · Reliability · Document reading had an excessive memory budget

The previous route could accumulate three 10 MiB documents plus base64 and JSON copies. The provider response could be ambiguous or incomplete.

A bounded stream counts actual bytes. The combined transfer limit is 10 MiB. A single completed seven-field response is validated, with a separate 512 KiB ceiling. Refusals and extra messages fail closed.

[Implementation](lib/extraction/input.ts) · [Verification](tests/extraction.test.mjs)

### 08 · High · Privacy · Masked and full exports could be linked

Masked filenames could keep a case reference. Different plates could also collapse to the same visible number, making the explanation contradictory.

Masked downloads have generic names, omit source values, case dates and hashes, and describe the differing position. Full mode requires fresh approval and includes the original supporting readings.

[Implementation](lib/packet.ts) · [Verification](tests/packet.test.mjs)

### 09 · High · Safety · Incident controls invented actions or lost urgent steps

A permission choice could silently add an installation. Combining an installation with a money loss could remove the payment evidence checklist.

Each of the six exposure choices is independent. The response combines financial, account and device actions, with fixed official links matched to the incident.

[Implementation](lib/scam-shield.ts) · [Verification](tests/guidance.test.mjs)

### 10 · High · Safety · Ordinary payment guidance could delay suspected-fraud action

The warning sat below routine steps. Some plans assumed a receipt existed when the user had selected “no receipt”.

Payment help distinguishes the service and outcome. The urgent exit is visible ahead of the routine checklist and remains in copied guidance.

[Implementation](components/PaymentHelp.tsx) · [Verification](tests/payment-help.test.mjs)

### 11 · High · Safety · A date estimate sounded like a final ruling

A paired case could imply that one calculated date governed both notices. The national ticket tracker pointed to the intake form.

The clock is explicitly indicative, uses Indian civil time and explains the first-notice limitation. New grievances and existing tickets have different destinations.

[Implementation](lib/routes.ts) · [Verification](tests/calendar.test.mjs)

### 12 · High · Reliability · A failed screen download discarded an active review

Interrupting the network before opening help or viewing the result could unmount the entire review. Retrying from the route error returned to an empty home page.

The first comparison loads records, review, results, text and JSON together. A tool that fails stays isolated. A slow dialog can be dismissed and a late result cannot replace the active form. A page retry restores keyboard focus. PDF tools still require their separate modules.

[Implementation](components/deferred.tsx) · [Verification](tests/browser/recovery.spec.ts)

### 13 · Medium · Evidence · A full handoff omitted the basis of a finding

An exported anchor could identify a field without giving its confirmed value. Repeated-capture guidance could describe a mismatch.

Each full-mode evidence reference resolves to a labelled reviewed value. Findings, spoken guidance, PDFs, text and manifests use consistent language about what remains uncertain.

[Implementation](lib/packet.ts) · [Verification](tests/result-wording.test.mjs)

### 14 · Medium · Safety · Real instructions and safety reminders were confused

Bare official hostnames, Hindi punctuation and warnings against sharing could produce contradictory results. Some QR or UPI requests escaped notice.

The checker examines inert text, reports observed warning signs, separates negation from requests and never treats a host as proof of authenticity. User-reported actions remain separate.

[Implementation](lib/scam-shield.ts) · [Verification](tests/rules.test.mjs)

### 15 · Medium · Accessibility · A tap near the bottom of a phone could be lost

A WebKit trace showed that blurring an input moved the sticky action bar over the clarity control before pointer release.

The bar stays in one position. The regression clicks just above it at 320 px and verifies that confirmation becomes available.

[Implementation](app/workspace.css) · [Verification](tests/browser/experience.spec.ts)

### 16 · Medium · Accessibility · Back navigation could redirect the first edit

Firefox sometimes restored the last selected field on the next frame as the user began a new edit. The first value stayed unchanged.

Only explicit source links focus a field. Focus is set before paint, and ordinary history navigation cannot replay the prior field selection. Two Firefox regressions passed seven consecutive runs each.

[Implementation](components/screens/Review.tsx) · [Verification](tests/browser/comparison.spec.ts)

### 17 · Medium · Accessibility · Date fields overflowed inside iPhone dialogs

The document width appeared correct, yet a date field extended 29 px beyond its parent. The issue was visible in an iOS Simulator capture.

Apply border-box sizing and a targeted WebKit appearance rule. Check the field edge against its parent as well as the document.

[Implementation](app/globals.css) · [Verification](tests/browser/session.ts)

### 18 · Medium · Evidence · Pasting a separator could move an amount into another field

Entering “500 · 400” could rewrite the adjacent camera code. Repeated labels also made the two notices hard to distinguish with assistive technology.

Preserve invalid draft text in its own control, explain the correction and block confirmation. Descriptions connect fields to the first or second notice in both languages.

[Implementation](lib/evidence-input.ts) · [Verification](tests/browser/evidence.spec.ts)

### 19 · Medium · Privacy · A downloaded masked copy could be confused with the selected original

Creating a PNG did not establish which version a subsequent reader would receive. Switching record roles could also reuse an inappropriate second file.

The original stays selected until explicit replacement. The browser requires fresh consent, clears incompatible references and warns users to inspect a flattened single page.

[Implementation](components/PhotoMask.tsx) · [Verification](tests/browser/files.spec.ts)

### 20 · Medium · Reliability · Thumbnails could bypass the editor’s image limits

The editor checked pixel dimensions before decoding. The reference picker could first hand an oversized compressed image to the browser.

Read the PNG or JPEG header before creating an image URL. Decline unsupported dimensions, remove unusable zoom actions, release the superseded preview URL and keep manual review available.

[Implementation](components/LocalImage.tsx) · [Verification](tests/browser/files.spec.ts)

### 21 · Medium · Accessibility · Narrow screens buried actions and cut off text

The 375 px baseline result was 3,904 px tall. The home probe counted nine undersized targets. A Hindi copy fallback could start outside the viewport.

The rebuilt shell gives each task a clear entry. Progressive detail, a review progress control and focused fallback text keep the primary task accessible in both languages.

[Implementation](components/Shell.tsx) · [Verification](tests/browser/accessibility.spec.ts)

### 22 · Medium · Reliability · A failed preference write could strand a user

A readable but unwritable storage area could force an old language or theme back into the view. Browser UUID support was also assumed in some flows.

An in-tab preference takes over when writes fail. Local identifiers use browser-provided random values when the UUID helper is absent. Recovery pages use the active language.

[Implementation](lib/preference.ts) · [Verification](tests/browser/citizen.spec.ts)

### 23 · Medium · Reliability · Reader, calendar and document behavior needed runtime evidence

The previous suite covered 16 Chromium scenarios. Node tests could not expose runtime differences or compare the pixels in a masked file.

The expanded suite exercises the built Worker, incident combinations, downloaded files, keyboard paths and three browser engines. CI runs Node 22 and 24 with a separate pinned video check.

[Implementation](.github/workflows/verify.yml) · [Verification](tests/browser/local-tools.spec.ts)

### 24 · Medium · Accessibility · Larger text pushed stages out of reach

At a 320 px viewport with 200% text, the progress row extended 211 px beyond the screen. On some wider layouts only part of the registration was visible beside its confirmation button.

The progress list and fields respond to the space available at the current text size. The controls reflow, and the comparison button can move into the document. Added tests at 150% and 200% in both languages.

[Implementation](app/workspace.css) · [Verification](tests/browser/recovery.spec.ts)

### 25 · Medium · Reliability · Building the extracted source could drop spacing and font styles

A clean build in a folder without Git metadata passed all ordinary build commands. Its generated CSS lacked utility classes. The entry button touched the preceding record choice.

The stylesheet names the small utility set directly. A browser test measures the gap before the action. The release procedure also compares CSS digests across Git, the packaged Site and the extracted source.

[Implementation](app/globals.css) · [Verification](tests/browser/evidence.spec.ts)

### 26 · Low · Performance · The home screen paid for unused features and fonts

The English landing page loaded three fonts and over 746 kB of JavaScript in the baseline measurement.

Lazy-load the working screens and document tools. Use responsive day and night artwork and a small renamed Hindi switch subset. The report measures decoded bytes separately from network speed.

[Implementation](app/page.tsx) · [Verification](scripts/subset-language.py)

## Verification record

The following results describe local runs on macOS. Use the [README verification commands](README.md#verify) to repeat the repository suites. Review the [interface notes](docs/INTERFACE.md) for the visual method. No hosted CI result is implied.

| Check | Result | Boundary |
| --- | --- | --- |
| Original repository | 90 Node tests and 16 Chromium scenarios passed | The original suite did not catch the evidence, transfer and mobile failures above. |
| Reproducibility | Clean installs on Node 22.23.4 and 24.22.2 passed strict type checking, lint with zero warnings allowed, 177 tests and the production build. Verification also passed locally on Node 26.13. | Keep the lockfile. npm 12 may block build scripts and warn about older dependencies. |
| Compiled API | All 14 checks passed in Miniflare. Seven provider requests were intercepted, including the redirect case. | No provider account or key was used. The exact combined 10 MiB request succeeded using a stub. One extra byte was rejected. |
| Browser behaviour | 49 scenarios per browser in installed Chrome 159, WebKit 26.6 and Firefox 162. All 147 passed against a compiled keyless preview. | The bundled Firefox build would not start here. The Firefox run used a compatible installed Playwright binary via `BROWSER_EXECUTABLE_PATH`. |
| Generated examples | The [variation tests](tests/variations.test.mjs) exercise 256 registrations and each one-character omission, 128 pairs of notices with disagreements on both sides, all 96 confirmation subsets, and 3,653 civil days. | Changing a field, a mode, a confirmation or a date has a known expected outcome in each generated case. These fixtures cannot establish a real-world error rate. |
| Accessibility | 22 application states in two viewport and theme combinations in each of three engines. No axe violations were returned in these 132 scans. | The suite also uses keyboard interactions. It cannot certify WCAG conformance, screen reader quality or system speech output. |
| Device layouts | 396 English and Hindi checks across widths from 320 to 2,560 px passed. The isolated iPhone 16 Pro simulator passed 26 states using WKWebView on iOS 27.2 at 402 × 778 CSS pixels. | Checked actual field edges, dialog and page overflow. This does not simulate every effect of a soft keyboard, mobile browser chrome or hardware. |
| Larger text | 320 additional measurements at 150% and 200% root font size, in both languages. The 320 px layout that exceeded its width by 211 px now fits. | The browser checks also measure the step row and the displayed sample number. An unusually long user entry can still scroll within its own input. |
| Disconnection | With networking disabled in a dedicated Chrome context after opening the records screen, a fictional manual case reached masked JSON export. Deliberate script interruptions and retry, dismiss and focus checks passed in all three engines. | Opening the app and loading optional features can require a connection. After an interrupted request, a browser may retain a failed module until the tab reloads. Reloading discards the case. |
| Build consistency | A checkout and a copy with no Git metadata generated identical stylesheets. The production client assets in the Site and the independent build match after accounting for the randomly named manifest directory. | Every release should exercise the packed source as well as the repository build. |
| Data combinations | Exercised 64 incident combinations and 20 payment outcomes in each language. Generated 360 local calendar samples and checked dates, exclusive ends and disclosure. | No payment service or calendar account was used. Natural language warnings are heuristics. |
| Downloads | Inspected four fictional full and masked PDFs in English and Hindi. Each fit one A4 page. Browser tests also checked copy fallback, JSON, calendar files, page selection and flattened pixels. | Longer real documents can differ. Rendered Hindi preserves shaping. Use the brief or JSON for selectable text. |
| Supply chain | Both the full and production npm advisory audits returned zero known advisories. All 698 resolved packages used npm registry URLs and integrity fields. The CI actions reference full commit hashes. | Snapshot on the review date. Maintain the dependency review. ESLint 9 and node-domexception are deprecated. Vinext emitted build-time source map and module splitting warnings. |
| Historical material | Verified the original recording against the archive receipt, decoded the 107.5-second MP4 and checked the Swift tools. Thirteen archived JPEGs still carry their historical PNG filenames. | The archived recording predates the redesign. It remains separate from the release screens. |

## Matched page measurements

The same fictional cases were captured from clean local production previews in English light mode. Heights are CSS pixels. The target count measures sampled controls with either dimension under 44 px. These measurements are comparative indicators.

| Screen | 375 px height | 375 px small targets | 1,440 px height | 1,440 px small targets |
| --- | ---: | ---: | ---: | ---: |
| Home | 1,788 → 1,451 | 9 → 0 | 1,389 → 1,106 | 9 → 0 |
| Records | 1,755 → 1,628 | 8 → 0 | 1,377 → 950 | 8 → 0 |
| Review | 2,665 → 1,668 | 7 → 0 | 2,274 → 1,122 | 7 → 0 |
| Findings | 3,904 → 2,787 | 18 → 0 | 2,624 → 1,621 | 19 → 0 |
| Export | 3,587 → 2,737 | 13 → 0 | 2,023 → 1,643 | 14 → 0 |
| Message check | 3,737 → 3,262 | 15 → 0 | 1,961 → 1,947 | 15 → 0 |
| Payment help | 3,227 → 1,692 | 9 → 0 | 2,148 → 1,088 | 9 → 0 |

The 375 px landing screen went from 1,005,515 to 710,685 decoded resource bytes (29.3% less). The 1,440 px version used 801,755 bytes (20.3% less). JavaScript fell from 746,189 to 591,977 bytes in both. Font loading fell from 204,972 to 26,832 bytes. Both versions loaded 14 measured resources. The rebuilt records screen adds 98,514 bytes to load the comparison and text export together. The observed total then stayed at 809,199 bytes through review, findings and packet preview. Responsive artwork is part of the new total. The comparison sums Resource Timing decoded body sizes after loading fonts and images. It excludes the HTML, headers and sign-in layer. It cannot predict live latency or billable transfer.

## Where to look next

1. **Real-world decisions.** Agree on inclusion criteria with a qualified reviewer. Use a permissioned, de-identified evaluation set, label disputed cases independently, and report false claims, refusals and agreement separately for each problem type. Do not infer accuracy from test counts.
2. **Accessibility and comprehension.** Test on real low-memory devices with keyboards, voice control and screen readers, including users who mainly read Hindi. Observe the first manual check, the refusal and the approval step. Test large text, very long filenames and slow connections.
3. **Safety of handoff.** Recheck official destinations and procedures before a public release. The user must independently verify every submission. Never assume that a support ticket pauses a legal process. A masked PNG or packet can retain identifying information.
4. **Optional extraction.** Keep the reader off until authorised. Define retention, authentication, rate limits and cost limits first. Use synthetic provider trials to measure response shape, resource use, latency and field errors. Maintain the local path when the service is unavailable.
5. **Maintenance.** Review lint and bundler upgrades as a tested group. Rerun the browser matrix against the deployed runtime whenever the adapter changes. Keep public build metadata and each Site’s hosting manifest aligned to its destination.

[Architecture and trust boundaries](docs/ARCHITECTURE.md) · [Procedures and prior work](docs/SOURCES.md) · [Interface review](docs/INTERFACE.md) · [Artwork provenance](docs/ARTWORK.md)
