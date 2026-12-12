"""Rules for adding Overture mosques to the OSM snapshot. Run: python3 tests/unit/test_overture_merge.py"""
import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'pipelines' / 'mosques'))
import overture_merge as om

OSM = [{'name': 'Al Hudha Jummah Masjid', 'lat': 7.2208638, 'lon': 80.5881436, 'unnamed': False},
       {'name': 'Unnamed mosque (OpenStreetMap)', 'lat': 7.2300000, 'lon': 80.5900000, 'unnamed': True}]


def row(i, name, lat, lon, cat='mosque', conf=0.9, alt=None, country='LK'):
    return {'id': 'id%08d' % i, 'name': name, 'lat': lat, 'lon': lon, 'category': cat, 'alternate': alt,
            'confidence': conf, 'country': country}


class Rules(unittest.TestCase):
    def test_mosque_category_counts(self):
        self.assertTrue(om.is_mosque(row(1, 'Rahmaniyah', 7.21, 80.58)))

    def test_overture_muslim_place_of_worship_category(self):
        self.assertTrue(om.is_mosque(row(1, 'Masjidul Abraar', 7.2, 80.5, cat='muslim_place_of_worship')))
        self.assertTrue(om.is_mosque(row(1, 'Thakkiya Ladies Prayer Hall', 7.2, 80.5, cat='muslim_place_of_worship')))
        self.assertTrue(om.is_mosque(row(1, 'Darul Arqam', 7.2, 80.5, cat='muslim_place_of_worship')))
        self.assertFalse(om.is_mosque(row(1, 'Muslim Burial Ground', 7.2, 80.5, cat='muslim_place_of_worship')))
        self.assertFalse(om.is_mosque(row(1, 'Zahira Arabic College', 7.2, 80.5, cat='muslim_place_of_worship')))
        self.assertTrue(om.is_mosque(row(1, 'Madrasa Road Jumma Masjid', 7.2, 80.5, cat='muslim_place_of_worship')))

    def test_name_needs_religious_or_no_category(self):
        self.assertTrue(om.is_mosque(row(1, 'Rahmaniyah Jumma Masjid', 7.21, 80.58, cat='place_of_worship')))
        self.assertTrue(om.is_mosque(row(1, 'Rahmaniyah Jumma Masjid', 7.21, 80.58, cat=None)))
        self.assertTrue(om.is_mosque(row(1, 'Kuba Jummah Masjith', 7.21, 80.58, cat='religious_organization')))
        self.assertFalse(om.is_mosque(row(1, 'Masjid Road Pharmacy', 7.21, 80.58, cat='pharmacy')))
        self.assertFalse(om.is_mosque(row(1, 'St Mary’s Church', 7.21, 80.58, cat='place_of_worship')))

    def test_sinhala_church_word_alone_is_not_a_mosque(self):
        self.assertFalse(om.is_mosque(row(1, 'ශුද්ධ මේරි පල්ලිය', 7.2, 80.5, cat='place_of_worship')))
        self.assertTrue(om.is_mosque(row(1, 'ජුම්මා පල්ලිය', 7.2, 80.5, cat='place_of_worship')))

    def test_tamil_name(self):
        self.assertTrue(om.is_mosque(row(1, 'அல் அமீன் பள்ளிவாசல்', 7.2, 80.5, cat=None)))

    def test_low_confidence_and_outside_dropped(self):
        self.assertFalse(om.usable(row(1, 'X Masjid', 7.2, 80.5, conf=0.3)))
        self.assertFalse(om.usable(row(1, 'X Masjid', 13.0, 80.2)))
        self.assertFalse(om.usable(row(1, 'X Masjid', 7.2, 80.5, country='IN')))
        self.assertTrue(om.usable(row(1, 'X Masjid', 7.2, 80.5, country=None)))

    def test_osm_duplicates_removed(self):
        rows = [row(1, 'Masjidul Hudha', 7.2210, 80.5885),        # ~50 m, same name -> dup
                row(2, 'Al-Hudha Jumma Mosque', 7.2225, 80.5895),  # ~240 m, similar name -> dup
                row(3, 'Rahmaniyah Jumma Masjid', 7.2302, 80.5901),  # ~25 m from an unnamed OSM mosque -> dup
                row(4, 'Rahmaniyah Jumma Masjid', 7.2120, 80.5800),  # new
                row(5, 'Daulagala Town Masjid', 7.2225, 80.5895)]  # 240 m, different name -> new
        items, rep = om.merge(rows, OSM)
        self.assertEqual(sorted(i['id'] for i in items), ['id00000004', 'id00000005'])
        self.assertEqual(rep['dup_osm'], 3)

    def test_overture_duplicates_keep_most_confident(self):
        rows = [row(1, 'Batupitiya Jumma Masjid', 7.20, 80.55, conf=0.6),
                row(2, 'Batupitiya Jumma Mosque', 7.2003, 80.5502, conf=0.95)]
        items, rep = om.merge(rows, OSM)
        self.assertEqual([i['id'] for i in items], ['id00000002'])
        self.assertEqual(rep['dup_overture'], 1)

    def test_same_listing_posted_twice_merged(self):
        rows = [row(1, "Abu Bakkar Siddeeq Jummu'aa Masjidh, Hapugastalawa", 7.06667, 80.5667, conf=0.64),
                row(2, "Abu Bakkar Siddeeq Jummu'aa Masjidh, Hapugastalawa", 7.0661463, 80.5717934, conf=0.64)]
        items, rep = om.merge(rows, OSM)
        self.assertEqual(len(items), 1)

    def test_two_different_mosques_close_together_both_kept(self):
        rows = [row(1, 'Masjidur Rahman', 7.20, 80.55), row(2, 'Masjidul Arafa', 7.2010, 80.5510)]
        items, _ = om.merge(rows, OSM)
        self.assertEqual(len(items), 2)

    def test_output_fields(self):
        items, _ = om.merge([row(9, '  Al  Falah​ Masjid ', 7.19, 80.57)], OSM)
        self.assertEqual(items, [{'id': 'id00000009', 'name': 'Al Falah Masjid', 'lat': 7.19, 'lon': 80.57, 'conf': 0.9}])


if __name__ == '__main__':
    unittest.main(verbosity=1)
