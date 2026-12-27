import React, { useEffect } from "react";
import { getAssetUrl } from "../utils";
type Props = { kind: "promo" | "eu" };
type Offer = {
  item: string;
  shop: string;
  price: number;
  standard: number | null;
  card: number | null;
  source: string;
  validity: string;
  mechanic: string;
  region?: string;
};
type Quote = {
  market: string;
  unit: string;
  price: number;
  source: string;
  date: string;
};
type Week = {
  promo?: { value: { items: string[]; shops: string[]; offers: Offer[] } };
  eu?: { value: Quote[] };
  media?: { value: { date: string; count: number } };
};
type History = Record<string, Week>;
const colors = ["#36edc2", "#56baff", "#c099ff", "#ffba49", "#ff78bd", "#fff"];
const format = (v: number | null | undefined, d = 2) =>
  v == null ? "N/V" : v.toFixed(d).replace(".", ",");
const box = "rounded-2xl border border-slate-700 bg-[#101a2b] p-4 min-w-0";
const select =
  "rounded-lg bg-slate-900 border border-slate-600 px-2 py-2 text-sm max-w-full";
const shift = (date: string, n: number) =>
  new Date(Date.parse(date) + 604800000 * n).toISOString().slice(0, 10);
function label(date: string) {
  const thursday = new Date(Date.parse(date) + 259200000);
  return (
    "W" +
    String(
      Math.ceil(
        ((+thursday - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / 86400000 +
          1) /
          7,
      ),
    ).padStart(2, "0")
  );
}
function Plot({
  dates,
  series,
  active,
  pick,
}: {
  dates: string[];
  series: { name: string; values: (number | null)[] }[];
  active: string;
  pick: (d: string) => void;
}) {
  const values = series
    .flatMap((s) => s.values)
    .filter((x): x is number => x != null);
  if (!values.length)
    return (
      <p className="py-12 text-center text-slate-400">
        Fără valori verificate în interval.
      </p>
    );
  const min = Math.min(...values),
    max = Math.max(...values),
    pad = (max - min) * 0.12 || min * 0.04;
  const x = (i: number) => 68 + (i * 510) / (dates.length - 1);
  const y = (v: number) => 15 + (150 * (max + pad - v)) / (max - min + 2 * pad);
  return (
    <svg
      viewBox="0 0 600 205"
      className="w-full min-w-[320px]"
      aria-label="Evoluție săptămânală"
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const v = min - pad + (i * (max - min + 2 * pad)) / 4;
        return (
          <g key={i}>
            <line
              x1="62"
              x2="585"
              y1={y(v)}
              y2={y(v)}
              stroke="#35435a"
              strokeDasharray="4 4"
            />
            <text
              x="54"
              textAnchor="end"
              y={y(v) + 5}
              fill="#b9c9de"
              fontSize="13"
            >
              {format(v, max < 5 ? 3 : 2)}
            </text>
          </g>
        );
      })}
      {series.map((s, k) => (
        <g key={s.name} stroke={colors[k % 6]} fill={colors[k % 6]}>
          {s.values.map((v, i) =>
            v == null ? null : (
              <g key={i}>
                {i > 0 && s.values[i - 1] != null && (
                  <line
                    strokeWidth="1.7"
                    x1={x(i - 1)}
                    x2={x(i)}
                    y1={y(s.values[i - 1]!)}
                    y2={y(v)}
                  />
                )}
                <circle cx={x(i)} cy={y(v)} r={dates[i] === active ? 5 : 3} />
              </g>
            ),
          )}
        </g>
      ))}
      {dates.map((d, i) => (
        <g key={d}>
          {d === active && (
            <line
              x1={x(i)}
              x2={x(i)}
              y1="8"
              y2="175"
              stroke="#fff"
              opacity=".45"
            />
          )}
          {(i % Math.ceil(dates.length / 13) === 0 ||
            i === dates.length - 1) && (
            <text
              x={x(i)}
              y="195"
              fill="#cbd5e1"
              textAnchor="middle"
              fontSize="13"
            >
              {label(d)}
            </text>
          )}
          <rect
            x={x(i) - 255 / (dates.length - 1)}
            width={510 / (dates.length - 1)}
            y="0"
            height="205"
            fill="transparent"
            onClick={() => pick(d)}
            className="cursor-pointer"
          >
            <title>
              {d +
                " · " +
                series
                  .map(
                    (s) => s.name + " " + format(s.values[i], max < 5 ? 3 : 2),
                  )
                  .join(" / ")}
            </title>
          </rect>
        </g>
      ))}
    </svg>
  );
}
function Source({ url }: { url: string }) {
  return /^https?:\/\//i.test(url) ? (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="underline text-teal-300"
    >
      Sursă ↗
    </a>
  ) : (
    <span>{url}</span>
  );
}
function Charts({ db, kind }: { db: History } & Props) {
  const dates = Object.keys(db)
    .filter((d) => db[d][kind])
    .sort();
  const end = dates[dates.length - 1];
  const [range, setRange] = React.useState(13);
  const [active, pick] = React.useState(end);
  const [item, setItem] = React.useState("");
  const [measure, setMeasure] = React.useState<"price" | "standard" | "card">(
    "price",
  );
  const [stat, setStat] = React.useState("Minim");
  const [market, setMarket] = React.useState("France MPB");
  const [compare, setCompare] = React.useState("");
  const [wide, setWide] = React.useState(false);
  useEffect(() => {
    if (!wide) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setWide(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [wide]);
  const weeks = Array.from({ length: range }, (_, i) =>
    shift(end, i - range + 1),
  );
  const p = db[active]?.promo?.value;
  const catalog = p ||
    dates
      .slice()
      .reverse()
      .map((d) => db[d].promo?.value)
      .find(Boolean) || { items: [] as string[], shops: [] as string[] };
  const quotes = (d: string) => db[d]?.eu?.value || [];
  const markets = Array.from(
    new Map(
      dates.flatMap((d) => quotes(d).map((q) => [q.market, q] as const)),
    ).values(),
  );
  const ref = markets.find((q) => q.market === market) || markets[0];
  const quote = (d: string) =>
    quotes(d).find((q) => q.market === ref?.market && q.unit === ref?.unit);
  const cur = quote(active),
    prev = quote(shift(active, -1));
  const names = item ? catalog.shops : catalog.items;
  const group = (d: string, n: string) =>
    (db[d]?.promo?.value.offers || []).filter((o) =>
      item ? o.item === item && o.shop === n : o.item === n,
    );
  const series = names.map((name) => ({
    name,
    values: weeks.map((d) => {
      const a = group(d, name)
        .map((o) => o[measure])
        .filter((v): v is number => v != null);
      return !a.length
        ? null
        : stat === "Minim"
          ? Math.min(...a)
          : stat === "Maxim"
            ? Math.max(...a)
            : a.reduce((s, v) => s + v, 0) / a.length;
    }),
  }));
  const other = markets.find(
    (q) => q.market === compare && q.market !== ref?.market,
  );
  const raw = [ref, other].filter(Boolean).map((q) => ({
    name: q!.market,
    values: weeks.map(
      (d) =>
        quotes(d).find((v) => v.market === q!.market && v.unit === q!.unit)
          ?.price ?? null,
    ),
  }));
  const indexed = !!other && other.unit !== ref?.unit;
  const base = weeks.findIndex((_, i) => raw.every((r) => r.values[i] != null));
  const lines =
    kind === "promo"
      ? series
      : !indexed
        ? raw
        : raw.map((r) => ({
            ...r,
            values: r.values.map((v, i) =>
              base < 0 || i < base || v == null
                ? null
                : (100 * v) / r.values[base]!,
            ),
          }));
  const decimals = kind === "promo" || indexed ? 2 : 3;
  const unit = kind === "promo" ? "RON/kg" : indexed ? "indice" : ref?.unit;
  const summary = (
    <div className="mt-4 text-sm">
      <p className="mb-2 text-slate-300">
        Săptămâni cu valori afișate · {unit}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {lines.map((r, i) => {
          const values = r.values.filter((v): v is number => v != null);
          const n = values.length;
          return (
            <div key={r.name} className="rounded-lg bg-slate-950/60 p-3">
              <div className="flex justify-between gap-2">
                <strong style={{ color: colors[i % 6] }}>{r.name}</strong>
                <span>
                  {n}/{range}
                </span>
              </div>
              <div className="bg-slate-700 h-1 my-2 rounded">
                <div
                  className="h-full rounded"
                  style={{
                    width: (100 * n) / range + "%",
                    background: colors[i % 6],
                  }}
                />
              </div>
              <div>
                {label(active)} ·{" "}
                {format(r.values[weeks.indexOf(active)], decimals)} {unit}
              </div>
              {n > 0 && (
                <div className="text-xs text-slate-300 mt-1">
                  Min {format(Math.min(...values), decimals)} · Medie{" "}
                  {format(values.reduce((a, b) => a + b, 0) / n, decimals)} ·
                  Max {format(Math.max(...values), decimals)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
  const total = catalog.items.length * catalog.shops.length;
  const stats = [
    [ref?.market || "Piață", format(cur?.price, 3), ref?.unit],
    [
      "Variație săptămânală",
      cur && prev ? format(100 * (cur.price / prev.price - 1)) + "%" : "N/V",
      "Aceeași piață și unitate",
    ],
    [
      "Oferte verificate",
      p ? p.offers.length + " / " + total : "N/V",
      "Combinații articol × retailer",
    ],
  ];
  return (
    <div
      className={
        wide
          ? "fixed inset-0 z-[100] bg-slate-950 overflow-y-auto p-4 space-y-4"
          : "space-y-4"
      }
    >
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <button className={select} onClick={() => setWide(!wide)}>
          {wide ? "Închide ×" : "Extinde graficul"}
        </button>
        <h2 className="text-xl font-bold">
          {kind === "eu" ? "Istoric cotații europene" : "Istoric promoții"}
        </h2>
        <div className="flex flex-wrap gap-2 items-center">
          {[4, 13, 26, 52].map((n) => (
            <button
              key={n}
              className={
                "rounded-lg px-2 py-1 text-sm " +
                (n === range ? "bg-teal-300 text-slate-950" : "bg-slate-800")
              }
              onClick={() => {
                setRange(n);
                if (active < shift(end, 1 - n)) pick(end);
              }}
            >
              {n}W
            </button>
          ))}
          <select
            aria-label="Săptămâna"
            className={select}
            value={active}
            onChange={(e) => pick(e.target.value)}
          >
            {weeks
              .slice()
              .reverse()
              .map((d) => (
                <option key={d} value={d}>
                  {label(d)} · {d}
                </option>
              ))}
          </select>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {(kind === "eu" ? stats.slice(0, 2) : stats.slice(2)).map(
          ([name, value, hint]) => (
            <div key={name} className={box}>
              <p className="text-sm text-slate-300">{name}</p>
              <strong className="block my-1 text-xl sm:text-3xl">
                {value}
              </strong>
              <small className="text-teal-300">{hint}</small>
            </div>
          ),
        )}
      </div>
      {kind === "eu" ? (
        <section className={box}>
          <h2 className="font-bold text-xl mb-3">EU Pork Price Evolution</h2>
          <select
            className={select}
            aria-label="Piața"
            value={ref?.market}
            onChange={(e) => {
              setMarket(e.target.value);
              setCompare("");
            }}
          >
            {markets.map((q) => (
              <option key={q.market} value={q.market}>
                {q.market} · {q.unit}
              </option>
            ))}
          </select>
          <select
            aria-label="Compară cu"
            className={select + " mt-2 sm:ml-2"}
            value={compare}
            onChange={(e) => setCompare(e.target.value)}
          >
            <option value="">Compară cu…</option>
            {markets
              .filter((q) => q.market !== ref?.market)
              .map((q) => (
                <option key={q.market} value={q.market}>
                  {q.market} · {q.unit}
                </option>
              ))}
          </select>
          {indexed && (
            <p className="mt-3 text-amber-300 text-sm">
              {base < 0
                ? "Nu există o săptămână comună pentru indexare."
                : "Unități diferite · indice 100 la " +
                  weeks[base] +
                  ". Comparația arată variația relativă în unitatea originală, fără conversie valutară."}
            </p>
          )}
          <div className="overflow-x-auto mt-3">
            <Plot dates={weeks} active={active} pick={pick} series={lines} />
          </div>
          {summary}
          {raw.map((r) => {
            const q = quotes(active).find((v) => v.market === r.name);
            return q ? (
              <p key={r.name} className="text-sm mt-2">
                {label(active)} · {q.market} · {format(q.price, 3)} {q.unit}{" "}
                <Source url={q.source} />
              </p>
            ) : null;
          })}
        </section>
      ) : (
        <section className={box}>
          <h2 className="font-bold text-xl mb-3">Retail Promo Intelligence</h2>
          <div className="flex flex-wrap gap-2 items-center text-sm">
            <button
              className={!item ? "text-teal-300 underline" : ""}
              onClick={() => setItem("")}
            >
              Top 5 articole
            </button>
            <button
              className={item ? "text-teal-300 underline" : ""}
              onClick={() => setItem(item || catalog.items[0])}
            >
              Pe retailer
            </button>
            {item && (
              <select
                aria-label="Articol"
                className={select}
                value={item}
                onChange={(e) => setItem(e.target.value)}
              >
                {catalog.items.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            )}
            {!item && (
              <select
                className={select}
                aria-label="Indicator"
                value={stat}
                onChange={(e) => setStat(e.target.value)}
              >
                {["Minim", "Mediu", "Maxim"].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            )}
            <select
              className={select}
              aria-label="Tip preț"
              value={measure}
              onChange={(e) => setMeasure(e.target.value as typeof measure)}
            >
              <option value="price">Promo incl. card</option>
              <option value="card">Card</option>
              <option value="standard">Standard</option>
            </select>
            RON/kg
          </div>
          <div className="overflow-x-auto mt-3">
            <Plot dates={weeks} active={active} pick={pick} series={series} />
          </div>
          <div className="flex flex-wrap gap-3 text-sm">
            {series.map((s, i) => (
              <button
                disabled={!!item}
                key={s.name}
                style={{ color: colors[i % 6] }}
                onClick={() => setItem(s.name)}
              >
                {s.name} · {format(s.values[weeks.indexOf(active)])}
              </button>
            ))}
          </div>
          {summary}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer">
              Surse și condiții · {label(active)}
            </summary>
            {p?.offers
              .filter((o) => (!item || o.item === item) && o[measure] != null)
              .map((o) => (
                <p
                  className="py-2 border-b border-slate-700"
                  key={o.item + o.shop}
                >
                  {o.shop} · {o.item} · {format(o[measure])} · {o.mechanic}{" "}
                  {o.validity} {o.region} <Source url={o.source} />
                </p>
              ))}
          </details>
        </section>
      )}
      <p className="text-xs text-slate-400">
        Selectează o săptămână pe grafic. N/V = fără valoare verificată.{" "}
        {kind === "promo" &&
          "Selectează un articol din legendă pentru comparația între retaileri. Standard = preț de referință din oferta promoțională."}
      </p>
    </div>
  );
}
export default function MarketHistory({ kind }: Props) {
  const [data, setData] = React.useState<History | null>(null);
  const [error, setError] = React.useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(getAssetUrl("/data/history/weeks.json"), {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((db: History) => {
        if (!Object.values(db).some((w) => w[kind]?.value)) throw Error();
        setData(db);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [kind]);
  return (
    <div className="max-w-4xl mx-auto space-y-4 text-slate-100">
      {data ? (
        <Charts db={data} kind={kind} />
      ) : (
        <p>
          {error ? "Istoric indisponibil momentan." : "Se încarcă istoricul…"}
        </p>
      )}
    </div>
  );
}
