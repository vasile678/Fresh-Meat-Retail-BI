import { test } from "node:test";
import assert from "node:assert/strict";
import { add } from "../scripts/market-history.mjs";
const meta = { week: "WK52", year: 2026, release_status: "RELEASE_PASS" };
const cell = {
  status: "VERIFIED",
  source: "catalog",
  price_lei_kg: 12,
  retailer: "A",
  kvi: "X",
};
const raw = {
  sha: "abc",
  bi_dashboard: {
    ...meta,
    kvi: ["X"],
    retailers: ["A"],
    cells: [
      cell,
      { ...cell, price_lei_kg: 13 },
      { ...cell, status: "N/V", price_lei_kg: 1 },
      { ...cell, source: "", price_lei_kg: 2 },
    ],
  },
};
test("one verified minimum per pair, repeat safe", () => {
  const db = {};
  add(db, raw);
  const saved = JSON.stringify(db);
  add(db, raw);
  assert.equal(JSON.stringify(db), saved);
  assert.deepEqual(
    db["2026-12-21"].promo.value.offers.map((x) => x.price),
    [12],
  );
});
test("reject failed releases and stale quotations", () => {
  const db = {};
  add(db, { bi_dashboard: { ...raw.bi_dashboard, release_status: "FAIL" } });
  assert.deepEqual(db, {});
  add(db, {
    eu_pork_market: {
      ...meta,
      rows: [
        {
          ...cell,
          quotation_date: "12.11.2026",
          market: "A",
          unit: "€/kg",
          price: 1,
        },
      ],
    },
  });
  assert.deepEqual(db["2026-12-21"].eu.value, []);
});
