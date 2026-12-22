# Contributing

Thanks for wanting to help. This project gets better every time someone corrects a
figure, finds an official source or makes the page easier to use.

You can write in Spanish or English.

## What kind of help is useful

- **Data corrections:** a figure that does not match its official source, or a
  municipality with the wrong name, code or boundary.
- **New official sources:** publications by municipality with clear terms of use
  (see [Data](#data)).
- **Reproducible pipelines:** a script that downloads an official source, stores the
  copy with its SHA-256 and generates the data without internet, like
  `scripts/census` and `scripts/geo`.
- **Accessibility:** keyboard, screen readers, contrast, mobile.
- **Visualization:** improvements to the map or the municipality profile.
- **Code:** bugs, performance, tests.
- **Documentation and text:** making things clearer, without unnecessary jargon.

## Before you start

1. Check whether there is already an issue about it.
2. For large changes, open an issue first and explain the idea.
3. Run the project (see the [README](README.md)) and make sure this passes:

   ```bash
   npm run check
   ```

## Data

Every new or corrected figure has to come with evidence:

| Field | Example |
| --- | --- |
| **Source** | American Community Survey 2020–2024, table B17001 |
| **URL** | Direct link to the publication or file (not the agency's home page) |
| **Agency** | U.S. Census Bureau |
| **Period** | 2020–2024, 5-year estimate |
| **Geographic level** | Municipality or whole island |
| **Terms of use** | Link to the source's license or written terms |
| **Transformation** | What is done with the number: copy it, add, compute a percentage |

"I found it online" or a screenshot of a dashboard is not enough.

Rules:

- **Primary source.** The agency that produces the data, not a newspaper, an
  aggregator or a third-party dashboard.
- **Written terms.** A source is only included if its terms allow showing and
  redistributing the data. Being from the government is not enough. If it is not
  clear, open an issue before writing code.
- **Don't fill gaps.** If the source does not publish the figure for a
  municipality, leave it as `null`. Never put 0 in place of a missing value.
- **Don't change the meaning.** If you simplify a label, the measure has to stay
  the same.
- **Describe, don't grade.** Nothing that says which municipality, government or
  group is "better" or "worse".
- **Register the source.** Every new source gets an entry in
  `data/registry/sources.json` (the schema is in `data/schemas/`), a section in
  `DATA_SOURCES.md` and its terms in `DATA_LICENSES.md`. The tests fail if a
  measure has no source that is ready to publish.

### Correcting a figure

Open an issue with:

1. the municipality and the measure,
2. the figure the site shows,
3. the figure from the official source,
4. the link to that source and the page or table where it appears.

## Code

- Strict TypeScript, React and Tailwind. Follow the style of the file you touch.
- `npm run format` runs Prettier.
- Data rules (rankings, missing data, the publication boundary) go in
  `src/data/pr/`, with tests next to them (`*.test.ts`).
- The text people see on the site is in plain Spanish at `/` and in English at
  `/en/`. Interface strings live in `src/i18n/messages/`, with both languages
  side by side, so add or change them in both. If a technical term is needed,
  explain it in the measure's hint.

## Pull requests

- One topic per PR.
- Explain what changes and why. If it touches data, include the source.
- If something visible changes, add a before and after screenshot.

## Conduct

This project follows a [code of conduct](CODE_OF_CONDUCT.md).
