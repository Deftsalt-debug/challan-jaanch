# Challan Jaanch · चालान जाँच

An independent English and Hindi tool for checking an Indian traffic notice. Compare a photograph with your registration certificate, compare two camera records, or work out where to follow up on a payment. The message checker looks for warning signs in pasted text without opening its links.

![A blue car with fictional registration ZZ 00 CJ 0001 on an illustrated Indian coastal road](public/og-release.png)

## Run locally

Use Node 24 and npm. The examples and manual tools work without an account, documents or API key.

```sh
npm ci
npm run dev
```

Open [the development server](http://127.0.0.1:3000). Select **Try the demo** and confirm the five sample readings. Look at the last plate digit and the vehicle type, then open a finding to check its sources. Try the unclear photo next. The app must explain what is missing and withhold a packet.

For a production-style local run, use `npm run build` followed by `npm start`. The default [preview port is 4173](http://127.0.0.1:4173). Both preview and build need development dependencies.

## What you can do

| Start here | What to expect |
| --- | --- |
| Check my challan | Enter fields from paper or use local JPG, PNG and PDF references. Confirm clear readings and explicitly mark unknowns. You can change a value and review it again. |
| Two challans | Compare notice numbers and image IDs separately. Check the date, printed time, camera or location code and amount on each. Matching evidence still leaves the question of separate offences to the issuer. |
| Check a message | Paste up to 3,000 characters. Mark only what happened. Read the steps for that combination of exposures. The tool cannot authenticate any sender or destination. |
| Already paid? | Choose the service and the observed outcome. Copy the checklist and return to the original payment service. The app cannot see your payment. |
| Check an issue date | See an indicative Rule 167 date where applicable. Pick your own follow-up day to download a generic all-day calendar entry. Importing it is optional. No calendar is accessed. |
| Hide personal details | Cover areas of a photo or one PDF page. Download a fresh PNG and inspect it. A separate action is required to replace a selected reference with the copy. Keep the originals. |
| Build the packet | Review a supported finding, approve the chosen version, then save an evidence PDF, a JSON manifest or a text brief. Adapt the short note for the grievance form. Nothing is filed. |

**If your connection drops**, keep the tab open. Once the records screen has loaded, manual entry, comparison, the brief and the JSON manifest can work without another screen download. A tool you have not opened yet, including the PDF library, may still need a connection. Try again after reconnecting. Some browsers need a reload after an interrupted download. Reloading clears the case.

Check the notice and [issuing service](https://echallan.parivahan.gov.in/index/check-challan-status) independently. The app cannot decide validity, identify a vehicle owner, file an objection, take payment or confirm a legal deadline. [Sources and limits](docs/SOURCES.md) explains which rules come from public instructions and which are design choices.

## Privacy and file handling

- The app keeps the current case in memory. Going home can leave a draft available in the same tab. **Delete this case** or reload to clear it. The app stores only language and theme preferences in local storage. Browser history holds a random session reference and screen name. Copies you save, import or put on the clipboard remain outside the app.
- A local reference can be up to 10 MiB. The image preview and masking tool accept still JPG and PNG files up to 16 million pixels and 8,192 pixels on either side. PDF previews render a single page at a time. Forms, annotations and complex content may be missing. Always check the original. A covered PNG is a new raster image, so the PDF's other pages and underlying text are absent. Anything left visible can still identify someone.
- **Masked IDs** hides case dates, original filenames, file hashes and full identifiers. The PDF and JSON still record when they were generated. The remaining text can still identify a case. **Full details** can include all of these and the original readings supporting each claim. Neither format embeds the uploaded documents. Hindi PDF lines use rendered text to preserve shaping. Use the brief or JSON when you need selectable text.
- **AI reading is optional and off by default.** An availability check sends no selected files. A configured one-notice reader requires separate consent before sending up to 10 MiB combined through the application server to OpenAI. Generic names replace the source names. Contents can still contain personal data. Cancelling cannot recall a request already sent. Read [the provider's data controls](https://developers.openai.com/api/docs/guides/your-data/) before enabling it.

## Verify

Use a clean checkout without local provider bindings. Worker tests simulate the provider. Browser tests use fictional records and block third-party requests.

```sh
npm run release:check
npm run test:worker
npx playwright install --with-deps chromium webkit firefox
npm run test:browser
PW_ENGINE=webkit npm run test:browser
PW_ENGINE=firefox npm run test:browser
```

`npm run verify` runs ESLint with zero warnings allowed, strict TypeScript, the Node tests and a Worker build. `release:check` adds a full npm advisory audit. `test:worker` runs the compiled bundle under Miniflare with all provider traffic intercepted. Each browser suite starts a keyless preview at port 4383. Run them sequentially. `BROWSER_EXECUTABLE_PATH` can select a compatible installed browser for the chosen engine.

## Build and hosting

The app uses React and a Next.js App Router structure compiled by Vinext and Vite to a Cloudflare Worker. Keep both `next.config.ts` for response policy and `vite.config.ts` for bundling and Site integration. The Worker entry is `dist/server/index.js`. Serving `dist/client` alone leaves out server rendering and the optional route.

The tracked `.openai/hosting.json` identifies the target project. Keep the target's own manifest when moving code. Forks need their own Site identity. No database or object store is needed. Set `NEXT_PUBLIC_SITE_URL` to an absolute origin when building for another address. Server-only reader bindings are documented in [.env.example](.env.example). Never place a key in a browser variable. Gate access and set rate and spending limits before allowing any public provider use. Consent and origin checks alone do not control access.

[Current audit](AUDIT.md) · [Architecture](docs/ARCHITECTURE.md) · [Design](DESIGN.md) · [Original submission](SUBMISSION.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE) · [Font licences](public/font-licenses.txt)
