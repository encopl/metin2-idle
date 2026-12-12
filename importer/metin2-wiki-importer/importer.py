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
        req = Request(f"{self.api}?{query}", headers={"User-Agent": "Metin2IdleCatalogResearch/1.0 (read-only)"})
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
        """Depth-first category traversal; stop as soon as the requested sample is filled."""
        visited = visited if visited is not None else set()
        category_title = category if ":" in category else f"Kategoria:{category}"
        if category_title in visited:
            return
        visited.add(category_title)
        params = {"action": "query", "list": "categorymembers", "cmtitle": category_title,
                  "cmtype": "page|subcat", "cmlimit": "max"}
        yielded = 0
        while True:
            data = self.get(params)
            for member in data.get("query", {}).get("categorymembers", []):
                if member.get("ns") == 14:
                    remaining = None if limit is None else limit - yielded
                    if remaining is not None and remaining <= 0:
                        return
                    for page in self.pages_in_category(member["title"], visited, remaining):
                        yield page
                        yielded += 1
                        if limit is not None and yielded >= limit:
                            return
                elif member.get("ns", 0) == 0:
                    yield member
                    yielded += 1
                    if limit is not None and yielded >= limit:
                        return
            cont = data.get("continue")
            if not cont:
                break
            params.update(cont)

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
        for title in titles:
            data = self.get({"action": "parse", "page": title, "prop": "wikitext"})
            parsed = data.get("parse", {})
            wikitext = parsed.get("wikitext", "")
            if isinstance(wikitext, dict):
                wikitext = wikitext.get("*") or wikitext.get("content") or ""
            revision_id = parsed.get("revid")
            page_id = parsed.get("pageid")
            page_title = parsed.get("title", title)
            revision_timestamp = None

            # Some PL Wiki parse responses omit wikitext for titles with unusual
            # characters. Fall back to the revision slot API for those pages.
            if not wikitext:
                fallback = self.get({
                    "action": "query", "prop": "revisions", "rvprop": "ids|timestamp|content",
                    "rvslots": "main", "titles": title
                })
                pages = fallback.get("query", {}).get("pages", [])
                page = pages[0] if pages else {}
                revisions = page.get("revisions", [])
                revision = revisions[0] if revisions else {}
                slot = revision.get("slots", {}).get("main", {})
                wikitext = slot.get("content") or slot.get("*") or revision.get("content") or ""
                if isinstance(wikitext, dict):
                    wikitext = wikitext.get("*") or wikitext.get("content") or ""
                page_id = page.get("pageid", page_id)
                page_title = page.get("title", page_title)
                revision_id = revision.get("revid", revision_id)
                revision_timestamp = revision.get("timestamp")

            yield {"pageid": page_id, "title": page_title, "revision_id": revision_id,
                   "revision_timestamp": revision_timestamp, "categories": [],
                   "wikitext": str(wikitext)}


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


def parse_wiki_number(value: str | None):
    if value is None:
        return None
    text = re.sub(r"<[^>]+>", "", value).strip()
    match = re.search(r"-?\d[\d\s.,]*", text)
    if not match:
        return None
    token = match.group(0).replace(" ", "")
    if token.count(",") == 1 and "." not in token:
        token = token.replace(",", ".")
        try: return float(token) if "." in token else int(token)
        except ValueError: return None
    token = token.replace(".", "").replace(",", "")
    try: return int(token)
    except ValueError: return None


def parse_wiki_range(value: str | None):
    if value is None:
        return None
    match = re.search(r"(-?[\d.,]+)\s*[-–]\s*(-?[\d.,]+)", value)
    if not match:
        number = parse_wiki_number(value)
        return [number, number] if number is not None else None
    return [parse_wiki_number(match.group(1)), parse_wiki_number(match.group(2))]


