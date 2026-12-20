# Contributing

Use fictional cases and redact screenshots. Keep portal credentials, real notices and API keys out of commits, logs and test artifacts.

For a rule change, cite the dated primary source and jurisdiction in [the source notes](docs/SOURCES.md). Include a positive case and one where the tool should withhold a finding. Keep English and Hindi in step. Check narrow screens, keyboard controls and blocked storage.

The UI uses semantic selectors with a small explicit Tailwind utility list in [globals.css](app/globals.css). When introducing a new utility, include it there so builds from a ZIP and a Git checkout use the same styles. Check the production output.

Run [the verification commands](README.md#verify). Call out any live provider or device checks you skipped. Changes to the historical recording have [separate checks](submission/ARCHIVE.md).
