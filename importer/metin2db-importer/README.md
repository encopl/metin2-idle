# Metin2DB PL importer

Importer reads the public Polish Metin2DB catalogues using a real Chromium browser, discovers detail URLs, visits detail pages, parses visible structured fields, records image URLs and resumes from a local per-record cache.

## Requirements

- Python 3.10+
- Internet access to `db.metin2.forum`
- Chromium installed by Playwright

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\\Scripts\\activate
pip install playwright beautifulsoup4
playwright install chromium
```

## First run: small sample

```bash
python import_metin2db.py --output ../../public/data/metin2db --limit 20 --only mobs items skills maps
```

## Full import

```bash
python import_metin2db.py --output ../../public/data/metin2db
```

## Optional local image mirroring

```bash
python import_metin2db.py --output ../../public/data/metin2db --download-images
```

Image mirroring is deliberately opt-in. Confirm that use/redistribution of each asset is permitted before packaging it into a public game build. Without mirroring, JSON retains source image URLs; external URLs do not guarantee offline availability.

## Resume and refresh

Each detail record is cached in `_cache/`. Re-running the importer skips cached records. Use `--refresh` to re-fetch all discovered detail pages.

## Output

- `mobs.json`
- `items.json`
- `skills.json`
- `maps.json`
- `import_report.json`
- `*_network_json.json` if the site exposes same-origin JSON responses during browser navigation

The importer does not invent missing fields. Missing values are `null`. Counts in the report are actual discovered/saved records, not the catalogue counters printed by the site.

## Important limitations

The site uses client-side JavaScript and its internal API is not assumed or hard-coded. The importer uses rendered links and visible detail pages. If the site changes its pagination or DOM, inspect the saved report and adjust selectors. Run a small sample first and compare several records manually before a full crawl. Keep request delays respectful and do not bypass authentication, access controls, or rate limits.
