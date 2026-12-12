#!/usr/bin/env python3
"""Resumable Playwright importer for the public Polish Metin2DB catalogue.

This script does not assume undocumented API endpoints. It renders public catalogue
pages, discovers detail links from the DOM, follows pagination/infinite scroll,
parses visible structured facts and records source/image URLs. Optional image
mirroring is opt-in and should only be used where the user has permission.
"""
from __future__ import annotations
import argparse, asyncio, json, re, sys, time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin, urlparse, unquote

BASE = "https://db.metin2.forum"
CATALOGUES = {
    "items": {"url": f"{BASE}/pl", "route": "/pl/item/", "expected": None},
    "mobs": {"url": f"{BASE}/pl/mobs", "route": "/pl/mob/", "expected": None},
    "skills": {"url": f"{BASE}/pl/skills", "route": "/pl/skill/", "expected": 136},
    "maps": {"url": f"{BASE}/pl/maps", "route": "/pl/map/", "expected": 112},
}
NUM = r"([\d\s.,]+)"

def clean_num(value):
    if value is None: return None
    s = re.sub(r"\s+", "", str(value)).replace(",", ".")
    try:
        f = float(s)
        return int(f) if f.is_integer() else f
    except ValueError:
        return None

def first(pattern, text, cast=clean_num):
    m = re.search(pattern, text, re.I | re.M)
    return cast(m.group(1).strip()) if m else None

def parse_id(url: str):
    m = re.search(r"/(?:item|mob|skill|map)/(\d+)-", url)
    return int(m.group(1)) if m else None

def parse_slug_name(url: str):
    tail = urlparse(url).path.rstrip("/").split("/")[-1]
    tail = re.sub(r"^\d+-", "", tail)
    return unquote(tail).replace("-", " ").strip().title()

def extract_image_urls(html: str, page_url: str):
    from bs4 import BeautifulSoup
    soup = BeautifulSoup(html, "html.parser")
    found = []
    for node in soup.select("img, source"):
        for attr in ("src", "data-src", "data-original", "srcset"):
            val = node.get(attr)
            if not val: continue
            if attr == "srcset": val = val.split(",")[0].strip().split(" ")[0]
            u = urljoin(page_url, val)
            if urlparse(u).scheme in ("http", "https") and u not in found:
                found.append(u)
    for a in soup.select('a[href]'):
        u = urljoin(page_url, a.get("href", ""))
        if re.search(r"\.(png|jpe?g|webp|gif)(?:\?|$)", u, re.I) and u not in found:
            found.append(u)
    # Prefer the site's own per-record icon paths over logos, avatars and decoration.
    preferred = [u for u in found if "/cache/icons/" in u]
    return preferred + [u for u in found if u not in preferred]

