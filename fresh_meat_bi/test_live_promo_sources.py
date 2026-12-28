"""Offline regression tests for source-bound prices, dates, units and identity."""
import copy
import datetime as dt
import html
import json
import unittest
from unittest.mock import patch

from live_promo_sources import collect_live, extract_offers, match_kvi, price_per_kg, validate_offer


def offer(**changes):
    value = dict(offerId='source-42', title='Cotlet de porc fără os', subtitle='',
                 detailTitle='Cotlet de porc fără os', detailDescription='', price=17.43,
                 unit='kg', dateFrom='2026-12-02', dateTo='2026-12-08')
    value.update(changes)
    return value


def ssr(*offers):
    return '<script>window.SSR["test"] = ' + json.dumps({'offers': offers}) + ';</script>'


class LiveEvidenceTests(unittest.TestCase):
    def collect(self, body, week='WK49', year=2026):
        return collect_live('Kaufland', week, year, lambda url: (200, 'OK', body))

    def test_http_success_without_product_data_is_not_verification(self):
        for cell in self.collect('<html>magazin online</html>').values():
            self.assertEqual(cell['status'], 'N/V')
            self.assertNotIn('price_lei_kg', cell)

    def test_price_is_read_from_source_not_a_week_table(self):
        self.assertEqual(self.collect(ssr(offer()))['Cotlet porc fără os']['price_lei_kg'], 17.43)
        self.assertEqual(self.collect(ssr(offer(price=18.67)))['Cotlet porc fără os']['price_lei_kg'], 18.67)

    def test_cooking_suggestion_does_not_turn_raw_cut_into_cooked_product(self):
        value = offer(detailDescription="bucata ideala pentru gatit")
        self.assertEqual(self.collect(ssr(value))["Cotlet porc fără os"]["status"], "VERIFIED")

    def test_canonical_retailer_order_remains_stable_with_parallel_collection(self):
        import collector
        def fetch(url, timeout=5):
            return 200, "OK", ssr(offer()) if "kaufland.ro" in url else "<html>no structured offer</html>"
        with patch.object(collector, "fetch_http", side_effect=fetch):
            result = collector.execute_autonomous_collector("WK49", 2026)
        self.assertEqual(result["canonical_lock"]["retailers"], ["Kaufland", "Lidl", "PENNY", "Carrefour", "Auchan"])
        self.assertTrue(result["release_eligible"])
        self.assertEqual(result["verified_count"], 1)

    def test_expired_future_and_missing_dates_remain_unverified(self):
        for value in [offer(dateFrom='2026-10-28', dateTo='2026-11-03'),
                      offer(dateFrom='2026-12-07', dateTo='2026-12-13'),
                      offer(dateFrom=None)]:
            self.assertEqual(self.collect(ssr(value))['Cotlet porc fără os']['status'], 'N/V')

    def test_bone_species_processing_and_premium_identity(self):
        for name in ['Spată de porc cu os', 'Piept de curcan dezosat',
                     'Ceafă porc fără os marinată', 'Cotlet porc fără os afumat',
                     'Cotlet de porc fără os semiafumat', 'Cotlet porc fără os semi-afumat', 'Ceafă porc iberico fără os', 'Gulaş porc din pulpă fără os']:
            self.assertIsNone(match_kvi(name), name)
        self.assertEqual(match_kvi('Piept de pui dezosat, fara piele'), 'Piept pui dezosat')

    def test_release_gate_rejects_smoked_product_even_if_marked_verified(self):
        from FRESH_MEAT_BI_GATE_v1 import validate_promo
        result = validate_promo({'cells': [{'status': 'VERIFIED', 'exact_product': 'Cotlet de porc fără os semiafumat'}]})
        self.assertIn('PROMO_NON_FRESH_OR_NON_COMPARABLE_PRODUCT', result['errors'])

    def test_explicit_units_only(self):
        self.assertEqual(price_per_kg('1,79', 'per 100 g'), 17.90)
        self.assertEqual(price_per_kg(15.99, '650g'), 24.60)
        for unit in ['', 'caserola', 'bucata']:
            with self.assertRaises(ValueError):
                price_per_kg(15.99, unit)

    def test_source_record_and_payload_hash_are_retained(self):
        cell = self.collect(ssr(offer()))['Cotlet porc fără os']
        self.assertEqual(len(cell['evidence']['payload_sha256']), 64)
        self.assertEqual(cell['evidence']['offer']['offer_id'], 'source-42')
        self.assertIn('2026', cell['validity'])

    def test_secondary_source_must_be_fetched_and_contain_evidence(self):
        calls = []
        def fetch(url):
            calls.append(url)
            return (0, 'unavailable', '') if 'kaufland.ro' in url else (200, 'OK', '<html>catalog</html>')
        cells = collect_live('Kaufland', 'WK49', 2026, fetch,
                             secondary=[{'url': 'https://catalog.example/test'}])
        self.assertIn('https://catalog.example/test', calls)
        self.assertTrue(all(c['status'] != 'VERIFIED' for c in cells.values()))

    def test_iso_week_53_and_year_boundary(self):
        self.assertEqual(self.collect(ssr(offer(dateFrom='2026-12-30', dateTo='2027-01-03')),
                                      'WK53', 2026)['Cotlet porc fără os']['status'], 'VERIFIED')
        with self.assertRaises(ValueError):
            self.collect(ssr(offer()), 'WK53', 2025)

    def test_lidl_stock_dates_override_cms_creation_time_and_card_is_separate(self):
        def timestamp(day):
            return dt.datetime.fromisoformat(day + 'T00:00:00+02:00').timestamp()
        record = {
            'fullTitle': 'Cotlet porc fără os', 'itemId': 42,
            'stockAvailability': {'badgeInfoV2': [{'validFrom': timestamp('2026-12-07'),
                                                   'validUntil': timestamp('2026-12-13')}]},
            'regionsPrices': {'1': {'currentLidlPlusPrice': {'price': {
                'price': 2.15, 'currencyCode': 'RON', 'startDate': '2026-12-02T00:00:00Z',
                'endDate': '2026-12-13T21:59:59Z', 'packaging': {'text': 'per 100 g'},
                'basePrice': {'text': 'Fără Lidl Plus 3,19 lei'}}}}}}
        body = '<div data-grid-data="' + html.escape(json.dumps(record), quote=True) + '"></div>'
        fetch = lambda url: (200, 'OK', body)
        old = collect_live('Lidl', 'WK49', 2026, fetch)
        self.assertEqual(old['Cotlet porc fără os']['status'], 'N/V')
        current = collect_live('Lidl', 'WK50', 2026, fetch)['Cotlet porc fără os']
        self.assertEqual(current['price_card_lei_kg'], 21.50)
        self.assertEqual(current['price_standard_lei_kg'], 31.90)
        self.assertNotIn('price_cupon_lei_kg', current)

    def test_penny_price_card_is_explicit_and_from_same_tile(self):
        def tile(price, start, end):
            return f'<article data-test="product-tile" data-teaser-name="HB PULPA DE PORC FARA OS KG"><a href="/products/test-one">Produs</a><div>de mi {start}</div><div>până ma {end}</div><div>preț fără PENNY card</div><div>19,99 LEI</div><div>1 KG 19,99 LEI</div><div>preț cu PENNY card</div><div>{price} LEI</div><div>1 KG {price} LEI</div></article>'
        fetch = lambda url: (200, "OK", tile("14,99","16.12.2026","22.12.2026"))
        r = collect_live("PENNY","WK51",2026,fetch)["Pulpă porc fără os"]
        self.assertEqual(r["price_lei_kg"], 14.99)
        self.assertEqual(r["price_standard_lei_kg"], 19.99)
        self.assertEqual(r["mechanic_type"], "PENNY_CARD")
        self.assertEqual(collect_live("PENNY","WK49",2026,fetch)["Pulpă porc fără os"]["status"],"N/V")
        changed = lambda url: (200, "OK", tile("15,49","16.12.2026","22.12.2026"))
        self.assertEqual(collect_live("PENNY","WK51",2026,changed)["Pulpă porc fără os"]["price_lei_kg"],15.49)

    def test_reviewed_catalog_does_not_carry_prices_into_later_weeks(self):
        from collector import merge_reviewed_offers
        from pathlib import Path
        reviews = json.loads((Path(__file__).parent / "reviewed_catalog_offers.json").read_text())["offers"]
        result = {k: {"status": "N/V", "sources_checked": []} for k in __import__("live_promo_sources").KVI}
        r = merge_reviewed_offers("Lidl","WK51",2026,copy.deepcopy(result),reviews,dt.date(2026,12,16))
        self.assertEqual(r["Cotlet porc fără os"]["price_lei_kg"],19.90)
        self.assertIn("nu este promoție",r["Cotlet porc fără os"]["conditions"])
        r = merge_reviewed_offers("Lidl","WK52",2026,copy.deepcopy(result),reviews,dt.date(2026,12,21))
        self.assertTrue(all(c["status"]=="N/V" for c in r.values()))


    def test_new_year_catalog_and_retry(self):
        import collector
        reviews = json.loads((collector.BASE_DIR / "reviewed_catalog_offers.json").read_text())["offers"]
        def prices(retailer, day):
            result = collect_live(retailer, "WK53", 2026, lambda url: (0, "timeout", ""))
            rows = collector.merge_reviewed_offers(retailer, "WK53", 2026, result, reviews, dt.date(2026,12,day))
            return sorted(r["price_lei_kg"] for r in rows.values() if r["status"] == "VERIFIED")
        self.assertEqual(prices("Kaufland",28), [13.9,16.99,19.9,28.99])
        self.assertEqual(prices("Kaufland",30), [19.9,28.99])
        self.assertEqual(prices("Lidl",28), [28.9])
        with patch.object(collector, "fetch_http", side_effect=[(0,"timeout",""),(200,"","ok")]):
            self.assertEqual(collector.fetch_promo_source("https://endpoints.leaflets.schwarz/v4/flyer")[0],200)


if __name__ == '__main__':
    unittest.main()
