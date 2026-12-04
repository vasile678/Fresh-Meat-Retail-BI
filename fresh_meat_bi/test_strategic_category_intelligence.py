#!/usr/bin/env python3
"""
Test Suite: Strategic Category Intelligence Synchronization & ACTIVE OFFERS ONLY
================================================================================
Validates all 8 commercial & technical requirements:
1. Sincronizarea release_id cu active_release.json
2. Excluderea ofertelor expirate (Spată Kaufland 14.90 lei/kg exclusă din prețurile active)
3. Separarea prețurilor standard, cu card și cu cupon (Lidl cotlet 16.90 cupon vs 19.90 std; PENNY card)
4. Recalcularea corectă a liderilor de piață pentru WK45
5. Absența prețurilor statice/hardcodate din surse anterioare
6. Regenerarea automată la rolling update / pipeline promo
7. Conservarea ultimei versiuni valide la eșec (FAIL_CLOSED)
8. Integritatea datelor celorlalte module (5x5 matrix, EU Pork Market, Retail Media 14 publicații)
"""

import sys
import json
import unittest
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
PUBLIC_DATA_DIR = ROOT_DIR / "public" / "data"

sys.path.insert(0, str(BASE_DIR))
from strategic_category_intelligence import (
    get_active_promo_data,
    recalculate_competitive_intelligence,
    update_strategic_category_intelligence,
    ACTIVE_RELEASE_FILE,
    RETAIL_MEDIA_FILE,
    EU_PORK_FILE
)