def parse_detail(kind: str, url: str, html: str, text: str, imported_at: str):
    rid = parse_id(url)
    lines = [x.strip() for x in text.splitlines() if x.strip()]
    name = parse_slug_name(url)
    # Prefer the last plausible heading because category headings precede detail headings.
    from bs4 import BeautifulSoup
    soup = BeautifulSoup(html, "html.parser")
    heads = [h.get_text(" ", strip=True) for h in soup.select("h1,h2,h3") if h.get_text(" ", strip=True)]
    if heads: name = heads[-1]
    images = extract_image_urls(html, url)
    base = {"source_id": rid, "name": name, "source_url": url,
            "source_version": "GF 26.2.9 (label shown by Metin2DB)",
            "imported_at": imported_at,
            "image_url": images[0] if images else None,
            "image_urls": images}
    if kind == "mobs":
        attack = re.search(r"Atak\s*" + NUM + r"\s*[–-]\s*" + NUM, text, re.I)
        grade = first(r"Stopie[nń]\s*(\d+)", text)
        level = first(r"Poziom\s*(\d+)", text)
        return {**base, "grade": grade, "level": level,
                "hp": first(r"PŻ\s*" + NUM, text),
                "attack_min": clean_num(attack.group(1)) if attack else None,
                "attack_max": clean_num(attack.group(2)) if attack else None,
                "defense": first(r"Obrona\s*" + NUM, text),
                "exp": first(r"(?:PD|EXP)\s*" + NUM, text),
                "hp_regeneration": None, "yang": None, "drops": None,
                "category": None}
    if kind == "items":
        attrs = []
        for line in lines:
            if line == name:
                continue
            if ":" in line and len(line) < 180:
                k, v = line.split(":", 1)
                if k.strip() and v.strip(): attrs.append({"name": k.strip(), "value": v.strip()})
            elif re.search(r"[+−-]\s*\d+(?:[.,]\d+)?%?", line):
                attrs.append({"name": line.split("+", 1)[0].strip(), "value": line.split("+", 1)[-1].strip()})
        return {**base, "attributes": attrs, "item_type": None, "required_level": None,
                "classes": next((x.split(", ") for x in lines if x.startswith("[ Do ubrania ]")), None)}
    if kind == "skills":
        # Keep the short structured effect lines visible on the record page.
        effect_lines = [x for x in lines if re.search(r"atak|obszar|wzmocnion|zasięg|czas|szansa|regener|leczen|fizyczn|magicz", x, re.I)]
        return {**base, "description": None, "effects": effect_lines[:30], "class": None,
                "skill_type": None, "levels": None, "damage_values": None}
    if kind == "maps":
        return {**base, "level_range": first(r"Poziom\s*([\d]+\s*[–-]\s*[\d]+)", text, lambda x:x),
                "faction": None, "monster_count": first(r"(\d+)\s+Monsters?", text),
                "connected_maps": None}
    return base

async def discover_links(page, route, max_scrolls=80):
    seen = set(); stable = 0
    for _ in range(max_scrolls):
        hrefs = await page.locator("a[href]").evaluate_all("els => els.map(a => a.href)")
        before = len(seen)
        for h in hrefs:
            if route in urlparse(h).path and parse_id(h): seen.add(h.split("#")[0])
        await page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        await page.wait_for_timeout(450)
        stable = stable + 1 if len(seen) == before else 0
        if stable >= 5: break
    # Follow explicit next-page controls if the site exposes them.
    for _ in range(100):
        nxt = page.locator('a[rel="next"], button[aria-label*="następ" i], a[aria-label*="następ" i], button[aria-label*="next" i], a[aria-label*="next" i]').first
        if await nxt.count() == 0: break
        try:
            if not await nxt.is_visible() or not await nxt.is_enabled(): break
            await nxt.click(timeout=2500)
            await page.wait_for_timeout(500)
            hrefs = await page.locator("a[href]").evaluate_all("els => els.map(a => a.href)")
            before = len(seen)
            for h in hrefs:
                if route in urlparse(h).path and parse_id(h): seen.add(h.split("#")[0])
            if len(seen) == before: break
        except Exception:
            break
    return sorted(seen, key=lambda x: parse_id(x) or 0)

