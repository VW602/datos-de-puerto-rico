# Security

## How to report a vulnerability

**Do not open a public issue.**

Use GitHub's private report: on the repository page, go to
**Security → Report a vulnerability**. Only the maintainer can see the report.
Include:

- what you found and where,
- how to reproduce it,
- what impact you think it has.

I'll try to reply within seven days. When there is a fix, I'll publish it and, if
you want, credit you.

## What is covered

- The code in this repository.
- The data scripts (`scripts/`), which only connect to `www2.census.gov` when
  someone runs `npm run data:census:update` or `npm run data:geo:update`.

## What is not covered

- The agency websites the data comes from. Report those problems to each agency.
- Errors in the figures: that is a data correction (see
  [CONTRIBUTING.md](CONTRIBUTING.md#correcting-a-figure)).

## Notes

- The site has no user accounts, stores no personal data and uses no database.
- Do not commit keys, tokens or `.env` files to the repository. The Census
  pipeline does not need an API key.
