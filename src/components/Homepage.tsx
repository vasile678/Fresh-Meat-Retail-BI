import React, { useEffect } from "react";
import { getAssetUrl } from "../utils";
import { ArrowRight } from "lucide-react";
import Footer from "./Footer";

interface HomepageProps {
  onSelectModule: (module: "promo" | "eu-pork" | "clipping") => void;
}

// 1. Pictogramă: coș de cumpărături cu etichetă de preț (PROMO WEEKLY) - verde-turcoaz
function PromoCartTagIcon({
  className = "w-12 h-12 md:w-16 md:h-16",
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Soft rounded background container */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill="currentColor"
        fillOpacity="0.08"
      />

      {/* Shopping cart body & frame */}
      <path
        d="M10 16h8l6 24h23l5.5-17H21"
        stroke="currentColor"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Cart wire grid */}
      <path
        d="M21 28h28M23 34h23"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeOpacity="0.5"
        strokeLinecap="round"
      />

      {/* Wheels */}
      <circle cx="26" cy="47" r="3.75" fill="currentColor" />
      <circle cx="45" cy="47" r="3.75" fill="currentColor" />

      {/* Price tag attached to the cart */}
      <g transform="translate(32, 6)">
        <path
          d="M14 0h-8a2 2 0 0 0-1.41.59l-10 10a2 2 0 0 0 0 2.82l8 8a2 2 0 0 0 2.82 0l10-10A2 2 0 0 0 16 10V2a2 2 0 0 0-2-2z"
          fill="currentColor"
          fillOpacity="0.25"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="4" r="1.75" fill="currentColor" />
        <path
          d="M2 13l5-5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

// 2. Pictogramă: siluetă de porc modernă și elegantă (EU PORK MARKET) - roz premium
export function PinkPorkIcon({
  className = "w-12 h-12 md:w-16 md:h-16",
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Soft rounded background container */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill="currentColor"
        fillOpacity="0.08"
      />

      {/* Pig Silhouette Group */}
      <g transform="translate(6, 12)">
        {/* Curled Pig Tail */}
        <path
          d="M6 21c-2.8-1-4.2-3.8-3.5-6.5.7-2.6 3.4-3.5 5.5-2 1.8 1.3 2 3.2 1 4.5"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Main Pig Body & Legs */}
        <path
          d="M8 20c0-6 5-11 12-12h14c5 0 9 2.5 12 6.5l3.5 1.5c2 .8 3.5 2.5 3.5 4.8 0 2.2-1.2 4-3 4.8v.4c0 3-1.8 5.5-4.5 6.5-.5 1-1.5 2-2.5 2.5v4.5c0 1.1-.9 2-2 2h-3c-1.1 0-2-.9-2-2v-3.5h-8v3.5c0 1.1-.9 2-2 2h-3c-1.1 0-2-.9-2-2V41c-5-1.5-8.5-5.5-8.5-10.5v-10.5z"
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Snout Details */}
        <rect
          x="42"
          y="16.5"
          width="8"
          height="6"
          rx="3"
          fill="currentColor"
          fillOpacity="0.45"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <circle cx="44.5" cy="19.5" r="0.9" fill="currentColor" />
        <circle cx="47.5" cy="19.5" r="0.9" fill="currentColor" />

        {/* Pig Eye */}
        <circle cx="37" cy="15.5" r="1.4" fill="currentColor" />

        {/* Pig Ear */}
        <path
          d="M32 8l4.5-4c1.2-1 3 .2 2.5 1.8L37 10"
          fill="currentColor"
          fillOpacity="0.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Trotter foot separations */}
        <line
          x1="16.5"
          y1="47.5"
          x2="16.5"
          y2="49.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="29.5"
          y1="47.5"
          x2="29.5"
          y2="49.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

// 3. Pictogramă: document de presă și lupă (RETAIL MEDIA MONITOR) - albastru-cyan
function ClippingSearchIcon({
  className = "w-12 h-12 md:w-16 md:h-16",
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Soft rounded background container */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill="currentColor"
        fillOpacity="0.08"
      />

      {/* Digital newspaper / tablet frame */}
      <rect
        x="10"
        y="12"
        width="34"
        height="40"
        rx="3.5"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Newspaper masthead & columns */}
      <path
        d="M16 19h22"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M16 26h12M16 31h10M16 36h11M16 41h20M16 45h16"
        stroke="currentColor"
        strokeWidth="2"
        strokeOpacity="0.75"
        strokeLinecap="round"
      />
      <rect
        x="31"
        y="25"
        width="8"
        height="10"
        rx="1.5"
        fill="currentColor"
        fillOpacity="0.4"
        stroke="currentColor"
        strokeWidth="1.2"
      />

      {/* Magnifying glass focusing over the news clipping */}
      <g transform="translate(4, 2)">
        <circle
          cx="39"
          cy="37"
          r="9.5"
          fill="currentColor"
          fillOpacity="0.3"
          stroke="currentColor"
          strokeWidth="2.6"
        />
        <path
          d="M35 33a6 6 0 0 1 5 1"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeOpacity="0.8"
        />
        <path
          d="M46 44l8.5 8.5"
          stroke="currentColor"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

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
      className="w-full min-w-[430px]"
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
                    strokeWidth="2"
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
function Dashboard({ db, onSelectModule }: { db: History } & HomepageProps) {
  const dates = Object.keys(db).sort();
  const end = dates[dates.length - 1];
  const [range, setRange] = React.useState(13);
  const [active, pick] = React.useState(end);
  const [item, setItem] = React.useState("");
  const [measure, setMeasure] = React.useState<"price" | "standard" | "card">(
    "price",
  );
  const [stat, setStat] = React.useState("Minim");
  const [market, setMarket] = React.useState("France MPB");
  const weeks = Array.from({ length: range }, (_, i) =>
    shift(end, i - range + 1),
  );
  const p = db[active]?.promo?.value;
  const catalog =
    p ||
    dates
      .slice()
      .reverse()
      .map((d) => db[d].promo?.value)
      .find(Boolean)!;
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
  const media = db[active]?.media?.value;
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
    ["Articole media", media?.count ?? "N/V", media?.date || "Fără ediție"],
  ];
  return (
    <>
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <h1 className="text-2xl sm:text-3xl font-bold">Executive Dashboard</h1>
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map(([name, value, hint]) => (
          <div key={name} className={box}>
            <p className="text-sm text-slate-300">{name}</p>
            <strong className="block my-1 text-xl sm:text-3xl">{value}</strong>
            <small className="text-teal-300">{hint}</small>
          </div>
        ))}
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        {(["promo", "eu-pork", "clipping"] as const).map((id, i) => (
          <button
            key={id}
            onClick={() => onSelectModule(id)}
            className={box + " text-left hover:border-teal-300 cursor-pointer"}
          >
            <ArrowRight className="float-right w-5" />
            {
              [
                <PromoCartTagIcon className="h-9 w-9 text-teal-300" />,
                <img
                  src={getAssetUrl("/eu_pork_market_logo.png")}
                  className="h-9"
                  alt=""
                />,
                <ClippingSearchIcon className="h-9 w-9 text-sky-400" />,
              ][i]
            }
            <b className="block mt-2 text-lg">
              {["Promo Weekly", "EU Pork Market", "Retail Media Monitor"][i]}
            </b>
            <span className="text-sm text-slate-400">
              Deschide ediția curentă ↗
            </span>
          </button>
        ))}
      </div>
      <div className="grid lg:grid-cols-2 gap-3">
        <section className={box}>
          <h2 className="font-bold text-xl mb-3">EU Pork Price Evolution</h2>
          <select
            className={select}
            aria-label="Piața"
            value={ref?.market}
            onChange={(e) => setMarket(e.target.value)}
          >
            {markets.map((q) => (
              <option key={q.market} value={q.market}>
                {q.market} · {q.unit}
              </option>
            ))}
          </select>
          <div className="overflow-x-auto mt-3">
            <Plot
              dates={weeks}
              active={active}
              pick={pick}
              series={[
                {
                  name: ref?.market || "",
                  values: weeks.map((d) => quote(d)?.price ?? null),
                },
              ]}
            />
          </div>
          <p className="text-sm mt-2">
            {label(active)} · {format(cur?.price, 3)} {ref?.unit}{" "}
            {cur && <Source url={cur.source} />}
          </p>
        </section>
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
      </div>
      <p className="text-xs text-slate-400">
        Selectează o săptămână pe grafic sau un articol din legendă. N/V = fără
        valoare verificată. Standard = preț de referință din oferta
        promoțională. Intervalul se încheie la ultima ediție arhivată.
      </p>
    </>
  );
}
export default function Homepage({ onSelectModule }: HomepageProps) {
  const [data, setData] = React.useState<History | null>(null);
  const [error, setError] = React.useState(false);
  useEffect(() => {
    document.title = "Fresh Meat Retail BI | Market Intelligence & Insights";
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
        if (!Object.values(db).some((w) => w.promo?.value)) throw Error();
        setData(db);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, []);
  return (
    <div className="h-full overflow-y-auto min-h-[100dvh] bg-[#080f1d] text-white flex flex-col">
      <header className="border-b border-slate-700">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center px-4 py-3 gap-4">
          <img
            src={getAssetUrl("/icon-192.png")}
            alt=""
            className="w-10 rounded-xl"
          />
          <b className="mr-auto text-xl">Fresh Meat Retail BI</b>
          <nav className="flex flex-wrap gap-4 text-sm">
            <button onClick={() => onSelectModule("promo")}>
              Promo Weekly
            </button>
            <button onClick={() => onSelectModule("eu-pork")}>
              EU Pork Market
            </button>
            <button onClick={() => onSelectModule("clipping")}>
              Retail Media Monitor
            </button>
          </nav>
        </div>
      </header>
      <main className="max-w-7xl mx-auto w-full p-4 flex-1 space-y-4">
        {data ? (
          <Dashboard db={data} onSelectModule={onSelectModule} />
        ) : (
          <p>
            {error
              ? "Istoric indisponibil. Modulele sunt accesibile din meniu."
              : "Se încarcă istoricul…"}
          </p>
        )}
      </main>
      <Footer />
    </div>
  );
}
