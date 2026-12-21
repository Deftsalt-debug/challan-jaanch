# Challan Jaanch visual system

## Subject

An independent eChallan comparison and message safety tool. A driver can be looking at a phone beside a paper notice, often in a hurry. The first screen starts a check, a fictional example or payment help. The materials are registration plates, challan numbers, camera captures, traffic signals, receipts, issue dates and vehicle records.

The illustrated Mumbai road places the blue car from the fictional record in context. Its last plate digit becomes the point of comparison in the worked example. The art is never presented as camera evidence.

## Voice

Use short verbs. Name the source, the specific difference and what someone can do next. Keep uncertainty visible in English and Hindi. Preserve original IDs and never promise a result from an authority.

## Type and colour

Public Sans Variable carries body text and display. Noto Sans Devanagari Variable is the Hindi face. Local system monospace is used only for data. Both bundled variable faces use the SIL Open Font License. Body text starts at 16 px with 1.55 line spacing. Labels start at 14 px. Large display headings use tighter tracking only in Latin.

White paper #FFFFFF, navy ink #102342, supporting ink #344965, sky #DFF1FF, cobalt action #124CCD and amber marking #FFBF26. Dark mode uses blue-black surfaces, pale blue text and light blue actions. Colour always has a label, shape or text equivalent.

## Layout

    Desktop
    brand          message   payment    services             help   language
    action and demo                       illustrated fictional car
    local tools                           fictional case list
    independent service statement                            theme

    Phone
    brand                 help   language
    message       payment        services
    action and demo
    illustrated car
    tools
    examples

The working screens use a single reading column and a second column for reference material or an action. Collapse the columns at the content breakpoint. Maximum width 1184px with fluid side gutters. Use the 4, 8, 12, 16, 24, 32, 48 and 64px spacing scale. Radius 8–12px on controls. Keep shadows for dialogs and selected controls. Keep sources adjacent to the values they support.

## Interaction

Use short feedback for presses and selection, 230ms for screen changes, 220–250ms for a dialog or drawer and 460ms for the illustration to settle into its frame. Only the illustrated scene changes depth. No automatic motion on evidence or document fields. Honour reduced motion. Keep all controls operable without hover. Close returns focus. The date tool uses an explicit user-selected date and offers a local calendar file. Editing a confirmed value invalidates its confirmation.

## References and boundaries

- [GOV.UK Check answers](https://design-system.service.gov.uk/patterns/check-answers/) shows labelled values beside contextual change actions. Apply this to evidence and direct edits without adopting institutional branding.
- The local Details interaction catalog documents anchored overlays with Escape and focus return. Use native dialogs for help, contact sources and focused tools.
- A three-state fictional dataset comes from the repo. It is useful for testing the limits of the rules. Keep it labelled. Avoid fake metrics, endorsements, decorative numbering, stock cards, gradients on text and government logos.

Original illustration produced with built-in image generation and delivered as responsive AVIF with WebP fallbacks in both themes. See the [artwork notes](docs/ARTWORK.md). No third-party imagery or interface code was copied.

## Finding a field during a comparison

The confirmation count opens a bilingual checklist. It lists field names and confirmation states without repeating registration numbers, dates, or uploaded records. Selecting a field moves focus there. Closing without choosing returns to the count. Keep the linear next-field button for sequential review. No checklist action grants approval or persists case data.
