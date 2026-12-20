# Slop audit · Challan Jaanch

Checked the compiled Worker at 1440 and 375 px on 20 December 2026 IST, with additional widths from 320 to 2560 px. The review used rendered captures, a page probe, the stylesheet scanner, source inspection, keyboard exercises and iPhone Simulator WebKit.

## Verdict

The previous interface packed instructions and nested panels around a useful comparison. The rebuilt interface opens directly on the task, keeps the comparison tied to the original records and gives safety and payment help their own screens. Keep the calm reading order and an explicit way to report uncertainty.

The baseline review identified **P0 3 · P1 4 · P2 1**. All eight were addressed in the checked views. The final static scan flagged two visual patterns for human inspection. The borders group real choices, separate the exported document or identify active controls. The live page does not use a repeated grid of decorative cards. Retain the boundary and focus cues.

For the last release pass, I increased the root text size to 150% and 200% in both languages. The first pass exposed a 211 px progress overflow at 320 px and clipped sample registrations at some wider widths. Container queries now adapt the labels and input layout to the available line length. The repeat run passed 320 enlarged-text samples. Separately, source-only builds exposed missing utilities in directories outside a Git checkout. The explicit utility list in [the stylesheet](../app/globals.css) keeps the rendered spacing consistent.

## Keep

- One fictional registration across both illustrations and the worked example. The home image is decorative context for the example and has a translated description.
- A visible difference in the last character and an uncertain example that withholds a result.
- English and Hindi, all three theme settings, motion preferences, independent official links, local manual entry and separate reader consent.

## Fix, in order

| # | ID | Sev | Where | Original problem | Applied change |
| --- | --- | --- | --- | --- | --- |
| 1 | Q6 | P0 | Plate entry | Leaving an unreadable value blank prevented an honest answer. | Accept an explicit unclear choice and give the reader a practical next step. |
| 2 | Q6 | P0 | Findings | “Ruled out” overstated what was compared. | State the comparison and list limits. A different capture ID has its own explanation. |
| 3 | Q5 | P0 | Header, sources, theme | The 375 px home probe flagged nine small targets. Results had 18. | Enlarge targets, use named controls and expose a single active screen. The same probe returned zero in both views. |
| 4 | L4 | P1 | Working screens | Repeating boxed instructions pushed the end of the result to 3,904 px. | Put the outcome and action first, move detail into disclosures and use simple rows. The result measured 2,787 px. |
| 5 | L15 | P1 | Review | Repeated requirement tags displaced the evidence. | Keep the value, source clarity and confirmation together. Give repeated controls a field-specific description. |
| 6 | L8 | P1 | Examples | Numbering implied a compulsory sequence. | Identify samples by their evidence and outcome. |
| 7 | T3 | P1 | Sources | Internal keys and technical labels were visible. | Use translated labels. Reserve monospaced text for identifiers. |
| 8 | W8 | P2 | Home | Repeated decorative arrows competed with the main action. | Limit indicators to navigation and disclosure. |

## Copy rewrites

| Previous | Current |
| --- | --- |
| Does this challan match your records? | Check your eChallan |
| Due today | Estimated date is today |
| No confirmed mismatch, when two capture identifiers differ | The capture IDs differ. |

## Fix prompts

These are checks to preserve through later design changes.

1. Keep the check, demo and message actions visible at 320 px. Switch to Hindi and check the line breaks again.
2. In a manual case, press a clarity control immediately above the sticky bar while an input is focused. Keep its position stable throughout the click.
3. Open a supported finding and jump to its source. Confirm focus arrives on that input. Editing a different input must keep focus and clear the old confirmation.
4. In the date dialog, measure the right edge of each date field against its parent. Checking document width alone missed an iOS overflow.

## Not checked

Physical device interaction, installed screen readers, external speech services and device-specific calendar import remain unverified. Automated accessibility findings apply only to the tested states. Screen heights describe these sample cases with default font settings and closed disclosures.
