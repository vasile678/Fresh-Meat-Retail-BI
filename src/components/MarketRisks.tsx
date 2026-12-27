import React from "react";
type Feed = {
  name: string;
  articles: {
    title: string;
    url: string;
    published_at?: string;
    date: string;
    verification_status?: string;
  }[];
};
const groups = [
  {
    name: "Sanitar-veterinar",
    pattern:
      /\b(asf|ppa|peste porcina|pesta porcina|swine fever|avi(an|ara) flu|gripa aviara|bird flu|h5n1|schweinepest|febra aftoasa|foot.and.mouth|outbreak|salmonella|listeria)\b/,
    impact: "Posibile restricții de livrare.",
    action: "Verifică zona afectată și originea loturilor cu furnizorii.",
  },
  {
    name: "Legislație",
    pattern:
      /\b(ansvsa|madr|regulament\w*|etichetare\w*|proiect de ordin|ordinul|legislat\w+|ordonanta|regulation\w*|decreto|kennzeichnung)\b/,
    impact: "Posibile modificări de conformitate.",
    action: "Verifică textul oficial, stadiul și data aplicării.",
  },
  {
    name: "Comerț extern",
    pattern:
      /\b(embargo|veto|tariffs?|import ban|export ban|sanctiuni|taxe vamale|arancel\w*|restrictii comerciale|interdicti\w*|importverbot)\b/,
    impact: "Fluxurile de import sau export se pot schimba.",
    action: "Confirmă produsele, excepțiile și țările vizate.",
  },
  {
    name: "Aprovizionare",
    pattern:
      /\b(insolven\w*|faliment\w*|greva|strike|shortage\w*|recall|retrage\w*|inchide\w*|blocaj\w*|disruption\w*)\b/,
    impact: "Posibile întârzieri sau lipsuri.",
    action: "Verifică stocul și capacitatea furnizorilor alternativi.",
  },
  {
    name: "Costuri",
    pattern:
      /\b(inflati\w+|inflacion|inflation|furaje\w*|feed costs?|energy prices?|costuri\w*|curs valutar|scumpiri\w*)\b/,
    impact: "Posibilă presiune asupra costului de achiziție.",
    action: "Compară variația cu ofertele și contractele curente.",
  },
];
export default function MarketRisks({
  feeds,
  edition,
}: {
  feeds: Feed[];
  edition: string;
}) {
  const [category, choose] = React.useState("Toate");
  const articles = feeds
    .flatMap((f) => f.articles.map((a) => ({ ...a, publisher: f.name })))
    .filter(
      (a) =>
        a.verification_status === "VERIFIED" &&
        /^https?:\/\//i.test(a.url) &&
        a.title,
    );
  const unique = [
    ...new Map(articles.map((a) => [a.url.split("#")[0], a])).values(),
  ];
  const signals = unique
    .flatMap((a) => {
      const title = a.title
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      const topic = groups.find((g) => g.pattern.test(title));
      const urgent = /\b(recall|retrage\w*|interdicti\w*|focar\w*|outbreak|import ban|export ban|confirma\w*|faliment\w*)\b/.test(title)
      const date = a.published_at || a.date || "";
      return topic
        ? [{ ...a, date, topic, urgent, order: date.split(".").reverse().join("") }]
        : [];
    })
    .sort((a, b) => Number(b.urgent)-Number(a.urgent)||b.order.localeCompare(a.order));
  const rows = signals.filter(
    (x) => category === "Toate" || category === x.topic.name,
  );
  return (
    <section className="space-y-4">
      <div className="bg-slate-900 rounded-xl border border-slate-700 p-5 space-y-3">
        <h2 className="text-xl font-bold">Alerts</h2>
        <p className="text-sky-300 text-sm">
          {edition} · {signals.length} semnale din {unique.length} articole
          verificate
        </p>
        <p className="text-sm text-slate-300">
          Selecție automată după cuvinte din titluri. Prioritatea de verificare și impactul sunt orientative.
          Lipsa unui semnal nu exclude un risc.
        </p>
        <div className="flex flex-wrap gap-2">
          {["Toate", ...groups.map((g) => g.name)].map((n) => (
            <button
              key={n}
              aria-pressed={category === n}
              onClick={() => choose(n)}
              className={
                "text-xs rounded-lg px-3 py-2 " +
                (n === category ? "bg-sky-300 text-slate-950" : "bg-slate-800")
              }
            >
              {n} ·{" "}
              {n === "Toate"
                ? signals.length
                : signals.filter((x) => x.topic.name === n).length}
            </button>
          ))}
        </div>
      </div>
      {!rows.length && <p>Fără semnale identificate în selecția curentă.</p>}
      <div className="grid md:grid-cols-2 gap-4">
        {rows.map((x) => (
          <article
            key={x.url}
            className="rounded-xl bg-slate-900 border border-slate-700 p-5 space-y-3"
          >
            <p className="text-amber-300 text-xs">
              {x.topic.name} · {x.date} · {x.urgent?'Verifică prioritar':'De urmărit'}
            </p>
            <h3 className="font-semibold">{x.title}</h3>
            <p className="text-sm text-slate-300">
              {x.topic.impact} {x.topic.action}
            </p>
            <a
              className="inline-block text-sm text-sky-300 underline"
              href={x.url}
              target="_blank"
              rel="noreferrer"
            >
              {x.publisher} ↗
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}
