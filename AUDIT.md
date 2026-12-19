# Challan Jaanch audit

## Baseline at 0dd1b66

Challan Jaanch is an independent English and Hindi tool for comparing traffic notices, inspecting suspicious messages as text, locating payment support and exporting a limited evidence summary. It runs manual checks in the browser. An optional server route can ask OpenAI to read documents. It neither queries the issuing authority about a case nor files or pays anything.

The source inventory covered all 80 tracked files, including the submission kit. I reviewed navigation, extraction, evidence and packet construction, the comparison and message rules, source guidance, browser storage, interface, tests and tooling. Lint, type checking, 53 tests and a production build passed. I inspected the built app in Chromium with fictional data at 320, 375, 810 and 1440 px. A full lockfile audit reported 26 affected packages, including three critical ratings. These are dependency advisories, not evidence that anyone exploited the site.

## Findings

- I reproduced an empty evidence export. After confirming a demo, going back, changing a fact and going forward, the old packet view still allowed a fresh attestation and downloaded a manifest with zero claims. Changing mode also carried consent from a masked packet into a full one. A new case or an older history entry can inherit the previous stage. The page mixes routing, upload lifetimes, consent, assessment, PDF layout and file integrity.
- A visible plate containing only separators passed as a contradiction. The mask displayed every character of a six-character ID around four bullets. Redacted manifests included linkable file hashes and used a filename-derived suffix. Large identifiers can overrun a fixed-height PDF. A download can finish after a reset. The PDF is English-only.
- The upload endpoint relied on Content-Length alone before parsing the entire body. It checked MIME prefixes without verifying decoded length or type and trusted client filenames. Consent existed only in the UI. A malformed provider response could escape validation. An unreadable local file could be described as transmitted. Several tests checked snippets of source text instead of exercising the flow.
- The cutoff for the 45-day illustration used the notification date, 20 January. The [Gazette cover](https://egazette.gov.in/WriteReadData/2026/269493.pdf#page=1) dates publication to **21 January 2026** and the [commencement clause](https://egazette.gov.in/WriteReadData/2026/269493.pdf#page=4) uses publication. The [Ministry’s parliamentary answer](https://sansad.in/getFile/annex/270/AU3764_TntZ75.pdf?source=pqars) explains the window and state-specific process. The calculator can only give an estimate. A notice and its issuing authority take precedence.
- At 375 px the main message-check action was below the first screen, the home page exceeded 3,800 px, and a packet required over 4,600 px of scrolling. The header crowded the brand on narrow screens. Loading the base page contacted Google Fonts. Several panels use rigid dimensions or long blocks of text. A reduced-motion preference did not cover scripted scrolling.
- CI skipped branch pushes. The package scripts use different audit scopes. The repository includes duplicated walkthroughs, an unused large preview and a 66,236,239-byte historical MP4 tied to a unit test. An existing MIT licence covers the code. The original submission and production sources need a stable trail.

## Plan

1. Update the locked runtime and tooling together, verify both clean installs and the built app, and run CI on the branch without publishing a site.
2. Separate case, review and export rules from screen state. Invalidate stale history, consent and in-flight exports. Validate uncertain inputs, screen out empty comparisons, keep both packet modes, and make the clock explicitly indicative.
3. Limit and validate uploads on both sides, sanitize filenames at the service boundary, clarify consent and failure states, and keep real documents out of tests. Check the provider contract with a stub.
4. Give the evidence, message and payment paths a distinct bilingual home, simplify mobile work and improve keyboard, storage and motion behavior. Test actual browser navigation and downloaded files.
5. Keep the original submission at a pinned historical link and retain its source, receipts and testable duration check. Consolidate duplicated setup and architecture notes. Preserve the original purpose and feature set.

## Boundaries and owner review

Use fictional examples only in tests. The optional provider needs a key, a deployment-level access and spending limit, privacy review and representative redacted QA. No real records or paid requests are authorized here. Review [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data/) before enabling it. Disabling retrievable response storage does not promise zero retention. A stated consent flag on an HTTP request cannot authenticate its sender. A file signature is a basic format check and cannot establish that a file is harmless.

Review state procedures, the English and Hindi wording and official destinations before any public release. The project does not verify deadlines, payments, message safety or legal entitlement. Keep the hackathon submission clearly marked as a historical demo. No external filing, payment, publication or production configuration change is part of this branch.
