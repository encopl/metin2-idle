import importlib.util
from pathlib import Path

p = Path(__file__).parents[1] / 'import_metin2db.py'
spec = importlib.util.spec_from_file_location('imp', p)
imp = importlib.util.module_from_spec(spec); spec.loader.exec_module(imp)

def test_parse_mob():
    text = 'Dziki Pies\nStopień 1\nPoziom 1\nPŻ 126\nAtak 20–24\nObrona 4\nPD 15'
    rec = imp.parse_detail('mobs','https://db.metin2.forum/pl/mob/101-dziki-pies','<h2>Dziki Pies</h2>',text,'2026-12-12')
    assert rec['source_id'] == 101 and rec['hp'] == 126 and rec['attack_min'] == 20 and rec['attack_max'] == 24 and rec['exp'] == 15

def test_parse_item():
    text = 'Miecz+0\nWartość Ataku: 13 - 15\nWartość Magicznego Ataku: 15 - 19\nSzybkość Ataku +22%\n[ Do ubrania ] Wojownik, Ninja, Sura'
    rec = imp.parse_detail('items','https://db.metin2.forum/pl/item/10-miecz-0','<h2>Miecz+0</h2>',text,'2026-12-12')
    assert rec['source_id'] == 10 and len(rec['attributes']) == 3

def test_parse_skill():
    text = 'Trzystronne Cięcie\nTnij wroga z niesamowitą szybkością.\nFizyczny atak walki wręcz (3x)\nFrontalny obszar efektu\nWzmocnione przez SIŁĘ'
    rec = imp.parse_detail('skills','https://db.metin2.forum/pl/skill/1-trzystronne-ciecie','<h2>Trzystronne Cięcie</h2>',text,'2026-12-12')
    assert rec['source_id'] == 1 and len(rec['effects']) == 3

def test_parse_map():
    text = 'Strefa Yongan\nPoziom 1–25\nShinsoo\n109 Monsters'
    rec = imp.parse_detail('maps','https://db.metin2.forum/pl/map/1-strefa-yongan','<h2>Strefa Yongan</h2>',text,'2026-12-12')
    assert rec['source_id'] == 1 and rec['level_range'] == '1–25' and rec['monster_count'] == 109
