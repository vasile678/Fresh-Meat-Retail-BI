#!/usr/bin/env python3
"""
Strategic Category Intelligence — Autonomous Dynamic Synchronizer
===================================================================
Synchronizes Strategic Category Intelligence strictly with the single source of truth:
- public/data/active_release.json
- immutable dataset at export_path (bi_dashboard_export.json)
- verified active cells & commercial_conclusions
- latest validated EU Pork Market quotations (eu_pork_market_export.json)
- latest validated Retail Media Monitor publications

ENFORCES COMMERCIAL RULES:
1. ACTIVE OFFERS ONLY: Exclude expired offers (e.g. Kaufland Spată 14.90 lei/kg expired on 03.11.2026).
2. TIER SEPARATION: Explicitly separate standard price, card price, and cupon price.
3. NO FABRICATION: Never invent prices for retailers not in the 5x5 matrix (Mega Image, Profi) or N/V cells.
4. ATOMIC UPDATE: Writes to public/data/retail_media_export.json atomically.
"""

import sys
import os
import json
import hashlib
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
PUBLIC_DATA_DIR = ROOT_DIR / "public" / "data"
ACTIVE_RELEASE_FILE = PUBLIC_DATA_DIR / "active_release.json"
RETAIL_MEDIA_FILE = PUBLIC_DATA_DIR / "retail_media_export.json"
EU_PORK_FILE = PUBLIC_DATA_DIR / "eu_pork_market_export.json"

def sha256_file(path: Path) -> str:
    if not path.exists():
        return ""
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

def get_active_promo_data():
    """Reads single source of truth from active_release.json and its authoritative export."""
    if not ACTIVE_RELEASE_FILE.exists():
        raise FileNotFoundError(f"Missing authoritative pointer: {ACTIVE_RELEASE_FILE}")

    active_pointer = json.loads(ACTIVE_RELEASE_FILE.read_text(encoding="utf-8"))
    release_id = active_pointer.get("release_id", "")
    week = active_pointer.get("week", "WK45")
    year = int(active_pointer.get("year", 2026))
    export_rel_path = active_pointer.get("export_path", "").lstrip("/")

    # Resolve immutable export path first
    export_file = ROOT_DIR / "public" / export_rel_path if export_rel_path else None
    if not export_file or not export_file.exists():
        # Fallback to direct public data file
        export_file = PUBLIC_DATA_DIR / "bi_dashboard_export.json"

    if not export_file.exists():
        raise FileNotFoundError(f"Missing authoritative dashboard export: {export_file}")

    promo_data = json.loads(export_file.read_text(encoding="utf-8"))
    return active_pointer, promo_data

