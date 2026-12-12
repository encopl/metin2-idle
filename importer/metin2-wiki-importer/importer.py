#!/usr/bin/env python3
"""Conservative MediaWiki importer for the Metin2 PL wiki.

Fetches page metadata + raw wikitext. It deliberately does not infer game stats
from prose; unknown structured fields remain null until a verified parser exists.
"""
from __future__ import annotations
import argparse, hashlib, json, re, sys, time
from urllib.error import HTTPError, URLError
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import quote
from urllib.request import Request, urlopen

API = "https://pl-wiki.metin2.gameforge.com/api.php"
OUT_FILES = ["items", "weapons", "armors", "monsters", "maps", "quests", "skills", "npcs", "drop_tables"]

@dataclass
class WikiClient:
    api: str = API
    delay: float = 0.35
    timeout: int = 30

    def get(self, params: dict[str, Any]) -> dict[str, Any]:
        from urllib.parse import urlencode
        query = urlencode({**params, "format": "json", "formatversion": 2})
        req = Request(f"{self.api}?{query}", headers={"User-Agent": "IdleMMORPGDataImporter/0.2 (respectful research client)"})
        last_error = None
        for attempt in range(6):
            try:
                with urlopen(req, timeout=self.timeout) as response:
                    data = json.loads(response.read().decode("utf-8"))
                if "error" in data:
                    raise RuntimeError(f"MediaWiki API error: {data['error']}")
                time.sleep(self.delay)
                return data
            except HTTPError as exc:
                last_error = exc
                if exc.code not in (408, 425, 429, 500, 502, 503, 504):
                    raise
                retry_after = exc.headers.get("Retry-After")
                wait = float(retry_after) if retry_after and retry_after.isdigit() else min(30.0, 1.5 * (2 ** attempt))
            except (URLError, TimeoutError, json.JSONDecodeError) as exc:
                last_error = exc
                wait = min(30.0, 1.5 * (2 ** attempt))
            if attempt < 5:
                time.sleep(wait)
        raise RuntimeError(f"MediaWiki request failed after retries: {last_error}") from last_error

    def pages_in_category(self, category: str, visited: set[str] | None = None,
                          limit: int | None = None):
        """Recursively walk category subcategories; yield namespace-0 pages only."""
        visited = visited if visited is not None else set()
        category_title = category if ":" in category else f"Kategoria:{category}"
        if category_title in visited:
            return
        visited.add(category_title)
        params = {"action": "query", "list": "categorymembers", "cmtitle": category_title,
                  "cmtype": "page|subcat", "cmlimit": "max"}
        subcategories = []
        yielded = 0
        while True:
            data = self.get(params)
            for page in data.get("query", {}).get("categorymembers", []):
                if page.get("ns") == 14:
                    subcategories.append(page["title"])
                elif page.get("ns", 0) == 0:
                    yield page
                    yielded += 1
                    if limit is not None and yielded >= limit:
                        return
            cont = data.get("continue")
            if not cont:
                break
            params.update(cont)
        for subcategory in subcategories:
            remaining = None if limit is None else limit - yielded
            if remaining is not None and remaining <= 0:
                return
            for page in self.pages_in_category(subcategory, visited, remaining):
                yield page
                yielded += 1
                if limit is not None and yielded >= limit:
                    return

    def all_pages(self, limit: int | None = None):
        params = {"action": "query", "list": "allpages", "apnamespace": 0, "aplimit": "max"}
        count = 0
        while True:
            data = self.get(params)
            for page in data.get("query", {}).get("allpages", []):
                yield page
                count += 1
                if limit and count >= limit: return
            cont = data.get("continue")
            if not cont: break
            params.update(cont)

    def fetch_pages(self, titles: list[str]):
        # MediaWiki limits titles per request; 20 is conservative.
        for start in range(0, len(titles), 5):
            batch = titles[start:start+5]
            data = self.get({"action": "query", "prop": "revisions|categories", "rvprop": "ids|timestamp|content",
                             "rvslots": "main", "cllimit": "max", "titles": "|".join(batch)})
            for page in data.get("query", {}).get("pages", []):
                rev = (page.get("revisions") or [{}])[0]
                slots = rev.get("slots", {})
                wikitext = slots.get("main", {}).get("content", "")
                yield {"pageid": page.get("pageid"), "title": page.get("title"),
                       "revision_id": rev.get("revid"), "revision_timestamp": rev.get("timestamp"),
                       "categories": [c["title"] for c in page.get("categories", [])],
                       "wikitext": wikitext}


def clean_title(title: str) -> str:
    return re.sub(r"\s+", " ", title.replace("_", " ")).strip()

def record_id(pageid: Any, title: str) -> str:
    return f"mw:{pageid}" if pageid is not None else "title:" + hashlib.sha1(title.encode()).hexdigest()

def base_record(page: dict[str, Any], imported_at: str) -> dict[str, Any]:
    return {"id": record_id(page.get("pageid"), page["title"]), "name": clean_title(page["title"]),
            "source": {"wiki": "Metin2 Wiki PL", "page_id": page.get("pageid"),
                       "revision_id": page.get("revision_id"), "revision_timestamp": page.get("revision_timestamp"),
                       "url": "https://pl-wiki.metin2.gameforge.com/index.php/" + quote(page["title"].replace(" ", "_"), safe="():,_-"),
                       "categories": page.get("categories", [])},
            "imported_at": imported_at, "source_fields": {}, "game_balance": {}}

