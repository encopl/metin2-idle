import unittest
from unittest.mock import patch
from importer import WikiClient, base_record, clean_title, extract_templates, normalize_source_fields, parse_wiki_number, parse_wiki_range

class ImporterTests(unittest.TestCase):
    def test_title_normalization(self):
        self.assertEqual(clean_title("Miecz__+9"), "Miecz +9")
    def test_source_identity_and_provenance(self):
        rec = base_record({"pageid": 123, "title": "Test", "revision_id": 9,
                           "revision_timestamp": "2026-01-01T00:00:00Z", "categories": []}, "now")
        self.assertEqual(rec["id"], "mw:123")
        self.assertEqual(rec["source"]["revision_id"], 9)
        self.assertTrue(rec["source"]["url"].startswith("https://pl-wiki.metin2.gameforge.com/"))
    def test_template_values_are_kept_verbatim(self):
        got = extract_templates("{{Infobox|Poziom=42|EXP=1000}}")
        self.assertEqual(got["Infobox.Poziom"], "42")
        self.assertEqual(got["Infobox.EXP"], "1000")
    def test_nested_templates_do_not_split_outer_fields(self):
        wikitext = """{{Header|title=Example}}
{{Monster/Layout
|Level=3
|Drop broni=* {{ti|Długi Miecz}} * {{ti|height=2|Łuk}}
|Grupa=[[Wilk|Wilki]]
}}"""
        got = extract_templates(wikitext)
        self.assertEqual(got["Monster/Layout.Level"], "3")
        self.assertIn("{{ti|Długi Miecz}}", got["Monster/Layout.Drop broni"])
        self.assertIn("{{ti|height=2|Łuk}}", got["Monster/Layout.Drop broni"])
        self.assertEqual(got["Monster/Layout.Grupa"], "[[Wilk|Wilki]]")
    def test_numeric_locale_and_ranges(self):
        self.assertEqual(parse_wiki_number("2.660"), 2660)
        self.assertEqual(parse_wiki_range("13-15"), [13, 15])
        self.assertEqual(parse_wiki_range("57–73"), [57, 73])

    def test_monster_normalization_keeps_unknown_combat_values_null(self):
        got = normalize_source_fields("monsters", {
            "Monster/Layout.Level": "33",
            "Monster/Layout.Basis-EXP": "2.660",
            "Monster/Layout.Odporny na Omdlenie": "Tak"
        })
        self.assertEqual(got["level"], 33)
        self.assertEqual(got["base_exp"], 2660)
        self.assertIsNone(got["combat"]["hp"])
        self.assertEqual(got["resistances"]["stun"], "Tak")

    def test_weapon_normalization_preserves_upgrade_ranges(self):
        got = normalize_source_fields("weapons", {
            "Bronie/Layout.PoziomMin": "30", "Bronie/Layout.PoziomMax": "30",
            "Bronie/Layout.AV0": "57-73",
            "Bronie/Layout.Costs1": "3.000"
        })
        self.assertEqual(got["required_level"], 30)
        self.assertEqual(got["attack_values_by_upgrade"]["0"], [57, 73])
        self.assertEqual(got["upgrade_costs"]["1"], 3000)


    def test_weapon_uses_actual_polish_wiki_level_and_stats_fields(self):
        got = normalize_source_fields("weapons", {
            "Bronie/Layout.PoziomMin": "5", "Bronie/Layout.PoziomMax": "5",
            "Bronie/Layout.AV0": "12-14", "Bronie/Layout.AS0": "28%",
            "Bronie/Layout.Costs1": "600"
        })
        self.assertEqual(got["required_level"], 5)
        self.assertEqual(got["attack_values_by_upgrade"]["0"], [12, 14])
        self.assertEqual(got["attack_speed_by_upgrade"]["0"], 28)
        self.assertEqual(got["upgrade_costs"]["1"], 600)

    def test_armor_normalization_uses_actual_defense_and_cost_fields(self):
        got = normalize_source_fields("armors", {
            "Zbroja/Layout.Poziom": "1", "Zbroja/Layout.Obrona-0": "+12",
            "Zbroja/Layout.Obrona-1": "+18", "Zbroja/Layout.KosztUlepszenia-1": "1.200",
            "Zbroja/Layout.Klasa": "Szaman"
        })
        self.assertEqual(got["required_level"], 1)
        self.assertEqual(got["defense_by_upgrade"], {"0": 12, "1": 18})
        self.assertEqual(got["upgrade_costs"]["1"], 1200)

    def test_quest_npc_and_item_fields_are_normalized(self):
        quest = normalize_source_fields("quests", {
            "Quest/LayoutV2.Poziom": "50", "Quest/LayoutV2.Nagroda": "* {{ti|Pajęczy Klucz}}",
            "Quest/LayoutV2.1Go": "Kapitan"
        })
        npc = normalize_source_fields("npcs", {
            "NPC/LayoutV2.Funkcja": "Questowy", "NPC/LayoutV2.Yongan": "695,657"
        })
        item = normalize_source_fields("items", {
            "Item/Layout.Opis": "Opis przedmiotu", "Item/Layout.Kategoria1": "Ulepszacze"
        })
        self.assertEqual(quest["level"], 50)
        self.assertIn("1Go", quest["steps"])
        self.assertEqual(npc["locations_raw"]["Yongan"], "695,657")
        self.assertEqual(item["description_raw"], "Opis przedmiotu")

    def test_revision_fallback_when_parse_has_no_wikitext(self):
        client = WikiClient()
        parse_response = {"parse": {"title": "Test Mob", "pageid": 12, "revid": 99, "wikitext": ""}}
        revision_response = {"query": {"pages": [{
            "pageid": 12, "title": "Test Mob",
            "revisions": [{"revid": 98, "timestamp": "2026-01-01T00:00:00Z",
                           "slots": {"main": {"content": "{{Monster/Layout|Level=3}}"}}}]
        }]}}
        with patch.object(client, "get", side_effect=[parse_response, revision_response]):
            page = next(client.fetch_pages(["Test Mob"]))
        self.assertIn("Monster/Layout", page["wikitext"])
        self.assertEqual(page["revision_id"], 98)
        self.assertEqual(page["pageid"], 12)

    def test_no_invented_values(self):
        rec = base_record({"pageid": 1, "title": "Mob", "categories": []}, "now")
        self.assertNotIn("hp", rec)
        self.assertEqual(rec["game_balance"], {})

if __name__ == "__main__": unittest.main()