def normalize_source_fields(kind: str, fields: dict[str, str]) -> dict[str, Any]:
    """Typed, conservative extraction. Raw source_fields remain the evidence of record."""
    def get(*keys: str):
        for key in keys:
            value = fields.get(key)
            if value is not None and str(value).strip():
                return value
        return None

    def indexed(prefix: str, suffix: str, parser=parse_wiki_number, limit=16):
        out = {}
        for i in range(limit):
            value = parser(get(f"{prefix}{suffix}{i}"))
            if value is not None:
                out[str(i)] = value
        return out

    if kind == "monsters":
        return {
            "level": parse_wiki_number(get("Monster/Layout.Level", "Metin/Layout2.Poziom")),
            "grade": parse_wiki_number(get("Monster/Layout.Stopień", "Metin/Layout2.Stopień")),
            "base_exp": parse_wiki_number(get("Monster/Layout.Basis-EXP")),
            "champion_exp": parse_wiki_number(get("Monster/Layout.Champion-EXP")),
            "race": get("Monster/Layout.Rasa"), "element": get("Monster/Layout.Żywioł"),
            "spawn_locations_raw": get("Monster/Layout.Występowanie", "Metin/Layout2.Występowanie"),
            "groups_raw": get("Monster/Layout.Grupa"),
            "weapon_drops_raw": get("Monster/Layout.Drop broni", "Metin/Layout2.Drop broni"),
            "armor_drops_raw": get("Monster/Layout.Drop zbroi", "Metin/Layout2.Drop zbroi"),
            "other_drops_raw": get("Monster/Layout.Pozostały drop", "Metin/Layout2.Drop pozostałych przedmiotów"),
            "resistances": {"stun": get("Monster/Layout.Odporny na Omdlenie"),
                "slow": get("Monster/Layout.Odporny na Spowolnienie"), "fear": get("Monster/Layout.Odporny na Strach")},
            "effects": {"aggressive": get("Monster/Layout.Agresywny"), "stuns": get("Monster/Layout.Omdlewa"),
                "poisons": get("Monster/Layout.Otruwa"), "slows": get("Monster/Layout.Spowalnia")},
            "combat": {"hp": None, "attack_min": None, "attack_max": None, "defense": None,
                "yang_min": None, "yang_max": None}}

    if kind == "weapons":
        p = "Bronie/Layout."
        lo, hi = parse_wiki_number(get(p+"PoziomMin", p+"Poziom")), parse_wiki_number(get(p+"PoziomMax", p+"Poziom"))
        return {"required_level": lo if lo == hi else None,
            "required_level_range": [lo, hi] if lo is not None or hi is not None else None,
            "class": get(p+"Klasa"), "item_type": get(p+"Type"),
            "max_upgrade": parse_wiki_number(get(p+"MaxPoziomUlepszenia")),
            "attack_values_by_upgrade": indexed(p,"AV",parse_wiki_range),
            "magic_attack_values_by_upgrade": indexed(p,"MAV",parse_wiki_range),
            "attack_speed_by_upgrade": indexed(p,"AS"),
            "upgrade_costs": indexed(p,"Costs"),
            "price_raw": get(p+"Cena"), "source_obtain_raw": get(p+"Pochodzenie"),
            "upgrade_materials_raw": {str(i): {n:get(p+f"{n}Upgitem{i}") for n in ("1st","2nd","3rd")
                if get(p+f"{n}Upgitem{i}") is not None} for i in range(16)
                if any(get(p+f"{n}Upgitem{i}") is not None for n in ("1st","2nd","3rd"))},
            "bonus_names": [get(p+"Bonus1-Name"),get(p+"Bonus2-Name")]}

    if kind == "armors":
        p = "Zbroja/Layout."
        def armor_index(field):
            return {str(i):v for i in range(16) if (v:=parse_wiki_number(get(p+field+str(i)))) is not None}
        materials = {}
        for i in range(16):
            row = {f"material{n}":get(p+f"Ulepszacz{n}-{i}") for n in range(1,4)}
            row = {k:v for k,v in row.items() if v is not None}
            if row: materials[str(i)] = row
        return {"required_level":parse_wiki_number(get(p+"Poziom")),
            "required_level_range":[parse_wiki_number(get(p+"PoziomMin")),parse_wiki_number(get(p+"PoziomMax"))],
            "class":get(p+"Klasa"),"max_upgrade":parse_wiki_number(get(p+"MaxPoziomUlepszenia")),
            "defense_by_upgrade":armor_index("Obrona-"),"movement_speed_by_upgrade":armor_index("SzybkośćRuchu-"),
            "upgrade_costs":armor_index("KosztUlepszenia-"),"upgrade_materials_raw":materials,
            "price_raw":get(p+"Cena"),"soulstone_slots":parse_wiki_number(get(p+"SlotyKD")),
            "source_metin_raw":get(p+"PochodzenieMetiny"),"source_monsters_raw":get(p+"PochodzeniePotwory"),
            "source_chests_raw":get(p+"PochodzenieSkrzynie"),"source_other_raw":get(p+"PochodzenieInne")}

    if kind == "items":
        p = "Item/Layout."
        trade = ("Handel z NPC","Handlowanie z Graczem","Handel przez sklep","Upuszczanie","Magazynowanie","Łączenie","Poczta")
        return {"description_raw":get(p+"Opis"),"function_raw":get(p+"Funkcja"),
            "category_labels":[get(p+f"Kategoria{i}") for i in range(1,4)],
            "trade_flags_raw":{k:get(p+k) for k in trade if get(p+k) is not None},
            "origin_raw":get(p+"Pochodzenie"),"quest_links_raw":get(p+"Misje"),
            "bonus_raw":get(p+"Bonus"),"additional_info_raw":get(p+"Inne")}

    if kind == "skills":
        p = "Umiejętność/Layout."
        cooldown={k:parse_wiki_number(get(p+"CzasL-"+k)) for k in ("1","M","G","P")}
        mana={k:parse_wiki_number(get(p+"KosztPE-"+k)) for k in ("1","M","G","P")}
        return {"class":get(p+"Klasa"),"type":get(p+"Typ"),"effect":get(p+"Efekt"),
            "enhancement":get(p+"Wzmocnienie"),"description_raw":get(p+"Opis"),
            "cooldown_seconds":cooldown["1"],"cooldown_by_level":{k:v for k,v in cooldown.items() if v is not None},
            "mana_cost":mana["1"],"mana_cost_by_level":{k:v for k,v in mana.items() if v is not None},
            "attack_values_raw":{k.split(".",1)[-1]:v for k,v in fields.items() if k.startswith(p+"Atak-")}}

    if kind == "maps":
        p = "Area/LayoutV2." if "Area/LayoutV2.Empire" in fields else "Area/Layout."
        if "Mapa/Zodiak/Layout.Obszar" in fields: p = "Mapa/Zodiak/Layout."
        return {"empire":get(p+"Empire",p+"Obszar"),"information_raw":get(p+"Informacje",p+"Info"),
            "map_image_raw":get(p+"Map"),"teleports_raw":get(p+"Teleporter",p+"Dostępne teleporty"),
            "elder_teleports_raw":get(p+"Staruszek"),"metins_raw":get(p+"Metiny"),
            "npcs_raw":get(p+"NPC"),"monsters_raw":get(p+"Potwory"),"veins_raw":get(p+"Żyły")}

    if kind == "quests":
        p = "Quest/LayoutV2."
        steps={k[len(p):]:v for k,v in fields.items() if k.startswith(p)
            and re.match(r"\\d+(Go|Get|Kill|GetAmmount|KillAmmount)$",k[len(p):]) and v.strip()}
        return {"level":parse_wiki_number(get(p+"Poziom")),"giver_raw":get(p+"Zadanie od"),
            "mission_type":get(p+"Typ"),"short_description_raw":get(p+"Krótki opis"),
            "required_items_raw":get(p+"Przedmioty"),"rewards_raw":get(p+"Nagroda"),
            "quest_text_raw":get(p+"Treść"),"other_info_raw":get(p+"Inne"),"steps":steps}

    if kind == "npcs":
        p = "NPC/LayoutV2."
        locations={k[len(p):]:v for k,v in fields.items() if k.startswith(p)
            and k not in (p+"Funkcja",p+"Misje",p+"Inne",p+"Type") and v.strip()}
        return {"type":get(p+"Type"),"function_raw":get(p+"Funkcja"),
            "quests_raw":get(p+"Misje"),"additional_info_raw":get(p+"Inne"),"locations_raw":locations}

    return {"source_fields_unmapped": True}

