# How the application works

## Runtime

React renders the English and Hindi screens from [the page coordinator](../app/page.tsx). Vinext builds the Next.js App Router tree with Vite. The Cloudflare plugin produces the Worker entry and the Sites plugin carries the project's hosting metadata. [Next configuration](../next.config.ts) sets response headers and the icon redirect. [Vite configuration](../vite.config.ts) connects the build to the Worker and the Site. Local preview runs the built server and assets together.

The header and first screen load immediately. The first comparison downloads [the manual flow](../components/comparison.ts) as a group. A driver with the records screen open can lose connectivity and still enter values, review a finding, copy its brief and create JSON. Grouping these steps increases the cost of opening the first record screen. It avoids interrupting an active review to fetch another screen.

[The loading component](../components/deferred.tsx) shares only imported code. Pending work, failure and retry state belong to one view. A closed view ignores a late completion. A retry returns keyboard focus to the main region or stays inside its dialog. If the browser already reports that it is offline, cold imports wait for the user to reconnect and retry. An interrupted module request may still require a page reload in some browsers. The app warns that reloading clears the case. It never reloads automatically.

Message checks, payment help and optional tools load separately. PDF.js and jsPDF are requested when displaying or preparing a file. A cold PDF download needs network access for the library. The text and JSON alternatives remain available. This is a tab-local session with no persistent offline cache, database, object storage, third-party font requests or notification service. [Recovery tests](../tests/browser/recovery.spec.ts) exercise cancellation, retries, keyboard focus and large text. [Evidence tests](../tests/browser/evidence.spec.ts) exercise the disconnected manual flow.

## Case lifetime

1. [Home](../components/screens/Home.tsx) opens a tool or clones one of three [fictional records](../lib/sample-cases.ts). [Records](../components/screens/Upload.tsx) also supports typing from paper or using local references. Changing comparison type removes the incompatible second file after confirmation where necessary.
2. [Preparation](../lib/case-preparation.ts) validates selected files and attempts local hashes. The optional reader can prefill seven fields in a one-notice comparison. [Manual case construction](../lib/manual-case.ts) starts every decisive reading unreviewed, including fields supplied by the reader.
3. [Review](../components/screens/Review.tsx) displays the entries and original references separately. Missing evidence can be marked unclear. [Review transitions](../lib/workflow.ts) revoke confirmation on edit. [The journey hook](../lib/use-journey.ts) stores a screen name and opaque local session marker in history. Requested results or exports must still pass the current evidence rules.
4. [Input checks](../lib/evidence-input.ts) validate registrations, identifiers and event fields. [The assessment](../lib/cases.ts) returns confirmed differences, a request for more review, an inconclusive result or no supported finding. [Two-notice comparison](../lib/compare-notices.ts) examines both events. [Plate display](../lib/plate-display.ts) aligns characters and constructs masked explanations. Directions and reminders never determine eligibility.
5. [Results](../components/screens/Result.tsx) let the reader return to each supporting field. Only supported findings can reach [the packet](../components/screens/Packet.tsx). [The packet projection](../lib/packet.ts) recomputes eligibility from current data before building a PDF, manifest, brief or [grievance note](../lib/grievance.ts). [Export state](../lib/use-packet.ts) binds approval to the open version and ignores obsolete asynchronous PDF completions.
6. Returning home may keep an unfinished manual case in the same tab. Deleting it starts a new navigation session, drops the app's references and invalidates active work. A reload starts fresh. The application has no saved-case URL. Downloads, clipboard contents, screen captures, browser or OS-managed copies and earlier transmissions are outside its deletion control.

## Reader boundary

| Stage | Behaviour |
| --- | --- |
| Capability | GET `/api/analyze` reports whether a server key is configured. No files are in this request. A configured key does not prove that the provider or chosen model is available. |
| Transfer | On explicit consent, POST carries role-ordered data URLs. [Input checks](../lib/extraction/input.ts) enforce a JSON media type, a bounded streamed body, format prefixes, decoded byte limits and a maximum of three files. File signatures alone cannot establish that a document is valid or safe. |
| Provider | [The Worker route](../app/api/analyze/route.ts) sends a structured request with `store: false`, handles redirects manually and rejects non-success statuses. The body-read and provider timeouts are 25 and 45 seconds. A provider response over 512 KiB fails validation. |
| Result | [The parser](../lib/extraction/provider.ts) accepts a completed assistant message and the [shared seven-field contract](../lib/extraction/fields.ts). Refusals, unexpected keys, extra messages, incomplete results and malformed fields do not reach confirmation. |
| Recovery | The UI distinguishes no transfer, application route only, a possible provider attempt and completed reading. Follow-up manual entry cannot erase a possible earlier transmission. The browser can stop waiting for a result. It cannot retract a request. |

The test suite uses a dummy binding and intercepts the Worker’s outbound service in [the built Worker checks](../scripts/check-worker.mjs). Provider accuracy, retention, availability, hosted limits and billing cannot be inferred from these checks. Use the [OpenAI PDF input guide](https://developers.openai.com/api/docs/guides/file-inputs?api-mode=responses), [Structured Outputs guide](https://developers.openai.com/api/docs/guides/structured-outputs/), [model information](https://developers.openai.com/api/docs/models/gpt-5.6-terra) and [data controls](https://developers.openai.com/api/docs/guides/your-data/) when configuring a separate deployment.

## Local tools

- [Message analysis](../lib/scam-shield.ts) treats the pasted text and the six reported actions separately. It inspects strings without fetching destinations. Only independently maintained service destinations can become links. Changing tools discards the message and incident selections.
- [Payment guidance](../lib/payment-help.ts) maps a provider and outcome to a checklist. A receipt, an account debit and the issuer's status are different observations.
- [Dates](../lib/notice-dates.ts) use Indian civil days. [Calendar generation](../lib/calendar.ts) receives only the selected day, language and time. The event has a random identifier and no case, location, alarm or portal link.
- [PDF previews](../lib/pdf-preview.ts) use a same-origin PDF.js worker. A selected page becomes one bounded image. [Masking](../components/PhotoMask.tsx) draws solid covers in image coordinates, with pointer and numeric controls. [The image helpers](../lib/photo-mask.ts) check dimensions before both preview and editing. The canvas painter creates new pixels. Review the entire output before sharing it.
- [Preferences](../lib/preference.ts) support storage changes and a per-tab fallback when storage is blocked. The guide reads fixed bilingual help with the browser's speech synthesis feature. It can be used as text when no voice is available.

## Maintainer checks

Use the [verification commands](../README.md#verify). If changing a rule, update both languages, an example that passes and a nearby one that must be withheld. For a deployment, check the actual built Worker and the Site manifest. A Node route test alone cannot exercise the host's fetch options. Do not commit provider bindings, example uploads from citizens, browser traces or local build products.