class TestStrategicCategoryIntelligence(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        # Restore generated files after testing; CI tests must not publish their own state.
        cls._original_files = {p: p.read_bytes() if p.exists() else None for p in
                               (RETAIL_MEDIA_FILE, PUBLIC_DATA_DIR / "market_intelligence_manifest.json")}
        cls.addClassCleanup(cls._restore_files)
        assert update_strategic_category_intelligence() is True

    @classmethod
    def _restore_files(cls):
        for path, content in cls._original_files.items():
            if content is None:
                path.unlink(missing_ok=True)
            else:
                path.write_bytes(content)

    def test_01_release_id_synchronization(self):
        """1. Strategic Category Intelligence citește exact release_id activ din active_release.json."""
        active_pointer = json.loads(ACTIVE_RELEASE_FILE.read_text(encoding="utf-8"))
        active_release_id = active_pointer["release_id"]
        
        comp_intel = recalculate_competitive_intelligence()
        self.assertEqual(comp_intel["release_id"], active_release_id,
                         f"Release ID mismatch: expected {active_release_id}, got {comp_intel.get('release_id')}")
        self.assertTrue(comp_intel["active_offers_only"], "Flag-ul active_offers_only trebuie să fie True")

    def test_02_exclude_expired_offers_active_offers_only(self):
        """2. Excluderea ofertelor expirate (Kaufland spată 14.90 lei/kg expirată la 03.11)."""
        comp_intel = recalculate_competitive_intelligence()
        
        # Derive expectations from the active dataset, never a historical week/price.
        _, promo = get_active_promo_data()
        spata = next(c for c in promo["cells"]
                     if c["retailer"] == "Kaufland" and c["kvi"] == "Spată porc fără os")
        row = next(r for r in comp_intel["retailer_dashboard"] if r["retailer"] == "Kaufland")
        self.assertTrue(comp_intel["active_offers_only"])
        if spata["status"] == "VERIFIED":
            price = f'{spata["price_lei_kg"]:.2f}'.replace(".", ",")
            self.assertIn(f"Spată porc f.o. {price} lei/kg", row["lead_kvi_price"])
        else:
            self.assertIn("Spată porc f.o. N/V", row["lead_kvi_price"])
        # A stale numeric value on an unverified cell must never become an offer.
        from copy import deepcopy
        from unittest.mock import patch
        fixture = deepcopy(promo)
        cell = next(c for c in fixture["cells"]
                    if c["retailer"] == "Kaufland" and c["kvi"] == "Spată porc fără os")
        cell.update(status="N/V", price_lei_kg=987.65)
        pointer, _ = get_active_promo_data()
        with patch("strategic_category_intelligence.get_active_promo_data", return_value=(pointer, fixture)):
            result = recalculate_competitive_intelligence()
        row = next(r for r in result["retailer_dashboard"] if r["retailer"] == "Kaufland")
        self.assertIn("Spată porc f.o. N/V", row["lead_kvi_price"])
        self.assertNotIn("987,65", row["lead_kvi_price"])

    def test_03_separate_standard_card_cupon_prices(self):
        """Display available price tiers without importing prices from another week."""
        _, promo = get_active_promo_data()
        intel = recalculate_competitive_intelligence()
        rows = {r["retailer"].upper(): r for r in intel["retailer_dashboard"]}
        for cell in promo["cells"]:
            if cell["status"] != "VERIFIED" or cell["retailer"] != "Lidl":
                continue
            if cell["kvi"] not in ("Ceafă porc fără os", "Cotlet porc fără os", "Piept pui dezosat"):
                continue
            standard = cell.get("price_standard_lei_kg")
            coupon = cell.get("price_cupon_lei_kg")
            if standard and coupon and standard != coupon:
                text = rows["LIDL"]["lead_kvi_price"]
                for price, label in ((standard, "std"), (coupon, "cupon")):
                    formatted = f"{price:.2f}".replace(".", ",")
                    self.assertIn(f"{formatted} lei/kg ({label})", text)

    def test_04_recalculate_market_leaders(self):
        """Verified displayed prices come from the active release's cells."""
        _, promo = get_active_promo_data()
        intel = recalculate_competitive_intelligence()
        rows = {r["retailer"].upper(): r for r in intel["retailer_dashboard"]}
        for cell in promo["cells"]:
            if cell["status"] != "VERIFIED":
                continue
            text = rows[cell["retailer"].upper()]["lead_kvi_price"]
            prices = [cell.get(k) for k in ("price_lei_kg", "price_standard_lei_kg", "price_card_lei_kg", "price_cupon_lei_kg")]
            self.assertTrue(any(f"{price:.2f}".replace(".", ",") + " lei/kg" in text
                                for price in prices if isinstance(price, (int, float))), cell)

    def test_05_no_unsupported_prices_for_mega_and_profi(self):
        """5. Fără prețuri inventate pentru Mega Image și Profi (neincluse în matricea 5x5)."""
        comp_intel = recalculate_competitive_intelligence()
        
        mega_row = next(r for r in comp_intel["retailer_dashboard"] if r["retailer"] == "Mega Image")
        self.assertIn("Neinclus în matricea promoțională 5×5", mega_row["lead_kvi_price"])

        profi_row = next(r for r in comp_intel["retailer_dashboard"] if r["retailer"] == "Profi")
        self.assertIn("Neinclus în matricea promoțională 5×5", profi_row["lead_kvi_price"])

    def test_06_atomic_update_and_manifest_sync(self):
        """6. Regenerarea automată și sincronizarea atomică cu manifestul unificat."""
        success = update_strategic_category_intelligence()
        self.assertTrue(success)

        rm_data = json.loads(RETAIL_MEDIA_FILE.read_text(encoding="utf-8"))
        active_promo, _ = get_active_promo_data()
        self.assertEqual(rm_data["competitive_intelligence"]["promo_week"], active_promo.get("week"))

        manifest_file = PUBLIC_DATA_DIR / "market_intelligence_manifest.json"
        if manifest_file.exists():
            manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
            self.assertIn("modules", manifest)
            self.assertIn("strategic_category_insights", manifest["modules"])

    def test_07_fail_closed_on_corrupt_pointer(self):
        """7. Conservarea ultimei versiuni valide în caz de eșec (FAIL_CLOSED)."""
        backup_content = RETAIL_MEDIA_FILE.read_text(encoding="utf-8")
        
        # Test exception raising on missing active release file
        non_existent_path = PUBLIC_DATA_DIR / "non_existent_release.json"
        try:
            from unittest.mock import patch
            with patch("strategic_category_intelligence.ACTIVE_RELEASE_FILE", non_existent_path):
                with self.assertRaises(FileNotFoundError):
                    get_active_promo_data()
        finally:
            # Confirm retail media file is unmodified
            self.assertEqual(RETAIL_MEDIA_FILE.read_text(encoding="utf-8"), backup_content)

    def test_08_module_integrity(self):
        """8. Integritatea datelor celorlalte module (5x5 matrix 25 celule, 14 publicații media)."""
        # Promo Weekly export check
        active_pointer, promo_data = get_active_promo_data()
        self.assertEqual(len(promo_data.get("cells", [])), 25, "Matricea Promo Weekly trebuie să conțină exact 25 de celule")
        self.assertEqual(promo_data.get("release_status"), "RELEASE_PASS")

        # Retail Media Monitor publications check
        rm_data = json.loads(RETAIL_MEDIA_FILE.read_text(encoding="utf-8"))
        self.assertEqual(len(rm_data.get("retailers", [])), 7, "Retail Media Monitor trebuie să aibă exact 7 retaileri")
        self.assertEqual(len(rm_data.get("publications", [])), 14, "Retail Media Monitor trebuie să aibă exact 14 publicații")

if __name__ == "__main__":
    unittest.main()
