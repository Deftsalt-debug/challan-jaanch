# Challan Jaanch · चालान जाँच

Compare an Indian eChallan with its photograph and vehicle record, or check two notices for a repeated capture. A separate message checker flags warning signs without opening pasted links. Payment help points to receipt and support options.

![Two fictional vehicles with different final plate digits](public/og-release.png)

## Run locally

Use Node 24 and npm. No account, key or files are needed.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://127.0.0.1:3000). Choose **Try the demo** and compare the final digits. Check each required value, then run the comparison. The blurry photo example shows when the app withholds a finding. Use the header to switch between English and Hindi.

## Know what leaves the tab

- Manual checks and the three examples run locally. Reloading clears the case. Language and theme are the only preferences the app saves.
- Optional AI reading needs a server-side `OPENAI_API_KEY` and separate consent. The browser checks availability before sending the selected files to the server. Only filenames are replaced. File contents still travel to the provider. Use redacted copies. See [provider data controls](https://developers.openai.com/api/docs/guides/your-data/). Protect and rate-limit the route before enabling it publicly.
- The PDF, JSON manifest and brief start with masked identifiers. **Full details** can include sensitive values, original filenames and file hashes. Neither export attaches the original documents. Review every copy before sharing. The Hindi PDF uses rendered lines for shaping. Use the brief or JSON for copyable text.

The tool cannot verify a sender, confirm a payment, establish legal validity, file a grievance or determine your deadline. Check the notice and the [issuing service](https://echallan.parivahan.gov.in/index/check-challan-status).

## Verify

```sh
npm run release:check
npx playwright install --with-deps --only-shell chromium
npm run test:browser
```

`npm run verify` runs lint, strict type checking, unit tests and a Worker build. The release check adds a lockfile audit. Browser tests use the build on loopback with fictional records and stubbed extraction. Run `npm start` for a local preview at [port 4173](http://127.0.0.1:4173).

Playwright runs the four spec files in parallel with up to four workers, capped by available CPU parallelism. For serial debugging or a memory-constrained machine, run `npm run test:browser -- --workers=1`.

CI checks every PR update. On `codex/`, `pr/` and `dependabot/` branches, open a draft PR or use **Run workflow** in Actions for early feedback. Other branches still run on push.

[Audit](AUDIT.md) · [Sources and limits](docs/SOURCES.md) · [Original submission](SUBMISSION.md) · [MIT](LICENSE) · [Font licences](public/font-licenses.txt)
