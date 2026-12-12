import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://pl-wiki.metin2.gameforge.com/api.php"
HEADERS = {"User-Agent": "Metin2IdleCatalogResearch/1.0 (read-only)"}

SAMPLES = {
    "mobs": ["Dziki Pies", "Wilk", "Bera"],
    "items": ["Miecz", "Długi Miecz", "Miecz Pełni Księżyca"],
    "skills": ["Trzystronne Cięcie"],
    "maps": ["Yongan", "Joan", "Pyungmoo"],
}

def api(params):
    url = API + "?" + urllib.parse.urlencode({**params, "format": "json", "formatversion": "2"})
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=40) as response:
        return json.loads(response.read().decode("utf-8"))

def fetch_wikitext(title):
    data = api({"action": "parse", "page": title, "prop": "wikitext"})
    parsed = data.get("parse", {})
    wt = parsed.get("wikitext", "")
    if isinstance(wt, dict):
        wt = wt.get("*", "")
    return parsed, str(wt)

def extract_named_template(wikitext, allowed_names):
    text = re.sub(r"<!--.*?-->", "", wikitext, flags=re.S)
    stack, matches = [], []
    i = 0
    while i < len(text) - 1:
        pair = text[i:i + 2]
        if pair == "{{":
            stack.append(i)
            i += 2
            continue
        if pair == "}}" and stack:
            template_start = stack.pop()
            template_text = text[template_start + 2:i]
            name = re.split(r"[|\n]", template_text, maxsplit=1)[0].strip()
            if name in allowed_names:
                matches.append((template_start, template_text))
            i += 2
            continue
        i += 1
    if not matches:
        return "", {}
    _, body = min(matches, key=lambda item: item[0])
    parts, current = [], []
    brace_depth = link_depth = 0
    i = 0
    while i < len(body):
        pair = body[i:i + 2]
        if pair == "{{":
            brace_depth += 1
            current.append(pair)
            i += 2
            continue
        if pair == "}}" and brace_depth:
            brace_depth -= 1
            current.append(pair)
            i += 2
            continue
        if pair == "[[":
            link_depth += 1
            current.append(pair)
            i += 2
            continue
        if pair == "]]" and link_depth:
            link_depth -= 1
            current.append(pair)
            i += 2
            continue
        if body[i] == "|" and brace_depth == 0 and link_depth == 0:
            parts.append("".join(current).strip())
            current = []
            i += 1
            continue
        current.append(body[i])
        i += 1
    if current:
        parts.append("".join(current).strip())
    template = parts[0].strip() if parts else ""
    fields = {}
    for part in parts[1:]:
        if "=" in part:
            key, value = part.split("=", 1)
            fields[key.strip()] = value.strip()
    return template, fields


def clean(value):
    value = re.sub(r"<!--.*?-->", "", value, flags=re.S)
    value = re.sub(r"<[^>]+>", "", value)
    value = re.sub(r"\[\[([^]|]+)\|([^]]+)\]\]", r"\2", value)
    value = re.sub(r"\[\[([^]]+)\]\]", r"\1", value)
    return re.sub(r"\s+", " ", value).strip()

def parse_page(kind, title):
    parsed, wt = fetch_wikitext(title)
    layouts = {
        "mobs": {"Monster/Layout"},
        "items": {"Bronie/Layout", "Zbroje/Layout", "Przedmioty/Layout"},
        "skills": {"Umiejętność/Layout"},
        "maps": {"Area/Layout", "Area/LayoutV2"},
    }
    template, raw = extract_named_template(wt, layouts[kind])
    fields = {k: clean(v) for k, v in raw.items() if clean(v)}
    result = {
        "title": title,
        "page_id": parsed.get("pageid"),
        "source_url": "https://pl-wiki.metin2.gameforge.com/wiki/" + urllib.parse.quote(title.replace(" ", "_")),
        "template": template,
        "source_fields": fields,
    }
    if kind == "mobs" and template == "Monster/Layout":
        result.update({
            "level": fields.get("Level"),
            "grade": fields.get("Stopień"),
            "base_exp": fields.get("Basis-EXP"),
            "race": fields.get("Rasa"),
            "spawn_locations": fields.get("Występowanie"),
            "groups": fields.get("Grupa"),
            "weapon_drops": fields.get("Drop broni"),
            "armor_drops": fields.get("Drop zbroi"),
            "other_drops": fields.get("Pozostały drop"),
        })
    elif kind == "items" and template in ("Bronie/Layout", "Zbroje/Layout", "Przedmioty/Layout"):
        result.update({
            "required_level": fields.get("Poziom"),
            "item_type": fields.get("Type"),
            "upgrade_max": fields.get("MaxPoziomUlepszenia"),
            "attack_values": {str(i): fields.get(f"AV{i}") for i in range(10) if fields.get(f"AV{i}")},
            "magic_attack_values": {str(i): fields.get(f"MAV{i}") for i in range(10) if fields.get(f"MAV{i}")},
            "attack_speed_values": {str(i): fields.get(f"AS{i}") for i in range(10) if fields.get(f"AS{i}")},
            "upgrade_costs": {str(i): fields.get(f"Costs{i}") for i in range(10) if fields.get(f"Costs{i}")},
        })
    elif kind == "skills" and template == "Umiejętność/Layout":
        result.update({
            "class": fields.get("Klasa"),
            "type": fields.get("Typ"),
            "description": fields.get("Opis"),
            "cooldown_seconds": fields.get("CzasL-1"),
            "mana_cost": fields.get("KosztPE-1"),
            "attack_values": {k: v for k, v in fields.items() if k.startswith("Atak-")},
        })
    elif kind == "maps" and template in ("Area/Layout", "Area/LayoutV2"):
        result.update({
            "empire": fields.get("Empire"),
            "teleports": fields.get("Teleporter"),
            "metins": fields.get("Metiny"),
            "npcs": fields.get("NPC"),
            "monsters": fields.get("Potwory"),
            "veins": fields.get("Żyły"),
        })
    result["recognized"] = template in layouts[kind]
    result["imported_at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    result["wiki_revision_id"] = parsed.get("revid")
    return result

def main():
    report = {"source": API, "mode": "representative_sample", "categories": {}, "errors": []}
    for kind, titles in SAMPLES.items():
        report["categories"][kind] = []
        for title in titles:
            try:
                record = parse_page(kind, title)
                report["categories"][kind].append(record)
                time.sleep(0.4)
            except Exception as exc:
                report["errors"].append({"kind": kind, "title": title, "error": str(exc)})
    Path("wiki-sample").mkdir(exist_ok=True)
    for kind, records in report["categories"].items():
        Path(f"wiki-sample/{kind}.json").write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
    Path("wiki-sample/import_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    for kind, records in report["categories"].items():
        recognized = sum(1 for x in records if x["recognized"])
        print(f"{kind}: {len(records)} fetched, {recognized} recognized")
        for record in records:
            print(f"  - {record['title']}: {record['template']} ({len(record['source_fields'])} fields)")
            print("    SOURCE_FIELDS=" + json.dumps(record["source_fields"], ensure_ascii=False))
    print("Errors:", len(report["errors"]))

if __name__ == "__main__":
    main()
