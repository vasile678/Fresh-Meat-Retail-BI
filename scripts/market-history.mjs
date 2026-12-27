import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const day = 86400000;
function monday(date) {
  const d = new Date(date);
  if (!Number.isFinite(+d)) return null;
  return new Date(+d - ((d.getUTCDay() + 6) % 7) * day)
    .toISOString()
    .slice(0, 10);
}
function period(x) {
  if (
    x?.release_status !== "RELEASE_PASS" ||
    !/^WK(0[1-9]|[1-4]\d|5[0-3])$/.test(x.week) ||
    !/^20\d\d$/.test(x.year)
  )
    return;
  const start =
    Date.parse(monday(x.year + "-01-04")) +
    (Number(x.week.slice(2)) - 1) * 7 * day;
  if (new Date(start + 3 * day).getUTCFullYear() === Number(x.year))
    return monday(start);
}
function number(v) {
  const n = Number(String(v).replace(",", "."));
  return n > 0 && Number.isFinite(n) ? n : null;
}
function sourced(s) {
  return typeof s === "string" && s.trim() && s !== "N/V";
}
export function add(
  db,
  { sha, bi_dashboard: p, eu_pork_market: e, retail_media: m },
) {
  function put(date, key, value) {
    if (!date) return;
    const row = (db[date] ??= {});
    if (JSON.stringify(row[key]?.value) !== JSON.stringify(value))
      row[key] = { sha, value };
  }
  if (period(p) && p.cells?.length && p.kvi?.length && p.retailers?.length) {
    const offers = new Map();
    for (const c of p.cells) {
      const price = number(c.price_lei_kg);
      if (
        !p.kvi.includes(c.kvi) ||
        !p.retailers.includes(c.retailer) ||
        !price ||
        c.status !== "VERIFIED" ||
        !sourced(c.source)
      )
        continue;
      const id = JSON.stringify([c.kvi, c.retailer]);
      if (offers.has(id) && offers.get(id).price <= price) continue;
      offers.set(id, {
        item: c.kvi,
        shop: c.retailer,
        price,
        card: number(c.price_card_lei_kg),
        standard: number(c.price_standard_lei_kg),
        source: c.source,
        date: c.source_date,
        validity: c.validity,
        region: c.region,
        mechanic: c.mechanic,
      });
    }
    put(period(p), "promo", {
      items: p.kvi,
      shops: p.retailers,
      offers: [...offers.values()],
    });
  }
  if (period(e) && e.rows?.length) {
    const quotes = [];
    for (const r of e.rows) {
      const price = number(r.price),
        source = r.source_url || r.source;
      if (
        !price ||
        r.status !== "VERIFIED" ||
        !r.market ||
        !r.unit ||
        !sourced(source)
      )
        continue;
      const date = r.quotation_date;
      if (
        /^\d\d\.\d\d\.\d{4}$/.test(date) &&
        monday(date.split(".").reverse().join("-")) !== period(e)
      )
        continue;
      quotes.push({
        market: r.market,
        price,
        unit: r.unit,
        source,
        date: date || r.source_date,
      });
    }
    put(period(e), "eu", quotes);
  }
  if (
    m?.status === "ACTIVE_MONITORED" &&
    m.updated_date &&
    Number.isInteger(m.total_verified_articles)
  )
    put(monday(m.updated_date.split(".").reverse().join("-")), "media", {
      date: m.updated_date,
      count: m.total_verified_articles,
    });
}
export function save(db) {
  fs.mkdirSync("public/data/history", { recursive: true });
  const sorted = Object.fromEntries(
    Object.entries(db).sort(([a], [b]) => a.localeCompare(b)),
  );
  fs.writeFileSync(
    "public/data/history/weeks.json",
    JSON.stringify(sorted, null, 2) + "\n",
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const db = JSON.parse(
    fs.readFileSync("public/data/history/weeks.json", "utf8"),
  );
  const git = (...args) =>
    execFileSync("git", args, { encoding: "utf8", timeout: 60000 }).trim();
  const keys = ["bi_dashboard", "eu_pork_market", "retail_media"];
  const file = (k) => "public/data/" + k + "_export.json";
  // Git retains all revisions. Recover the final export of each ISO week on shallow Pages builds.
  let sha = process.env.GITHUB_SHA || "working-tree";
  try {
    sha = git("rev-parse", "HEAD");
    if (
      process.env.GITHUB_ACTIONS === "true" &&
      git("rev-parse", "--is-shallow-repository") === "true"
    )
      git("fetch", "--no-tags", "--shallow-since=2026-10-25", "origin", sha);
    for (const k of keys) {
      const seen = new Set();
      const path = file(k);
      const log = git("log", "--first-parent", "--format=%H", "--", path);
      for (const line of log.split("\n").filter(Boolean)) {
        const ref = line;
        try {
          const data = JSON.parse(git("show", ref + ":" + path));
          const week =
            k === "retail_media"
              ? monday(data.updated_date?.split(".").reverse().join("-"))
              : period(data);
          if (!week || seen.has(week)) continue;
          add(db, { sha: ref, [k]: data });
          seen.add(week);
        } catch {
          console.warn("Skipped historical export", ref, path);
        }
      }
    }
  } catch {
    console.warn("Using committed history and current exports only");
  }
  const current = { sha };
  for (const k of keys)
    if (fs.existsSync(file(k)))
      current[k] = JSON.parse(fs.readFileSync(file(k), "utf8"));
  add(db, current);
  save(db);
  console.log("Market history:", Object.keys(db).length, "weeks");
}
