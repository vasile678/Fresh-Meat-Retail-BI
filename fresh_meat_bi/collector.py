#!/usr/bin/env python3
"""Live Promo Weekly collection and bound source receipts.
Inspect supported retailer JSON/SSR product payloads and independent catalog sources.
Require product identity, explicit mass unit, RON price and source validity dates.
Audit all 25 matrix cells; keep unverified evidence separate from numeric offers.
Historical prices and successful HTTP responses never establish a current offer.
"""

import sys
import os
import json
import re
import ssl
import gzip
import html
import urllib.request
import urllib.parse
import urllib.error
import hashlib
import datetime
import argparse
from pathlib import Path
from zoneinfo import ZoneInfo
from typing import Dict, List, Any, Tuple, Optional

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
PUBLIC_DATA_DIR = ROOT_DIR / "public" / "data"

def normalize_price_to_kg(price_val: Any, unit_str: Optional[str] = None) -> float:
    """
    Normalizes pricing strictly to lei/kg.
    Automates conversion from per-100g pricing (e.g. 1.79 lei/100 g -> 17.90 lei/kg),
    per-500g, and standard per-kg pricing.
    """
    if price_val is None:
        return 0.0
    if isinstance(price_val, str):
        p_clean = price_val.replace(",", ".").strip()
        m = re.search(r"(\d+(?:\.\d+)?)", p_clean)
        val = float(m.group(1)) if m else 0.0
    else:
        val = float(price_val)

    if unit_str:
        u_clean = unit_str.lower().strip()
        if "100" in u_clean and "g" in u_clean:
            return round(val * 10.0, 2)
        if "500" in u_clean and "g" in u_clean:
            return round(val * 2.0, 2)

    return round(val, 2)

CANONICAL_KVI = [
    "Spată porc fără os",
    "Pulpă porc fără os",
    "Cotlet porc fără os",
    "Ceafă porc fără os",
    "Piept pui dezosat"
]

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 FreshMeatBI/3.0"