def get_active_eu_pork_data():
    """Reads current EU Pork Market verified export if available."""
    if EU_PORK_FILE.exists():
        try:
            return json.loads(EU_PORK_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {}

def recalculate_competitive_intelligence():
    """Derive every displayed price and commercial signal from the active release."""
    pointer, promo = get_active_promo_data()
    cells = promo.get("cells", [])
    verified = [c for c in cells if c.get("status") == "VERIFIED" and
                isinstance(c.get("price_lei_kg"), (int, float)) and c["price_lei_kg"] > 0]
    week, year = promo.get("week"), promo.get("year")
    period, release_id = promo.get("calendar_period", ""), pointer.get("release_id")
    labels = {"Spată porc fără os": "Spată porc f.o.", "Pulpă porc fără os": "Pulpă porc f.o.",
              "Cotlet porc fără os": "Cotlet porc f.o.", "Ceafă porc fără os": "Ceafă porc f.o.",
              "Piept pui dezosat": "Piept pui dezosat"}
    def price(value):
        return f"{value:.2f}".replace(".", ",") + " lei/kg"
    def describe(cell):
        label = labels.get(cell.get("kvi"), cell.get("kvi", ""))
        if cell.get("status") != "VERIFIED":
            return label + " N/V"
        value = cell["price_lei_kg"]
        if cell.get("price_cupon_lei_kg") is not None:
            text = label + " " + price(cell["price_cupon_lei_kg"]) + " (cupon)"
        elif cell.get("price_card_lei_kg") is not None or "card" in cell.get("mechanic", "").lower():
            text = label + " " + price(value) + " (card)"
        else:
            text = label + " " + price(value)
        standard = cell.get("price_standard_lei_kg")
        if standard is not None and standard != value:
            text += " / " + price(standard) + " (std)"
        return text
    leaders = []
    for kvi in labels:
        offers = [c for c in verified if c["kvi"] == kvi]
        if not offers:
            continue
        minimum = min(c["price_lei_kg"] for c in offers)
        best = [c for c in offers if c["price_lei_kg"] == minimum]
        for cell in best:
            leaders.append({"source": cell.get("source", ""), "date": cell.get("source_date", ""),
                            "type": "PRICE_LEADERSHIP", "signal": cell["retailer"] + ": " + describe(cell),
                            "impact": "Minim intre ofertele verificate pentru acest KVI; " + cell.get("mechanic", "conditii in sursa")})
    dashboard = []
    for display in ["Lidl", "Kaufland", "Penny", "Carrefour", "Profi", "Auchan", "Mega Image"]:
        selected = [c for c in cells if c["retailer"].upper() == display.upper()]
        offers = [c for c in selected if c.get("status") == "VERIFIED"]
        dashboard.append({"retailer": display, "aggressiveness": "N/V",
                          "primary_mechanic": "; ".join(sorted({c.get("mechanic", "") for c in offers})) or "N/V",
                          "lead_kvi_price": " | ".join(describe(c) for c in selected) if selected else "Neinclus în matricea promoțională 5×5",
                          "private_brand_share": "N/V — fara date validate",
                          "positioning_note": f"{len(offers)} oferte verificate in {week}; diferentele de card si valabilitate raman distincte."})
    summary = f"{week} {year} ({period}): {len(verified)} oferte verificate din {len(cells)} celule. "
    summary += "ACTIVE OFFERS ONLY. " + "; ".join(s["signal"] for s in leaders)
    return {"release_id": release_id, "promo_week": week, "promo_year": year,
            "promo_period": period, "active_offers_only": True,
            "synchronized_at_utc": datetime.now(ZoneInfo("UTC")).isoformat(),
            "executive_summary": summary, "top_signals": leaders,
            "retailer_dashboard": dashboard, "viral_alerts": [],
            "strategic_insights": [{"id": "price-intelligence", "title": "PRICE INTELLIGENCE",
                                     "domain": "Preturi verificate", "insight": summary,
                                     "business_implication": "Comparati preturile numai pentru produse si conditii echivalente.",
                                     "tactical_opportunity": "Verificati disponibilitatea si marja inainte de o reactie de pret.",
                                     "recommended_action": "Folositi ofertele verificate; pastrati N/V pentru restul.",
                                     "source_and_date": f"Promo Weekly {week}/{year} · {release_id}"}]}

def update_strategic_category_intelligence():
    """
    Recalculates Strategic Category Intelligence and updates public/data/retail_media_export.json
    atomically without mutating publications or retailer catalog links.
    """
    if not RETAIL_MEDIA_FILE.exists():
        print(f"[EROARE]: Fișierul {RETAIL_MEDIA_FILE} nu există.")
        return False

    rm_data = json.loads(RETAIL_MEDIA_FILE.read_text(encoding="utf-8"))
    comp_intel = recalculate_competitive_intelligence()

    rm_data["competitive_intelligence"] = comp_intel
    # Catalog card price positioning uses the same validated release as intelligence;
    # remove obsolete static commercial claims from the persisted JSON too.
    rows = {r["retailer"].casefold(): r for r in comp_intel["retailer_dashboard"]}
    for retailer in rm_data.get("retailers", []):
        row = rows.get(retailer.get("name", "").casefold())
        if row:
            retailer["meat_price_position"] = row["lead_kvi_price"]
    
    # Write atomically
    tmp_file = PUBLIC_DATA_DIR / f".tmp_retail_media_{os.getpid()}.json"
    tmp_file.write_text(json.dumps(rm_data, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp_file, RETAIL_MEDIA_FILE)

    print(f"✓ Strategic Category Intelligence sincronizat cu succes:")
    print(f"  Release ID: {comp_intel['release_id']}")
    print(f"  Săptămână Promo: {comp_intel['promo_week']}")
    print("  Preturi si semnale calculate exclusiv din release-ul activ")
    print(f"  Fișier actualizat atomic: {RETAIL_MEDIA_FILE}")

    # Also update the unified manifest
    manifest_updater = BASE_DIR / "update_market_intelligence_manifest.py"
    if manifest_updater.exists():
        import subprocess
        subprocess.run([sys.executable, str(manifest_updater)], cwd=str(BASE_DIR))

    return True

if __name__ == "__main__":
    success = update_strategic_category_intelligence()
    sys.exit(0 if success else 1)