def import_run(client: WikiClient, categories: dict[str, list[str]], sample: int | None, output: Path, category_sample: bool = False):
    titles: dict[str, set[str]] = {k: set() for k in OUT_FILES}
    errors: list[dict[str, str]] = []
    sample_pages = categories.get("sample_pages", {}) if sample and not category_sample else {}
    if sample_pages:
        for kind, page_titles in sample_pages.items():
            if kind in titles:
                titles[kind].update(clean_title(title) for title in page_titles)
    elif categories:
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
    title_to_kinds: dict[str, list[str]] = {}
    for kind, names in titles.items():
        for name in names:
            title_to_kinds.setdefault(clean_title(name).casefold(), []).append(kind)
    missing_pages: list[dict[str, Any]] = []
    fetched_by_kind = {kind: len(names) for kind, names in titles.items()}
    wikitext_chars = 0
    for page in client.fetch_pages(all_titles):
        rec = base_record(page, imported_at)
        wikitext = page.get("wikitext", "") or ""
        wikitext_chars += len(wikitext)
        rec["source_fields"] = extract_templates(wikitext)
        if not rec["source_fields"]:
            missing += 1
            if len(missing_pages) < 20:
                missing_pages.append({"title": page.get("title"), "wikitext_chars": len(wikitext), "wikitext_preview": wikitext[:160]})
        key = rec["id"]
        if key in seen: duplicates += 1; continue
        seen.add(key)
        page_key = clean_title(page["title"]).casefold()
        assigned = title_to_kinds.get(page_key, [])
        if not assigned: assigned = ["items"]
        for kind in assigned:
            kind_record = dict(rec)
            kind_record["normalized"] = normalize_source_fields(kind, rec["source_fields"])
            kind_record["dataset_kind"] = kind
            datasets[kind].append(kind_record)
    output.mkdir(parents=True, exist_ok=True)
    for name, records in datasets.items():
        (output / f"{name}.json").write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
    sample_preview = {
        kind: [{"name": rec["name"], "template_fields": list(rec.get("source_fields", {}).keys())[:12],
                "normalized": rec.get("normalized", {})} for rec in records[:3]]
        for kind, records in datasets.items() if records
    } if sample else {}
    report = {"imported_at": imported_at, "counts": {k: len(v) for k, v in datasets.items()},
              "records_with_no_template_fields": missing, "missing_page_examples": missing_pages,
              "wikitext_total_chars": wikitext_chars, "category_candidate_counts": fetched_by_kind,
              "sample_preview": sample_preview,
              "duplicates_skipped": duplicates, "errors": errors, "sample_mode": bool(sample), "category_sample": category_sample,
              "note": "Counts reflect fetched pages, not guaranteed complete semantic records."}
    (output / "import_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return report

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="categories.json")
    ap.add_argument("--sample", type=int, default=None, help="Limit to N pages (test/sample run)")
    ap.add_argument("--category-sample", action="store_true", help="Sample real category members instead of pinned smoke-test pages")
    ap.add_argument("--output", default="data")
    ap.add_argument("--api", default=API)
    args = ap.parse_args()
    config_path = Path(args.config)
    config = json.loads(config_path.read_text(encoding="utf-8")) if config_path.exists() else {}
    report = import_run(WikiClient(api=args.api), config, args.sample, Path(args.output), args.category_sample)
    print(json.dumps(report, ensure_ascii=False, indent=2))

if __name__ == "__main__": main()