async def main_async(args):
    try:
        from playwright.async_api import async_playwright
    except ImportError:
        raise SystemExit("Brak Playwright. Zainstaluj: pip install playwright beautifulsoup4 && playwright install chromium")
    out = Path(args.output); out.mkdir(parents=True, exist_ok=True)
    cache = out / "_cache"; cache.mkdir(exist_ok=True)
    report = {"source": BASE, "catalogues": {}, "errors": [], "started_at": datetime.now(timezone.utc).isoformat(),
              "images_downloaded": 0, "note": "Counts reflect successfully parsed public detail pages, not site marketing counters."}
    imported_at = datetime.now(timezone.utc).isoformat()
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(locale="pl-PL", user_agent="Mozilla/5.0 (compatible; Metin2IdleDataImporter/1.0)")
        for kind, cfg in CATALOGUES.items():
            if args.only and kind not in args.only: continue
            page = await context.new_page()
            json_responses = []
            async def capture(response):
                try:
                    if BASE in response.url and "application/json" in (response.headers.get("content-type", "")):
                        payload = await response.json()
                        json_responses.append({"url": response.url, "payload": payload})
                except Exception: pass
            page.on("response", capture)
            try:
                await page.goto(cfg["url"], wait_until="domcontentloaded", timeout=60000)
                await page.wait_for_timeout(args.initial_wait_ms)
                links = await discover_links(page, cfg["route"], args.max_scrolls)
                if args.limit: links = links[:args.limit]
                records = []
                for i, url in enumerate(links, 1):
                    cache_file = cache / f"{kind}_{parse_id(url)}.json"
                    if cache_file.exists() and not args.refresh:
                        records.append(json.loads(cache_file.read_text("utf-8"))); continue
                    detail = await context.new_page()
                    try:
                        await detail.goto(url, wait_until="domcontentloaded", timeout=60000)
                        await detail.wait_for_timeout(args.detail_wait_ms)
                        html = await detail.content()
                        body = await detail.locator("body").inner_text()
                        rec = parse_detail(kind, url, html, body, imported_at)
                        if rec.get("source_id") is None: raise ValueError("Nie udało się odczytać ID rekordu")
                        cache_file.write_text(json.dumps(rec, ensure_ascii=False, indent=2), "utf-8")
                        records.append(rec)
                        if args.download_images and rec.get("image_url"):
                            try:
                                response = await context.request.get(rec["image_url"], timeout=20000)
                                if response.ok:
                                    ext = Path(urlparse(rec["image_url"]).path).suffix or ".img"
                                    folder = out.parent.parent / "assets" / "metin2db" / kind
                                    folder.mkdir(parents=True, exist_ok=True)
                                    (folder / f"{rec['source_id']}{ext}").write_bytes(await response.body())
                                    rec["local_image"] = f"/assets/metin2db/{kind}/{rec['source_id']}{ext}"
                                    report["images_downloaded"] += 1
                            except Exception as e: report["errors"].append({"url": rec["image_url"], "error": f"image: {e}"})
                    except Exception as e:
                        report["errors"].append({"url": url, "error": str(e)})
                    finally:
                        await detail.close()
                    if args.delay_ms: await asyncio.sleep(args.delay_ms / 1000)
                    if i % 100 == 0: print(f"{kind}: {i}/{len(links)}")
                (out / f"{kind}.json").write_text(json.dumps(records, ensure_ascii=False, indent=2), "utf-8")
                if json_responses:
                    (out / f"{kind}_network_json.json").write_text(json.dumps(json_responses, ensure_ascii=False, indent=2), "utf-8")
                report["catalogues"][kind] = {"discovered_detail_urls": len(links), "records_saved": len(records),
                    "unique_source_ids": len({r.get('source_id') for r in records}), "missing_image": sum(not r.get('image_url') for r in records)}
            except Exception as e:
                report["errors"].append({"catalogue": kind, "error": str(e)})
            finally: await page.close()
        await browser.close()
    report["finished_at"] = datetime.now(timezone.utc).isoformat()
    report["status"] = "complete" if report["catalogues"] and not report["errors"] else "partial_or_failed"
    (out / "import_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), "utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))

def main():
    ap = argparse.ArgumentParser(description="Metin2DB PL importer (resumable)")
    ap.add_argument("--output", default="../../public/data/metin2db")
    ap.add_argument("--only", nargs="+", choices=list(CATALOGUES))
    ap.add_argument("--limit", type=int, default=0, help="Limit detail pages per catalogue (0 = all)")
    ap.add_argument("--max-scrolls", type=int, default=80)
    ap.add_argument("--initial-wait-ms", type=int, default=1800)
    ap.add_argument("--detail-wait-ms", type=int, default=450)
    ap.add_argument("--delay-ms", type=int, default=250)
    ap.add_argument("--refresh", action="store_true")
    ap.add_argument("--download-images", action="store_true", help="Mirror image files; use only if redistribution/use is permitted")
    args = ap.parse_args()
    asyncio.run(main_async(args))

if __name__ == "__main__": main()