def classify(categories: list[str], title: str, rules: dict[str, list[str]]) -> set[str]:
    haystack = " ".join(categories + [title]).casefold()
    return {kind for kind, terms in rules.items() if any(term.casefold() in haystack for term in terms)}

def extract_templates(wikitext: str) -> dict[str, str]:
    """Parse balanced MediaWiki templates without splitting nested template values."""
    text = re.sub(r"<!--.*?-->", "", wikitext or "", flags=re.S)
    stack: list[int] = []
    result: dict[str, str] = {}
    i = 0

    def split_top_level(body: str) -> list[str]:
        parts, current = [], []
        brace_depth = link_depth = 0
        j = 0
        while j < len(body):
            pair = body[j:j + 2]
            if pair == "{{":
                brace_depth += 1
                current.append(pair)
                j += 2
                continue
            if pair == "}}" and brace_depth:
                brace_depth -= 1
                current.append(pair)
                j += 2
                continue
            if pair == "[[":
                link_depth += 1
                current.append(pair)
                j += 2
                continue
            if pair == "]]" and link_depth:
                link_depth -= 1
                current.append(pair)
                j += 2
                continue
            if body[j] == "|" and brace_depth == 0 and link_depth == 0:
                parts.append("".join(current).strip())
                current = []
                j += 1
                continue
            current.append(body[j])
            j += 1
        parts.append("".join(current).strip())
        return parts

    while i < len(text) - 1:
        pair = text[i:i + 2]
        if pair == "{{":
            stack.append(i)
            i += 2
            continue
        if pair == "}}" and stack:
            start = stack.pop()
            body = text[start + 2:i]
            parts = split_top_level(body)
            template = re.split(r"[\n]", parts[0], maxsplit=1)[0].strip() if parts else ""
            for part in parts[1:]:
                if "=" in part:
                    key, value = part.split("=", 1)
                    key = key.strip()
                    if key:
                        result[f"{template}.{key}"] = value.strip()
            i += 2
            continue
        i += 1
    return result

def import_run(client: WikiClient, categories: dict[str, list[str]], sample: int | None, output: Path):
    titles: dict[str, set[str]] = {k: set() for k in OUT_FILES}
    errors: list[dict[str, str]] = []
    if categories:
        per_kind_limit = max(1, sample // max(1, len([k for k in titles if k != "drop_tables"]))) if sample else None
        for kind, cats in categories.items():
            if kind not in titles: continue
            visited_categories: set[str] = set()
            for cat in cats:
                try:
                    remaining = None if per_kind_limit is None else per_kind_limit - len(titles[kind])
                    if remaining is not None and remaining <= 0:
                        break
                    for p in client.pages_in_category(cat, visited_categories, remaining):
                        titles[kind].add(p["title"])
                except Exception as exc: errors.append({"category": cat, "error": str(exc)})
    else:
        for p in client.all_pages(limit=sample): titles["items"].add(p["title"])
    if sample:
        per_kind_limit = max(1, sample // max(1, len([k for k in titles if k != "drop_tables"])))
        all_titles = sorted(set().union(*(set(sorted(values)[:per_kind_limit]) for values in titles.values())))
    else:
        all_titles = sorted(set().union(*titles.values()))
    imported_at = datetime.now(timezone.utc).isoformat()
    datasets = {name: [] for name in OUT_FILES}
    seen: set[str] = set(); duplicates = 0; missing = 0
    rules = {k: [k[:-1]] for k in []}  # Classification is intentionally configuration-driven.
    for page in client.fetch_pages(all_titles):
        rec = base_record(page, imported_at)
        rec["source_fields"] = extract_templates(page.get("wikitext", ""))
        if not rec["source_fields"]: missing += 1
        key = rec["id"]
        if key in seen: duplicates += 1; continue
        seen.add(key)
        assigned = [kind for kind, names in titles.items() if page["title"] in names]
        if not assigned: assigned = ["items"]
        for kind in assigned:
            datasets[kind].append(rec)
    output.mkdir(parents=True, exist_ok=True)
    for name, records in datasets.items():
        (output / f"{name}.json").write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
    report = {"imported_at": imported_at, "counts": {k: len(v) for k, v in datasets.items()},
              "records_with_no_template_fields": missing, "duplicates_skipped": duplicates,
              "errors": errors, "sample_mode": bool(sample),
              "note": "Counts reflect fetched pages, not guaranteed complete semantic records."}
    (output / "import_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return report

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="categories.json")
    ap.add_argument("--sample", type=int, default=None, help="Limit to N pages (test/sample run)")
    ap.add_argument("--output", default="data")
    ap.add_argument("--api", default=API)
    args = ap.parse_args()
    config_path = Path(args.config)
    config = json.loads(config_path.read_text(encoding="utf-8")) if config_path.exists() else {}
    report = import_run(WikiClient(api=args.api), config, args.sample, Path(args.output))
    print(json.dumps(report, ensure_ascii=False, indent=2))

if __name__ == "__main__": main()
