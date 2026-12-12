import unittest
from importer import base_record, clean_title, extract_templates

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
    def test_no_invented_values(self):
        rec = base_record({"pageid": 1, "title": "Mob", "categories": []}, "now")
        self.assertNotIn("hp", rec)
        self.assertEqual(rec["game_balance"], {})

if __name__ == "__main__": unittest.main()
