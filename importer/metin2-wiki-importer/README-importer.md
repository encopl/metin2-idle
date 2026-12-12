# Metin2 Wiki importer (starter)

Python 3.10+, standard library only.

## Run

```bash
python importer.py --sample 10 --output data
python -m unittest discover -s tests -v
```

Configure exact, verified MediaWiki category titles in `categories.json`, for example:

```json
{"monsters": ["Category:Potwory"]}
```

The current importer fetches raw wikitext and revision/category provenance. Template
parameters are retained verbatim in `source_fields`; they are not yet mapped to
canonical semantic fields because template names/parameters must first be audited
against actual pages. Missing values are omitted at this evidence stage; downstream
canonical schemas should map unavailable fields to `null`.

`--sample N` limits a run to N pages. Without categories configured it samples the
main namespace via `allpages`. Category pagination and page batches are handled.

## Important limitations

- This is a tested importer skeleton, not a completed full database import.
- Populate `categories.json` only with category names confirmed on the wiki.
- Add reviewed template adapters for each entity type before treating data as game-ready.
- Drop probabilities, damage and other stats are never inferred from narrative text.
- Keep source text private for processing; publish only fields permitted by the wiki's
  applicable terms/licence and your intended use. Do not copy wiki images; use original art.
- The game-specific `game_balance` layer is intentionally empty and separate.