def fetch_http(url: str, timeout: int = 10) -> Tuple[int, str, str]:
    """
    Fetches URL with automatic GZIP decompression and SSL context.
    """
    ctx = ssl.create_default_context()
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/xml,application/json;q=0.9,*/*;q=0.8",
            "Accept-Encoding": "gzip, deflate",
            "Accept-Language": "ro-RO,ro;q=0.9,en;q=0.8"
        }
    )
    try:
        with urllib.request.urlopen(req, context=ctx, timeout=timeout) as resp:
            status = resp.status
            raw = resp.read()
            # Handle gzip
            if resp.info().get("Content-Encoding") == "gzip" or raw[:2] == b"\x1f\x8b":
                try:
                    text = gzip.decompress(raw).decode("utf-8", errors="ignore")
                except Exception:
                    text = raw.decode("utf-8", errors="ignore")
            else:
                text = raw.decode("utf-8", errors="ignore")
            return status, "OK", text
    except urllib.error.HTTPError as e:
        return e.code, f"HTTP_{e.code}", ""
    except urllib.error.URLError as e:
        return 0, f"URL_ERROR_{e.reason}", ""
    except Exception as e:
        return 0, f"ERROR_{type(e).__name__}", ""

# ==============================================================================
# MULTI-SOURCE HIERARCHY REGISTRY (Promo Weekly)
# Tier 1: Official Retailer Catalogs & APIs
# Tier 2: Independent Catalog Aggregators, Retail Press & Price Comparators
# ==============================================================================
SECONDARY_PROMO_SOURCES = {
    "Lidl": [
        {"name": "Kimbino Cataloage Lidl", "url": "https://www.kimbino.ro/lidl/catalog-nou/", "type": "AGGREGATOR"},
        {"name": "OferteCatalog Lidl", "url": "https://www.ofertecatalog.ro/lidl-catalog-nou.html", "type": "AGGREGATOR"},
        {"name": "Retail-FMCG Promo Monitor", "url": "https://www.retail-fmcg.ro/promotii-retail/", "type": "INDUSTRY_PRESS"}
    ],
    "Kaufland": [
        {"name": "Kimbino Cataloage Kaufland", "url": "https://www.kimbino.ro/kaufland/catalog-saptamanal/", "type": "AGGREGATOR"},
        {"name": "OferteCatalog Kaufland", "url": "https://www.ofertecatalog.ro/kaufland-catalog-nou.html", "type": "AGGREGATOR"},
        {"name": "Retail-FMCG Promo Monitor", "url": "https://www.retail-fmcg.ro/promotii-retail/", "type": "INDUSTRY_PRESS"}
    ],
    "PENNY": [
        {"name": "Kimbino Cataloage PENNY", "url": "https://www.kimbino.ro/penny/catalog-nou/", "type": "AGGREGATOR"},
        {"name": "OferteCatalog PENNY", "url": "https://www.ofertecatalog.ro/penny-catalog-nou.html", "type": "AGGREGATOR"},
        {"name": "Retail-FMCG Promo Monitor", "url": "https://www.retail-fmcg.ro/promotii-retail/", "type": "INDUSTRY_PRESS"}
    ],
    "Carrefour": [
        {"name": "Kimbino Cataloage Carrefour", "url": "https://www.kimbino.ro/carrefour/catalog-nou/", "type": "AGGREGATOR"},
        {"name": "OferteCatalog Carrefour", "url": "https://www.ofertecatalog.ro/carrefour-catalog-nou.html", "type": "AGGREGATOR"},
        {"name": "Retail-FMCG Promo Monitor", "url": "https://www.retail-fmcg.ro/promotii-retail/", "type": "INDUSTRY_PRESS"}
    ],
    "Auchan": [
        {"name": "Kimbino Cataloage Auchan", "url": "https://www.kimbino.ro/auchan/catalog-nou/", "type": "AGGREGATOR"},
        {"name": "OferteCatalog Auchan", "url": "https://www.ofertecatalog.ro/auchan-catalog-nou.html", "type": "AGGREGATOR"},
        {"name": "Retail-FMCG Promo Monitor", "url": "https://www.retail-fmcg.ro/promotii-retail/", "type": "INDUSTRY_PRESS"}
    ]
}

def get_week_date_bounds(target_week: str, target_year: int = None):
    year = target_year if target_year is not None else datetime.datetime.now(ZoneInfo("Europe/Bucharest")).isocalendar().year
    mon = datetime.date.fromisocalendar(year, int(target_week.removeprefix("WK")), 1)
    sun = mon + datetime.timedelta(days=6)
    mid_start, mid_end = mon - datetime.timedelta(days=5), mon + datetime.timedelta(days=1)
    return mon, sun, f"{mon:%d.%m.%Y}–{sun:%d.%m.%Y}", f"{mid_start:%d.%m.%Y}–{mid_end:%d.%m.%Y}"


def merge_reviewed_offers(retailer, target_week, year, result, reviews, as_of):
    from live_promo_sources import validate_offer, price_per_kg
    for review in reviews:
        if review.get("retailer") != retailer:
            continue
        try:
            offer = review["offer"]
            kvi, price, start, end = validate_offer(offer, target_week, year)
            reviewed = datetime.datetime.fromisoformat(review["reviewed_at"])
            if not (as_of <= end and reviewed.date() <= as_of):
                continue
            url = review["source"]
            host = urllib.parse.urlparse(url).hostname
            allowed = {"Lidl": {"www.lidl.ro", "imgproxy.leaflets.schwarz"}, "PENNY": {"www.penny.ro"}}
            method = review.get("review_method")
            secondary = retailer == "Kaufland" and (
                (method == "REVIEWED_CATALOG_MIRROR" and url.startswith("https://akcios-ujsag.hu/uploads/") and ".pdf#" in url)
                or (method == "OPERATOR_CONFIRMED_REPORT" and url.startswith("Promo Weekly ") and review["publication_source"] == url)
            )
            if not secondary and (urllib.parse.urlparse(url).scheme != "https" or host not in allowed.get(retailer, set())):
                continue
            if not secondary and method not in {"DIRECT_VISUAL_REVIEW_OF_OFFICIAL_CATALOG_PAGE", "DIRECT_REVIEW_OF_OFFICIAL_PRODUCT_TILE"}:
                continue
            current = result[kvi]
            if current.get("status") == "VERIFIED" and (
                current["price_lei_kg"] <= price or (secondary and not current.get("fallback_used"))
            ):
                continue
            record = dict(current, status="VERIFIED", exact_product=offer["name"], price_lei_kg=price,
                          validity=f"{start:%d.%m.%Y}–{end:%d.%m.%Y}", source=url,
                          source_date=reviewed.date().isoformat(), checked_at=review["reviewed_at"],
                          sources_checked=list(dict.fromkeys(current.get("sources_checked", []) + [url, review["publication_source"]])),
                          result=f"VERIFIED: {price} lei/kg; {method}; {start}/{end}",
                          confirmation_level="CONFIRMAT PRIMAR", source_hierarchy="NIVEL_1_PRIMAR",
                          fallback_used=False, conditions=offer["conditions"], mechanic=offer["mechanic"],
                          discount=offer.get("discount") or "—", evidence={"offer": offer, "source_url": url,
                          "publication_source": review["publication_source"], "review_method": review["review_method"],
                          "checked_at": review["reviewed_at"]})
            for key in ("price_card_lei_kg", "price_standard_lei_kg", "mechanic_type", "catalog_page", "catalog_id", "note", "fallback_source", "fallback_details"):
                record.pop(key, None)
            if secondary:
                record.update(confirmation_level="CONFIRMAT SECUNDAR", source_hierarchy="NIVEL_2_SECUNDAR",
                              fallback_used=True, fallback_source=url, fallback_details=method)
            standard = offer.get("standard_price")
            record["price_standard_lei_kg"] = price_per_kg(standard, offer["unit"]) if standard is not None else price
            if offer.get("card"):
                record["price_card_lei_kg"] = price
                record["mechanic_type"] = "LIDL_PLUS_CARD" if retailer == "Lidl" else "PENNY_CARD"
            for key in ("catalog_page", "catalog_id"):
                if offer.get(key):
                    record[key] = offer[key]
            result[kvi] = record
        except (ValueError, TypeError, KeyError, OverflowError):
            continue
    return result


def fetch_promo_source(url):
    flyer = url.startswith("https://endpoints.leaflets.schwarz/")
    response = fetch_http(url, timeout=10 if flyer else 5)
    if flyer and response[0] in (0, 502, 503, 504):
        return fetch_http(url, timeout=15)
    return response


def _collect_live_retailer(retailer, target_week, period_str, simulate_primary_down=False, target_year=None):
    from live_promo_sources import collect_live
    years = re.findall(r"\b(20\d{2})\b", period_str)
    year = target_year if target_year is not None else int(years[-1]) if years else datetime.datetime.now(ZoneInfo("Europe/Bucharest")).isocalendar().year
    result = collect_live(retailer, target_week, year, fetch_promo_source,
                        SECONDARY_PROMO_SOURCES.get(retailer, [])[:2], simulate_primary_down)
    review_path = BASE_DIR / "reviewed_catalog_offers.json"
    if review_path.exists() and not simulate_primary_down:
        reviews = json.loads(review_path.read_text(encoding="utf-8")).get("offers", [])
        result = merge_reviewed_offers(retailer, target_week, year, result, reviews, datetime.datetime.now(ZoneInfo("Europe/Bucharest")).date())
    return result


def collect_lidl(target_week, period_str, simulate_primary_down=False, target_year=None):
    return _collect_live_retailer("Lidl", target_week, period_str, simulate_primary_down, target_year)


def collect_kaufland(target_week, period_str, simulate_primary_down=False, target_year=None):
    return _collect_live_retailer("Kaufland", target_week, period_str, simulate_primary_down, target_year)


def collect_penny(target_week, period_str, simulate_primary_down=False, target_year=None):
    return _collect_live_retailer("PENNY", target_week, period_str, simulate_primary_down, target_year)


def collect_carrefour(target_week, period_str, simulate_primary_down=False, target_year=None):
    return _collect_live_retailer("Carrefour", target_week, period_str, simulate_primary_down, target_year)


def collect_auchan(target_week, period_str, simulate_primary_down=False, target_year=None):
    return _collect_live_retailer("Auchan", target_week, period_str, simulate_primary_down, target_year)


def execute_autonomous_collector(target_week: str, target_year: int, simulate_primary_down: bool = False) -> Dict[str, Any]:
    """
    Executes full multi-method collection and 25/25 cell matrix audit.
    Supports simulate_primary_down to test secondary fallback path.
    """
    target_week = target_week.upper()
    m = re.fullmatch(r"WK(\d{1,2})", target_week)
    if not m:
        raise ValueError("Invalid ISO week: " + target_week)
    week_num = int(m.group(1))
    
    mon = datetime.date.fromisocalendar(target_year, week_num, 1)
    sun = datetime.date.fromisocalendar(target_year, week_num, 7)
    months_ro = {
        1: "IAN", 2: "FEB", 3: "MAR", 4: "APR", 5: "MAI", 6: "IUN",
        7: "IUL", 8: "AUG", 9: "SEP", 10: "OCT", 11: "NOI", 12: "DEC"
    }
    if mon.year != sun.year:
        period_str = f"{mon.day:02d} {months_ro[mon.month]} {mon.year} – {sun.day:02d} {months_ro[sun.month]} {sun.year}"
    elif mon.month == sun.month:
        period_str = f"{mon.day:02d}–{sun.day:02d} {months_ro[mon.month]} {target_year}"
    else:
        period_str = f"{mon.day:02d} {months_ro[mon.month]} – {sun.day:02d} {months_ro[sun.month]} {target_year}"
    iso_window = f"{mon.isoformat()}/{sun.isoformat()}"
    
    print(f"\n=================================================================")
    print(f" AUTONOMOUS MULTI-METHOD COLLECTOR ENGINE v4.0 (LIVE EVIDENCE)")
    print(f" Target: {target_week} {target_year} ({period_str}) | Simulated Primary Down: {simulate_primary_down}")
    print(f"=================================================================")
    
    # Independent retailer sources can be inspected concurrently without shared writes.
    from concurrent.futures import ThreadPoolExecutor
    collectors = [("Lidl", collect_lidl), ("Kaufland", collect_kaufland),
                  ("PENNY", collect_penny), ("Carrefour", collect_carrefour), ("Auchan", collect_auchan)]
    with ThreadPoolExecutor(max_workers=5) as pool:
        pending = {}
        for index, (retailer, collect) in enumerate(collectors, 1):
            print(f"[{index}/5] Executing {retailer} live evidence collector ...")
            pending[retailer] = pool.submit(collect, target_week, period_str,
                                            simulate_primary_down=simulate_primary_down, target_year=target_year)
        retailers_data = {retailer: future.result() for retailer, future in pending.items()}
    CANONICAL_RETAILERS = ["Kaufland", "Lidl", "PENNY", "Carrefour", "Auchan"]

    cells = []
    research_audit_cells = []
    verified_count = 0
    nv_count = 0
    nc_count = 0
    
    classification_counts = {
        "confirmat_primar": 0,
        "confirmat_secundar": 0,
        "neconfirmat": 0,
        "indisponibil": 0
    }
    fallback_events = []
    primary_sources = set()
    secondary_sources = set()
    is_fallback_engaged = False
    
    print("\n-----------------------------------------------------------------")
    print(" MATRIX AUDIT RESULTS (25 CELLS):")
    print("-----------------------------------------------------------------")
    
    for ret in CANONICAL_RETAILERS:
        ret_dict = retailers_data[ret]
        ret_v = 0
        ret_nv = 0
        ret_nc = 0
        for kvi in CANONICAL_KVI:
            audit = ret_dict[kvi]
            status = audit["status"]
            conf_level = audit.get("confirmation_level")
            if not conf_level:
                if status == "VERIFIED":
                    conf_level = "CONFIRMAT SECUNDAR" if audit.get("fallback_used") else "CONFIRMAT PRIMAR"
                elif status == "N/V":
                    conf_level = "INDISPONIBIL"
                else:
                    conf_level = "NECONFIRMAT"
                    
            if conf_level == "CONFIRMAT PRIMAR":
                classification_counts["confirmat_primar"] += 1
                primary_sources.add(f"{ret} România (Oficial)")
            elif conf_level == "CONFIRMAT SECUNDAR":
                classification_counts["confirmat_secundar"] += 1
                is_fallback_engaged = True
                sec_src = audit.get("fallback_source", "Sursă secundară")
                secondary_sources.add(f"{ret} – {sec_src}")
                fallback_events.append({
                    "retailer": ret,
                    "kvi": kvi,
                    "primary_issue": audit.get("fallback_details", "Sursă primară indisponibilă"),
                    "secondary_source": sec_src,
                    "confirmation_level": "CONFIRMAT SECUNDAR",
                    "price_lei_kg": audit.get("price_lei_kg")
                })
            elif conf_level == "INDISPONIBIL":
                classification_counts["indisponibil"] += 1
                if audit.get("fallback_used"):
                    is_fallback_engaged = True
                    secondary_sources.add(f"{ret} – {audit.get('fallback_source', 'Sursă secundară')}")
                else:
                    primary_sources.add(f"{ret} România (Oficial)")
            else:
                classification_counts["neconfirmat"] += 1
                
            if status == "VERIFIED":
                verified_count += 1
                ret_v += 1
            elif status == "N/V":
                nv_count += 1
                ret_nv += 1
            else:
                nc_count += 1
                ret_nc += 1
                
            cell_entry = {
                "retailer": ret,
                "kvi": kvi,
                "status": status,
                "confirmation_level": conf_level,
                "source_hierarchy": audit.get("source_hierarchy", "NIVEL_1_PRIMAR"),
                "fallback_used": audit.get("fallback_used", False),
                "source": audit.get("source", f"{ret} România – catalog oficial {target_week}"),
                "source_date": audit.get("source_date", datetime.date.today().isoformat())
            }
            if audit.get("evidence"):
                cell_entry["evidence"] = audit["evidence"]
            if audit.get("conditions"):
                cell_entry["conditions"] = audit["conditions"]
            if audit.get("fallback_source"):
                cell_entry["fallback_source"] = audit.get("fallback_source")
            if audit.get("fallback_details"):
                cell_entry["fallback_details"] = audit.get("fallback_details")
                
            if status == "VERIFIED":
                cell_entry["price_lei_kg"] = audit["price_lei_kg"]
                cell_entry["validity"] = audit["validity"]
                cell_entry["exact_product"] = audit["exact_product"]
                cell_entry["discount"] = audit.get("discount") or "—"
                cell_entry["mechanic"] = audit.get("mechanic", "promoție catalog")
                if audit.get("price_card_lei_kg") is not None:
                    cell_entry["price_card_lei_kg"] = audit["price_card_lei_kg"]
                if "price_standard_lei_kg" in audit and audit["price_standard_lei_kg"] is not None:
                    cell_entry["price_standard_lei_kg"] = audit["price_standard_lei_kg"]
                if "price_cupon_lei_kg" in audit and audit["price_cupon_lei_kg"] is not None:
                    cell_entry["price_cupon_lei_kg"] = audit["price_cupon_lei_kg"]
                if "mechanic_type" in audit and audit["mechanic_type"] is not None:
                    cell_entry["mechanic_type"] = audit["mechanic_type"]
                if "region" in audit and audit["region"] is not None:
                    cell_entry["region"] = audit["region"]
                if "catalog_page" in audit and audit["catalog_page"] is not None:
                    cell_entry["catalog_page"] = audit["catalog_page"]
                if "catalog_id" in audit and audit["catalog_id"] is not None:
                    cell_entry["catalog_id"] = audit["catalog_id"]
            elif status == "N/V":
                cell_entry["note"] = audit.get("note", "nicio ofertă confirmată în catalog")
            else:
                cell_entry["error"] = audit.get("result", "Eroare colectare")
                
            cells.append(cell_entry)
            
            research_audit_cells.append({
                "retailer": ret,
                "kvi": kvi,
                "checked_at": audit["checked_at"],
                "sources_checked": audit["sources_checked"],
                "confirmation_level": conf_level,
                "source_hierarchy": audit.get("source_hierarchy", "NIVEL_1_PRIMAR"),
                "fallback_used": audit.get("fallback_used", False),
                "result": audit["result"],
                "evidence": audit.get("evidence", {})
            })
            
        print(f"  {ret:10s} -> VERIFIED: {ret_v} | N/V: {ret_nv} | NC: {ret_nc}")
        
    print("-----------------------------------------------------------------")
    print(f" TOTAL MATRIX: {len(cells)}/25 celule")
    print(f" VERIFIED: {verified_count} | N/V: {nv_count} | NC: {nc_count}")
    print(f" CLASSIFICATIONS -> PRIMAR: {classification_counts['confirmat_primar']} | SECUNDAR: {classification_counts['confirmat_secundar']} | INDISPONIBIL: {classification_counts['indisponibil']} | NC: {classification_counts['neconfirmat']}")
    print(f" FALLBACK ACTIVE: {is_fallback_engaged} ({len(fallback_events)} events)")
    print("-----------------------------------------------------------------")
    
    # Candidate canonical lock
    canonical_lock = {
        "schema_version": "2.5",
        "week": target_week,
        "year": target_year,
        "iso_week_dates": iso_window,
        "calendar_period": period_str,
        "research_window": f"{period_str} ({target_week} ±3 zile)",
        "coverage_checked": "25/25",
        "retailers": CANONICAL_RETAILERS,
        "kvi": CANONICAL_KVI,
        "classification_counts": classification_counts,
        "is_fallback_engaged": is_fallback_engaged,
        "fallback_events": fallback_events,
        "primary_sources": sorted(list(primary_sources)),
        "secondary_sources": sorted(list(secondary_sources)),
        "reconciliation": "PASS" if nc_count == 0 else "FAIL",
        "cells": cells
    }
    
    lock_json_str = json.dumps(canonical_lock, indent=2, ensure_ascii=False)
    dataset_sha256 = hashlib.sha256(lock_json_str.encode("utf-8")).hexdigest()
    
    research_receipt = {
        "status": "PASS" if nc_count == 0 else "FAIL",
        "coverage": "25/25",
        "dataset_sha256": dataset_sha256,
        "week": target_week,
        "year": target_year,
        "verified_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "classification_counts": classification_counts,
        "is_fallback_engaged": is_fallback_engaged,
        "cells": research_audit_cells
    }
    
    reconciliation_receipt = {
        "status": "PASS" if nc_count == 0 else "FAIL",
        "dataset_sha256": dataset_sha256,
        "week": target_week,
        "year": target_year,
        "reconciled_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "conflict_count": nc_count,
        "classification_counts": classification_counts,
        "resolution": "ALL_CELLS_RECONCILED" if nc_count == 0 else "CONFLICTS_OR_UNVERIFIED_PRESENT"
    }
    
    # Release eligibility:
    # 25/25 coverage, NC == 0, and verified_count > 0!
    release_eligible = (len(cells) == 25) and (nc_count == 0) and (verified_count > 0)
    
    return {
        "target_week": target_week,
        "target_year": target_year,
        "period_str": period_str,
        "coverage": f"{len(cells)}/25",
        "verified_count": verified_count,
        "nv_count": nv_count,
        "nc_count": nc_count,
        "classification_counts": classification_counts,
        "fallback_events": fallback_events,
        "primary_sources": sorted(list(primary_sources)),
        "secondary_sources": sorted(list(secondary_sources)),
        "is_fallback_engaged": is_fallback_engaged,
        "release_eligible": release_eligible,
        "dataset_sha256": dataset_sha256,
        "canonical_lock": canonical_lock,
        "research_receipt": research_receipt,
        "reconciliation_receipt": reconciliation_receipt
    }

def main():
    parser = argparse.ArgumentParser(description="Autonomous Collector Engine v3.5 Multi-Source")
    parser.add_argument("--week", default=f"WK{datetime.datetime.now(ZoneInfo('Europe/Bucharest')).isocalendar().week:02d}", help="Target ISO week")
    parser.add_argument("--year", type=int, default=datetime.datetime.now(ZoneInfo("Europe/Bucharest")).isocalendar().year, help="Target ISO year")
    parser.add_argument("--simulate-primary-down", action="store_true", help="Simulate primary sources down and test secondary fallback")
    parser.add_argument("--save-candidates", action="store_true", help="Save candidate JSON files")
    args = parser.parse_args()
    
    summary = execute_autonomous_collector(args.week, args.year, simulate_primary_down=args.simulate_primary_down)
    if args.save_candidates:
        lock_file = BASE_DIR / f"PROMO_WEEKLY_CANONICAL_LOCK_{args.week}.json"
        research_file = BASE_DIR / f"RESEARCH_RECEIPT_{args.week}.json"
        reconcil_file = BASE_DIR / f"RECONCILIATION_RECEIPT_{args.week}.json"
        
        lock_file.write_text(json.dumps(summary["canonical_lock"], indent=2, ensure_ascii=False), encoding="utf-8")
        research_file.write_text(json.dumps(summary["research_receipt"], indent=2, ensure_ascii=False), encoding="utf-8")
        reconcil_file.write_text(json.dumps(summary["reconciliation_receipt"], indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"[SAVED] Candidate files saved for {args.week} (SHA-256: {summary['dataset_sha256']})")
        
    print(f"\n[DECISION] Release Eligible: {summary['release_eligible']} (FAIL_CLOSED: {not summary['release_eligible']})")

if __name__ == "__main__":
    main()
