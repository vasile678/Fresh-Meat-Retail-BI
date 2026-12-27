import MarketHistory from './MarketHistory';
import { History as HistoryIcon } from 'lucide-react';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { getAssetUrl, getCurrentBucharestISOWeek } from '../utils';
import Footer from './Footer';
import SmartRefreshButton from './SmartRefreshButton';
import { useMarketIntelligence } from '../hooks/useMarketIntelligence';
import { 
  ArrowLeft, 
  Download, 
  Maximize2, 
  TrendingUp, 
  ShieldCheck, 
  Eye, 
  Scale, 
  AlertCircle,
  Loader2,
  Calendar,
  Clock,
  Lock,
  FileCode,
  TrendingDown,
  Minus,
  CheckCircle2,
  Calculator
} from 'lucide-react';

interface EuBenchmarkRow {
  market: string;
  country: string;
  flag: string;
  basis: string;
  authority: string;
  official_unit: string;
  price: string;
  unit: string;
  wow: string;
  trend: string;
  source: string;
  source_date: string;
  source_name?: string;
  source_type?: 'PRIMARY' | 'SECONDARY';
  confirmation_level?: 'CONFIRMAT PRIMAR' | 'CONFIRMAT SECUNDAR' | 'NECONFIRMAT' | 'INDISPONIBIL';
  source_hierarchy?: 'NIVEL_1_PRIMAR' | 'NIVEL_2_SECUNDAR';
  fallback_active?: boolean;
  quotation_date?: string;
  source_publication_date?: string;
  source_url?: string;
  collection_timestamp?: string;
  freshness_status?: 'CURRENT_VERIFIED' | 'LATEST_AVAILABLE' | 'NQ' | 'N/V';
  verification_status?: string;
  audit_note?: string;
  status: 'VERIFIED' | 'NQ' | 'N/V';
}

interface EuPorkExportData {
  schema_version: string;
  release_status: string;
  status_badge: string;
  week: string;
  year: number;
  period: string;
  updated: string;
  updated_time?: string;
  published_at_utc: string;
  is_baseline_golden_reference: boolean;
  fail_closed_mode: string;
  fail_closed_notice: string;
  market_signal_title: string;
  market_signal: string;
  market_signal_body: string;
  takeaways: string[];
  implications: string[];
  rows: EuBenchmarkRow[];
  hashes: {
    dataset_sha256?: string;
    master_sha256?: string;
    renderer_sha256?: string;
    release_receipt_sha256?: string;
  };
  image_url: string;
  image_filename: string;
}

interface EuPorkMarketModuleProps {
  onBack: () => void;
  onDownloadImage: (url: string, filename: string) => void;
  onZoomImage: (imageUrl: string, title: string) => void;
  isDownloading: boolean;
}

// Fallback baseline in accordance with WK46 Canonical Verified Release
const BASELINE_FALLBACK: EuPorkExportData = {
  schema_version: '2.0-eu-pork-export',
  release_status: 'RELEASE_PASS',
  status_badge: 'ACTIVE_LOCKED',
  week: 'WK46',
  year: 2026,
  period: '09.11–15.11.2026',
  updated: '12.11.2026',
  published_at_utc: '2026-11-12T14:00:00Z',
  is_baseline_golden_reference: false,
  fail_closed_mode: 'ACTIVE',
  fail_closed_notice: 'Raportul afișează release-ul autoritativ validat pentru săptămâna WK46/2026.',
  market_signal_title: 'MARKET SIGNAL (WK46)',
  market_signal: 'STABILIZATION EXTENDS ACROSS NORTHERN HUBS AS SOUTHERN PRESSURE PERSISTS',
  market_signal_body: 'German VEZG holds steady at 1.320 €/kg SG for the second consecutive week, flanked by stable quotations from Danish Crown (7.50 DKK/kg) and Vion (1.11 €/kg SG).\nSouthern and western benchmarks display selective easing: Italy CUN softens further to 1.835 €/kg live (-0.040 WoW), France MPB edges down to 1.432 €/kg carcass (-0.010 WoW), while Spain Mercolleida stabilizes at 1.137 €/kg live.\nPoland Class E benchmark remains level at 5.66 PLN/kg (per POLPIG official bulletin).',
  takeaways: [
    'Germany VEZG cements support at 1.320 €/kg SG (±0.000), confirmed alongside Danish Crown (7.50 DKK) and Vion (1.11 €).',
    'Spain Mercolleida maintains floor at 1.137 €/kg live (±0.000 WoW) via validated 3tres3 / vaex fallback.',
    'Italy CUN eases further to 1.835 €/kg live (-0.040 WoW) verified through 3tres3 CUN 156/200 kg session fallback.',
    'France MPB contracts to 1.432 €/kg carcass (-0.010 WoW); Poland Class E holds at 5.66 PLN/kg (POLPIG T45).'
  ],
  implications: [
    'LOCK Q4 manufacturing pork volumes on German/Dutch benchmarks before seasonal pre-holiday slaughter spikes',
    'MAINTAIN margin discipline on Spanish pork cuts as Mercolleida tests short-term floor at 1.137 €/kg live',
    'CAPTURE additional cost relief on Italian specialty cured pork raw material following CUN drop to 1.835 €/kg'
  ],
  rows: [
    { market: 'Germany VEZG', country: 'Germania', flag: '🇩🇪', basis: 'Carcasă (Carcass)', authority: 'VEZG (Vereinigung der Erzeugergemeinschaften)', official_unit: 'EUR / kg carcasă', price: '1.320', unit: '€/kg SG', wow: '0.000', trend: 'STABLE', source: 'VEZG | 12.11', source_date: 'VEZG | 12.11', status: 'VERIFIED' },
    { market: 'ISN / Internet Pig Auction', country: 'Germania', flag: '🇩🇪', basis: 'Comerț licitație', authority: 'ISN (Interessengemeinschaft der Schweinehalter)', official_unit: 'EUR / kg carcasă', price: 'NQ', unit: '€/kg SG', wow: '—', trend: 'NQ', source: 'ISN | 03.11', source_date: 'ISN | 03.11', status: 'NQ' },
    { market: 'Spain Mercolleida', country: 'Spania', flag: '🇪🇸', basis: 'Greutate vie (Live-weight)', authority: 'Lonja de Mercolleida', official_unit: 'EUR / kg viu', price: '1.137', unit: '€/kg live', wow: '0.000', trend: 'STABLE', source: '3tres3/Mercolleida | 05.11', source_date: '3tres3/Mercolleida | 05.11', status: 'VERIFIED' },
    { market: 'Italy CUN 156–200 kg', country: 'Italia', flag: '🇮🇹', basis: 'Porc greu (Heavy pig)', authority: 'Commissione Unica Nazionale (CUN)', official_unit: 'EUR / kg viu', price: '1.835', unit: '€/kg live', wow: '-0.040', trend: 'WEAKENING', source: '3tres3/CUN | 12.11', source_date: '3tres3/CUN | 12.11', status: 'VERIFIED' },
    { market: 'Netherlands Vion', country: 'Olanda', flag: '🇳🇱', basis: 'Preț abator (Slaughterhouse)', authority: 'Vion Food Group', official_unit: 'EUR / kg carcasă', price: '1.11', unit: '€/kg SG', wow: '0.00', trend: 'STABLE', source: 'Vion | WK46', source_date: 'Vion | WK46', status: 'VERIFIED' },
    { market: 'Denmark Danish Crown', country: 'Danemarca', flag: '🇩🇰', basis: 'Preț abator săptămânal', authority: 'Danish Crown', official_unit: 'DKK / kg carcasă', price: '7.50', unit: 'DKK/kg', wow: '0.00', trend: 'STABLE', source: 'DC | WK46', source_date: 'DC | WK46', status: 'VERIFIED' },
    { market: 'France MPB', country: 'Franța', flag: '🇫🇷', basis: 'Marché du Porc Breton', authority: 'MPB Plérin', official_unit: 'EUR / kg carcasă', price: '1.432', unit: '€/kg carcass', wow: '-0.010', trend: 'WEAKENING', source: '3tres3/MPF | 09.11', source_date: '3tres3/MPF | 09.11', status: 'VERIFIED' },
    { market: 'Poland (ZMI) Class E', country: 'Polonia', flag: '🇵🇱', basis: 'Clasa E oficială', authority: 'Ministerul Agriculturii Polonia (ZMR)', official_unit: 'PLN / 100 kg carcasă', price: '5.66', unit: 'PLN/kg Class E', wow: '0.00', trend: 'STABLE', source: 'POLPIG | T45', source_date: 'POLPIG | T45', status: 'VERIFIED' }
  ],
  hashes: {
    master_sha256: 'ac785f514eed0ae6e1cf8fc115e9e1ff384645cc4b30b33d5603ed35718da264',
    renderer_sha256: '681ef257c72ac641b9615510d13f50971dd062478eb3577582d8a9fdea085720',
    dataset_sha256: 'e6b31a4b8364399c15858cf8e9323ebfdcf883582be6143c7b7fe7e61bc80f2e'
  },
  image_url: '/EU_PORK_MARKET_WK46_2026.png',
  image_filename: 'EU_PORK_MARKET_WK46_2026.png'
};

interface PorkCutItem {
  name: string;
  yieldPercent: number;
  quantityKg: number;
  referencePrice?: number;
  fixedPrice?: number;
}

const PORK_CUTS_CONFIG: PorkCutItem[] = [
  { name: 'Pulpă porc fără os', yieldPercent: 21, quantityKg: 21.00, referencePrice: 2.15 },
  { name: 'Spată porc fără os', yieldPercent: 13, quantityKg: 13.00, referencePrice: 1.90 },
  { name: 'Piept porc cu os', yieldPercent: 18, quantityKg: 18.00, referencePrice: 2.50 },
  { name: 'Ceafă porc fără os', yieldPercent: 8, quantityKg: 8.00, referencePrice: 3.00 },
  { name: 'Cotlet porc fără os', yieldPercent: 10, quantityKg: 10.00, referencePrice: 2.60 },
  { name: 'CPL 80/20', yieldPercent: 15, quantityKg: 15.00, referencePrice: 1.60 },
  { name: 'Subproduse', yieldPercent: 12, quantityKg: 12.00, fixedPrice: 0.50 },
  { name: 'Pierderi tehnologice', yieldPercent: 3, quantityKg: 3.00, fixedPrice: 0.00 },
];

/**
 * Safely extracts the active verified Germany VEZG carcass quotation from the active dataset.
 * Adheres strictly to FAIL_CLOSED: returns empty string if not found, not verified, or invalid.
 */
export function getActiveVezgQuotation(exportData?: EuPorkExportData | null): string {
  if (!exportData || !Array.isArray(exportData.rows)) return '';
  const vezgRow = exportData.rows.find(r => 
    r.market === 'Germany VEZG' || 
    (typeof r.market === 'string' && r.market.toLowerCase().includes('vezg'))
  );
  if (!vezgRow) return '';
  if (vezgRow.status !== 'VERIFIED') return '';
  const rawPrice = (vezgRow.price || '').trim();
  if (!rawPrice || rawPrice === 'NQ' || rawPrice === 'N/V') return '';

  const parsed = parseFloat(rawPrice.replace(',', '.'));
  if (isNaN(parsed) || !isFinite(parsed) || parsed <= 0) return '';

  // Format with decimal comma as used throughout the simulator
  return rawPrice.replace('.', ',');
}

export default function EuPorkMarketModule({
  onBack,
  onDownloadImage,
  onZoomImage,
  isDownloading
}: EuPorkMarketModuleProps) {
  const [selectedTab, setSelectedTab] = useState<'visual' | 'benchmarks' | 'takeaways' | 'simulator' | 'history'>('visual');
  const [data, setData] = useState<EuPorkExportData>(BASELINE_FALLBACK);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [carcassPriceStr, setCarcassPriceStr] = useState<string>('');
  const { manifest, formatUpdatedDisplay } = useMarketIntelligence();

  // Trackers for tab transition and manual user inputs during simulator session
  const prevTabRef = useRef<'visual' | 'benchmarks' | 'takeaways' | 'simulator' | 'history'>(selectedTab);
  const isUserEditedRef = useRef<boolean>(false);

  // Automatically pre-fill Germany VEZG quotation upon opening the simulator tab,
  // while preserving user manual input during the same simulation session against background refreshes.
  useEffect(() => {
    const isOpeningSimulator = selectedTab === 'simulator' && prevTabRef.current !== 'simulator';

    if (isOpeningSimulator) {
      isUserEditedRef.current = false;
      const latestVezg = getActiveVezgQuotation(data);
      setCarcassPriceStr(latestVezg);
    } else if (selectedTab === 'simulator') {
      if (!isUserEditedRef.current) {
        const latestVezg = getActiveVezgQuotation(data);
        setCarcassPriceStr(latestVezg);
      }
    }

    prevTabRef.current = selectedTab;
  }, [selectedTab, data]);

  const price = Number(carcassPriceStr.replace(',', '.'));
  const ready = Number.isFinite(price) && price > 0 && price < 1000;
  const processing = 25;
  const costTotal = price * 100 + processing;
  const targetRevenue = costTotal / 0.8;

  const simulatedCuts = useMemo(() => {
    const byproductsRevenue = PORK_CUTS_CONFIG.reduce((sum,c)=>sum+c.quantityKg*(c.fixedPrice??0),0);
    const referenceRevenue = PORK_CUTS_CONFIG.reduce((sum,c)=>sum+c.quantityKg*(c.referencePrice??0),0);
    const adjustmentFactor = (targetRevenue - byproductsRevenue) / referenceRevenue;
    return PORK_CUTS_CONFIG.map(item => {
      let estimatedPrice = 0;
      if (item.fixedPrice !== undefined) {
        estimatedPrice = item.fixedPrice;
      } else if (item.referencePrice !== undefined) {
        estimatedPrice = item.referencePrice * adjustmentFactor;
      }
      return {
        ...item,
        estimatedPrice
      };
    });
  }, [targetRevenue]);
  const roundedSales = simulatedCuts.reduce((sum,c)=>sum+c.quantityKg*Number(c.estimatedPrice.toFixed(2)),0);

  // Compute current date and ISO 8601 calendar week based on Romanian local timezone (Europe/Bucharest)
  const balanced = ready && simulatedCuts.reduce((sum,c)=>sum+c.quantityKg,0) === 100
    && Math.abs(roundedSales - targetRevenue) <= 0.50001
    && simulatedCuts.every(c=>Number.isFinite(c.estimatedPrice) && c.estimatedPrice >= 0);
  const currentBucharestInfo = useMemo(() => {
    try {
      const now = new Date();
      const bucharestFormatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Bucharest',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
      const parts = bucharestFormatter.formatToParts(now);
      const yearPart = Number(parts.find(p => p.type === 'year')?.value || now.getFullYear());
      const monthPart = Number(parts.find(p => p.type === 'month')?.value || now.getMonth() + 1);
      const dayPart = Number(parts.find(p => p.type === 'day')?.value || now.getDate());

      const d = new Date(Date.UTC(yearPart, monthPart - 1, dayPart));
      const dayNum = d.getUTCDay() || 7;
      d.setUTCDate(d.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
      const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
      const isoYear = d.getUTCFullYear();

      const monDate = new Date(Date.UTC(yearPart, monthPart - 1, dayPart));
      monDate.setUTCDate(monDate.getUTCDate() - (dayNum - 1));
      const sunDate = new Date(Date.UTC(monDate.getUTCFullYear(), monDate.getUTCMonth(), monDate.getUTCDate() + 6));

      const monthsRo = ['IAN', 'FEB', 'MAR', 'APR', 'MAI', 'IUN', 'IUL', 'AUG', 'SEP', 'OCT', 'NOI', 'DEC'];
      const monDay = String(monDate.getUTCDate()).padStart(2, '0');
      const sunDay = String(sunDate.getUTCDate()).padStart(2, '0');
      const monMonth = monthsRo[monDate.getUTCMonth()];
      const sunMonth = monthsRo[sunDate.getUTCMonth()];

      const formattedPeriod = monMonth === sunMonth
        ? `${monDay}–${sunDay} ${monMonth} ${isoYear}`
        : `${monDay} ${monMonth} – ${sunDay} ${sunMonth} ${isoYear}`;

      const bucharestDateStr = `${String(dayPart).padStart(2, '0')}.${String(monthPart).padStart(2, '0')}.${yearPart}`;

      return {
        isoYear,
        isoWeek: weekNo,
        weekStr: `WK${String(weekNo).padStart(2, '0')}`,
        formattedPeriod,
        bucharestDateStr
      };
    } catch {
      return {
        isoYear: 2026,
        isoWeek: 44,
        weekStr: 'WK44',
        formattedPeriod: '26 OCT – 01 NOI 2026',
        bucharestDateStr: '29.10.2026'
      };
    }
  }, []);

  // Guarantee Windows title bar in module
  useEffect(() => {
    document.title = 'Fresh Meat Retail BI | Market Intelligence & Insights';
  }, []);

  // Fetch dynamic export from /data/eu_pork_market_export.json with cache-busting version
  useEffect(() => {
    let isMounted = true;
    async function loadEuData() {
      try {
        const vTag = manifest?.modules?.eu_pork_market?.dataset_sha256?.slice(0, 12) || `${Date.now()}`;
        const url = getAssetUrl(`/data/eu_pork_market_export.json?v=${vTag}`);
        const res = await fetch(url, { cache: 'no-store' });
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && contentType.includes('application/json')) {
          const json = await res.json();
          if (isMounted && json?.release_status === 'RELEASE_PASS' && Array.isArray(json.rows) && json.rows.length === 8) {
            setData(json);
          }
        }
      } catch {
        // Never render the embedded example as a market quotation.
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    setIsLoading(true);
    loadEuData();
    return () => { isMounted = false; };
  }, [manifest?.modules?.eu_pork_market?.dataset_sha256, manifest?.modules?.eu_pork_market?.last_verified_update]);

  // Construct versioned image URL based on dataset SHA-256 to force immediate browser & CDN cache invalidation
  const imageVersion = data.hashes?.dataset_sha256?.slice(0, 12) || 
                       manifest?.modules?.eu_pork_market?.dataset_sha256?.slice(0, 12) || 
                       data.updated?.replace(/\D/g, '') || 
                       'WK45';
  const rawImageUrl = data.image_url || '';
  const sep = rawImageUrl.includes('?') ? '&' : '?';
  const imageUrl = getAssetUrl(`${rawImageUrl}${sep}v=${imageVersion}`);
  const filename = data.image_filename || `EU_PORK_MARKET_${data.week || 'WK45'}_${data.year || 2026}.png`;

  const bucharestWeek = getCurrentBucharestISOWeek();
  const isCurrentWeekInAudit = Boolean(
    data && data.week && (
      bucharestWeek.targetWeek !== data.week || (data.year && bucharestWeek.targetYear !== data.year)
    )
  );

  const downloadJsonExport = () => {
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `EU_PORK_MARKET_EXPORT_${data.week}_${data.year}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(dlUrl);
    } catch {
      // Fallback
    }
  };

  if (isLoading || data === BASELINE_FALLBACK) return <div className="min-h-screen p-6 bg-slate-950 text-white space-y-5">
    <button onClick={onBack}>← Înapoi la dashboard</button>
    <p role="status">{isLoading ? 'Se verifică ediția europeană…' : 'Ediție indisponibilă. Nu există un export validat accesibil.'}</p>
    {!isLoading && <><button onClick={()=>window.location.reload()}>Reîncearcă</button><MarketHistory kind="eu"/></>}
  </div>;
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur sticky top-0 z-40 pt-[max(0.25rem,env(safe-area-inset-top))]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-semibold border border-slate-700 transition cursor-pointer shrink-0"
              title="Revenire la ecranul principal"
            >
              <ArrowLeft className="w-4 h-4 text-emerald-400" />
              <span className="hidden xs:inline sm:inline">Înapoi la dashboard</span>
              <span className="inline xs:hidden sm:hidden">Înapoi</span>
            </button>
            <div className="h-6 w-px bg-slate-800 hidden sm:block" />
            <div className="shrink-0 flex items-center justify-center">
              <img 
                src={getAssetUrl('/eu_pork_market_logo.png')} 
                alt="EU Pork Market Logo" 
                className="w-8 h-8 sm:w-9 sm:h-9 object-contain rounded-lg drop-shadow-[0_2px_8px_rgba(236,72,153,0.3)]" 
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold text-white tracking-tight truncate">EU PORK MARKET</h1>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                8 COTAȚII EUROPENE DE REFERINȚĂ | MONITORIZARE SĂPTĂMÂNALĂ
              </p>
            </div>
          </div>

          {/* Antet Dreapta: Perioadă analizată & Smart Refresh */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <div className="text-right shrink-0 hidden md:block">
              <span className="text-[10px] sm:text-[11px] text-slate-400 block leading-tight">Perioadă analizată</span>
              <span className="text-xs sm:text-sm font-semibold text-slate-200">{data.period}</span>
            </div>
            <div className="h-7 w-px bg-slate-800 hidden md:block" />
            <SmartRefreshButton
              module="eu-pork"
              lastVerifiedAt={
                manifest?.modules?.eu_pork_market?.last_verified_update ||
                (data.updated ? `${data.updated} · ${data.updated_time || '16:00'}` : '12.11.2026 · 16:00')
              }
              status={data.release_status === 'RELEASE_PASS' ? 'SUCCESS' : 'PARTIAL'}
              statusLabel={data.release_status === 'RELEASE_PASS' ? 'Actualizat' : 'Parțial'}
              onRefreshCompleted={async () => {
                try {
                  const url = getAssetUrl(`/data/eu_pork_market_export.json?v=${Date.now()}`);
                  const res = await fetch(url, { cache: 'no-store' });
                  if (res.ok) {
                    const json = await res.json();
                    if (json?.release_status === 'RELEASE_PASS' && Array.isArray(json.rows) && json.rows.length === 8) {
                      setData(json);
                    }
                  }
                } catch {}
              }}
            />
          </div>
        </div>

        {/* Tab switcher: scrollabil orizontal pe mobil (Exact 3 secțiuni) */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 flex gap-1.5 sm:gap-2 border-t border-slate-800/60 pt-1 overflow-x-auto no-scrollbar touch-scroll whitespace-nowrap">
          <button
            onClick={() => setSelectedTab('visual')}
            className={`px-3 sm:px-4 py-2 text-xs font-medium border-b-2 transition flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer ${
              selectedTab === 'visual'
                ? 'border-pink-500 text-pink-400 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" /> Raport Săptămânal
          </button>
          <button
            onClick={() => setSelectedTab('history')}
            className={`px-3 sm:px-4 py-2 text-xs font-medium border-b-2 transition flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer ${
              selectedTab === 'history'
                ? 'border-pink-500 text-pink-400 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <HistoryIcon className="w-3.5 h-3.5" /> Istoric
          </button>
          <button
            onClick={() => setSelectedTab('benchmarks')}
            className={`px-3 sm:px-4 py-2 text-xs font-medium border-b-2 transition flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer ${
              selectedTab === 'benchmarks'
                ? 'border-pink-500 text-pink-400 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Scale className="w-3.5 h-3.5" /> Cotații Europene
          </button>
          <button
            onClick={() => setSelectedTab('takeaways')}
            className={`px-3 sm:px-4 py-2 text-xs font-medium border-b-2 transition flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer ${
              selectedTab === 'takeaways'
                ? 'border-pink-500 text-pink-400 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" /> Analiză & Implicații Comerciale
          </button>
          <button
            onClick={() => setSelectedTab('simulator')}
            className={`px-3 sm:px-4 py-2 text-xs font-medium border-b-2 transition flex items-center gap-1.5 sm:gap-2 shrink-0 cursor-pointer ${
              selectedTab === 'simulator'
                ? 'border-pink-500 text-pink-400 bg-slate-800/40'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" /> Pork Cuts Price Simulator
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">

        {/* Banner Săptămâna Curentă în Monitorizare conform Politicii FAIL_CLOSED */}
        {isCurrentWeekInAudit && (
          <div className="bg-gradient-to-r from-amber-950/70 via-slate-900 to-amber-950/70 border border-amber-500/40 rounded-xl p-3.5 sm:p-4 shadow-xl text-slate-200">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 mt-0.5 sm:mt-0">
                  <Clock className="w-4 h-4 sm:w-5 sm:h-5 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs sm:text-sm font-bold text-amber-300 tracking-wide uppercase font-mono">
                      SĂPTĂMÂNA CURENTĂ ÎN MONITORIZARE ({bucharestWeek.targetWeek} · {bucharestWeek.targetPeriod})
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                      BENCHMARK VERIFICAT
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Raportul afișat este cel mai recent benchmark european validat (<strong className="text-white font-semibold">{data.week} · {data.period}</strong>). Cotațiile pentru {bucharestWeek.targetWeek} se consolidează și validează joi la 16:00 Europe/Bucharest (închiderea burselor Mercolleida, VEZG și CUN).
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {selectedTab === 'history' && <MarketHistory kind="eu" />}
        {/* Tab 1: Visual Report & Executive View — Începe direct sub meniul de navigare */}
        {selectedTab === 'visual' && (
          <div className="bg-slate-900 rounded-xl p-3 sm:p-5 border border-slate-800 shadow-xl space-y-3">
            {/* Titlul dinamic RAPORT SĂPTĂMÂNA XX & Comenzile vizuale Mărește | Salvează imaginea */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
              <h2 className="text-base sm:text-lg md:text-xl font-bold text-white tracking-tight uppercase text-left">
                RAPORT SĂPTĂMÂNA {data.week ? data.week.replace(/\D/g, '') : '45'}
              </h2>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onZoomImage(imageUrl, `RAPORT SĂPTĂMÂNA ${data.week ? data.week.replace(/\D/g, '') : '45'} — EU PORK MARKET`)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-semibold border border-slate-700 shadow-sm transition cursor-pointer"
                  title="Mărește imaginea în ecran complet"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-slate-300" />
                  <span>Mărește</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDownloadImage(imageUrl, filename)}
                  disabled={isDownloading}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold shadow-md shadow-emerald-950/40 border border-emerald-500/50 transition cursor-pointer"
                  title="Salvează imaginea raportului (PNG oficial validat)"
                >
                  {isDownloading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{isDownloading ? 'Se procesează...' : 'Salvează imaginea'}</span>
                </button>
              </div>
            </div>

            {/* Rendered Image Display — centrată, raport original 4:3 */}
            <div className="relative bg-slate-950 rounded-lg p-1.5 sm:p-2.5 border border-slate-800/80 overflow-hidden flex justify-center items-center">
              <img
                src={imageUrl}
                alt={`EU Pork Market Weekly — RAPORT SĂPTĂMÂNA ${data.week ? data.week.replace(/\D/g, '') : '45'}`}
                className="w-full max-w-5xl h-auto max-h-[78vh] object-contain rounded shadow-2xl cursor-pointer transition hover:opacity-95"
                onClick={() => onZoomImage(imageUrl, `RAPORT SĂPTĂMÂNA ${data.week ? data.week.replace(/\D/g, '') : '45'} — EU PORK MARKET`)}
                title="Click pentru a mări imaginea"
              />
            </div>
          </div>
        )}

        {/* Tab 2: Benchmarks Table */}
        {selectedTab === 'benchmarks' && (
          <div className="bg-slate-900 rounded-xl p-4 sm:p-6 border border-slate-800 shadow-xl space-y-4">
            <div className="pb-3 border-b border-slate-800">
              <h2 className="text-base font-semibold text-white">
                Cotații Europene de Referință — {data.week} ({data.period})
              </h2>
            </div>

            <div className="overflow-x-auto touch-scroll rounded-lg border border-slate-800">
              <div className="sm:hidden px-3 py-1.5 bg-slate-800/40 border-b border-slate-800 text-[11px] text-slate-400 text-center flex items-center justify-center gap-1">
                <span>← Glisați orizontal pentru toate cele 8 piețe UE →</span>
              </div>
              <table className="w-full text-left text-xs text-slate-300 min-w-[720px]">
                <thead className="bg-slate-800/80 text-slate-200 uppercase font-semibold text-[11px] border-b border-slate-700">
                  <tr>
                    <th className="py-3 px-3">#</th>
                    <th className="py-3 px-3">Piață UE</th>
                    <th className="py-3 px-4">Cotație Oficială</th>
                    <th className="py-3 px-3 text-right">Preț</th>
                    <th className="py-3 px-3">Unitate</th>
                    <th className="py-3 px-3 text-center">WoW</th>
                    <th className="py-3 px-3 text-center">Tendință</th>
                    <th className="py-3 px-4">Sursă & Dată Publicare</th>
                    <th className="py-3 px-3">Bază Calcul</th>
                    <th className="py-3 px-3 text-center">Freshness & Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 font-mono">
                  {data.rows?.map((row, idx) => {
                    const isWeaker = row.trend === 'WEAKENING';
                    const isRising = row.trend === 'RISING';
                    const isStable = row.trend === 'STABLE';
                    const isLatest = row.trend === 'LATEST' || row.freshness_status === 'LATEST_AVAILABLE';
                    const isNQ = row.status === 'NQ' || row.freshness_status === 'NQ';
                    const isCurrent = row.freshness_status === 'CURRENT_VERIFIED' || (!row.freshness_status && row.status === 'VERIFIED');

                    return (
                      <tr key={row.market} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 text-slate-500 font-sans">{idx + 1}</td>
                        <td className="py-3 px-3 font-sans font-medium text-white flex items-center gap-1.5">
                          <span className="text-base">{row.flag}</span>
                          <span>{row.country}</span>
                        </td>
                        <td className="py-3 px-4 font-sans font-bold text-amber-300">
                          {row.market}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-sm text-white">
                          {row.price}
                        </td>
                        <td className="py-3 px-3 text-slate-300">
                          {row.unit}
                        </td>
                        <td className={`py-3 px-3 text-center font-bold ${
                          String(row.wow).startsWith('+') ? 'text-emerald-400' : 
                          String(row.wow).startsWith('-') ? 'text-red-400' : 
                          row.wow === '—' ? 'text-slate-500' : 'text-slate-300'
                        }`}>
                          {row.wow}
                        </td>
                        <td className="py-3 px-3 text-center font-sans">
                          {isWeaker && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-red-500/10 text-red-400 border border-red-500/20">
                              <TrendingDown className="w-3 h-3" /> WEAKENING
                            </span>
                          )}
                          {isRising && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              <TrendingUp className="w-3 h-3" /> RISING
                            </span>
                          )}
                          {isStable && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                              <Minus className="w-3 h-3" /> STABLE
                            </span>
                          )}
                          {isLatest && !isWeaker && !isRising && !isStable && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20" title="Cotație anterioară disponibilă (ședință curentă în desfășurare)">
                              LATEST
                            </span>
                          )}
                          {isNQ && (
                            <span className="text-slate-400 font-mono text-[11px]">NQ</span>
                          )}
                          {!isWeaker && !isRising && !isStable && !isLatest && !isNQ && (
                            <span className="text-slate-400 font-mono text-[11px]">{row.trend}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-300 font-sans text-[11px]">
                          <div className="font-medium text-slate-200 flex items-center gap-1.5 flex-wrap">
                            <span>{row.source_date || row.source}</span>
                            {row.confirmation_level ? (
                              <span className={`text-[8.5px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${
                                row.confirmation_level === 'CONFIRMAT SECUNDAR'
                                  ? 'bg-sky-950/80 text-sky-300 border border-sky-600/60'
                                  : 'bg-emerald-950/80 text-emerald-300 border border-emerald-600/60'
                              }`}>
                                {row.confirmation_level}
                              </span>
                            ) : row.source_type ? (
                              <span className={`text-[9px] px-1.5 py-0.5 rounded font-semibold uppercase tracking-wider ${
                                row.source_type === 'SECONDARY'
                                  ? 'bg-sky-950/80 text-sky-300 border border-sky-600/60'
                                  : 'bg-slate-800 text-slate-400 border border-slate-700'
                              }`}>
                                {row.source_type}
                              </span>
                            ) : null}
                          </div>
                          {row.source_publication_date && (
                            <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <Calendar className="w-2.5 h-2.5 text-slate-500" />
                              <span>Publ: {row.source_publication_date}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 font-sans text-slate-400 text-[11px]">
                          {row.basis}
                        </td>
                        <td className="py-3 px-3 text-center font-sans">
                          {isCurrent && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] rounded bg-emerald-500/20 text-emerald-400 font-semibold border border-emerald-500/30 whitespace-nowrap">
                              <CheckCircle2 className="w-2.5 h-2.5" /> CURRENT VERIFIED
                            </span>
                          )}
                          {row.freshness_status === 'LATEST_AVAILABLE' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] rounded bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30 whitespace-nowrap" title="Cotație oficială din ședința anterioară; ședința săptămânii curente este în desfășurare">
                              <Clock className="w-2.5 h-2.5" /> LATEST AVAILABLE
                            </span>
                          )}
                          {isNQ && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] rounded bg-slate-800 text-slate-400 font-semibold border border-slate-700 whitespace-nowrap" title="Licitație cu acces restricționat / fără preț clearing formulat public">
                              <Lock className="w-2.5 h-2.5" /> NQ (RESTRICTED)
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Regulă de Integritate a Unităților & Standard de Carcasă:</strong> Cotațiile din Spania (Mercolleida) și Italia (CUN) sunt exprimate în greutate vie (live-weight), în timp ce Germania (VEZG) și Olanda (Vion) sunt exprimate în carcasă. Protocolul interzice conversia sau mediarea artificială între baze diferite. Dacă o cotație lipsește, se marchează obligatoriu N/V sau NQ.
              </span>
            </div>
          </div>
        )}

        {/* Tab 3: Takeaways & Lower Panels */}
        {selectedTab === 'takeaways' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Panel 1: Market Signal */}
            <div className="bg-slate-900 rounded-xl p-6 border border-emerald-900/40 shadow-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                    {data.market_signal_title || 'MARKET SIGNAL'}
                  </h3>
                </div>
                <div className="text-2xl font-black text-emerald-400 tracking-tight mb-3">
                  {data.market_signal}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                  {data.market_signal_body}
                </p>
              </div>
              <div className="mt-6 pt-3 border-t border-slate-800 text-[11px] text-slate-500">
                Barometru de achiziție | Fresh Meat Retail BI
              </div>
            </div>

            {/* Panel 2: Key Takeaways */}
            <div className="bg-slate-900 rounded-xl p-6 border border-slate-800 shadow-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                    KEY TAKEAWAYS
                  </h3>
                </div>
                <ul className="space-y-3 text-xs text-slate-300">
                  {data.takeaways?.map((t, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 mt-1.5" />
                      <span className="leading-relaxed">{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6 pt-3 border-t border-slate-800 text-[11px] text-slate-500">
                Sinteză comparativă piețe europene
              </div>
            </div>

            {/* Panel 3: Implications for Buyers */}
            <div className="bg-slate-900 rounded-xl p-6 border border-slate-800 shadow-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                    IMPLICATIONS FOR BUYERS
                  </h3>
                </div>
                <ul className="space-y-3 text-xs text-slate-300">
                  {data.implications?.map((imp, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-emerald-400 font-bold shrink-0">•</span>
                      <span className="leading-relaxed font-medium">{imp}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6 pt-3 border-t border-slate-800 text-[11px] text-slate-500">
                Recomandare Executivă Retail Procurement
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Pork Cuts Price Simulator */}
        {selectedTab === 'simulator' && (
          <div className="max-w-3xl w-full mx-auto bg-slate-900 rounded-xl p-3.5 sm:p-4 border border-slate-800 shadow-xl space-y-2.5">
            <div className="flex flex-row items-center justify-between gap-3 pb-2.5 border-b border-slate-800/80">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-emerald-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                  Pork Cuts Price Simulator
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <label htmlFor="carcassPriceInput" className="text-xs font-medium text-slate-300 whitespace-nowrap">
                  Preț carcasă (EUR/kg)
                </label>
                <input
                  id="carcassPriceInput"
                  type="text"
                  inputMode="decimal"
                  value={carcassPriceStr}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || /^[0-9]*[.,]?[0-9]*$/.test(val)) {
                      isUserEditedRef.current = true;
                      setCarcassPriceStr(val);
                    }
                  }}
                  className="w-20 sm:w-24 bg-slate-950 border border-slate-700/80 focus:border-pink-500 focus:ring-1 focus:ring-pink-500 rounded-md px-2.5 py-1 text-right font-mono text-white text-xs sm:text-sm font-semibold outline-none transition"
                  placeholder="N/V"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-700 bg-slate-950/60 p-4 text-sm text-slate-300 space-y-2" aria-live="polite">
              <p>{!ready ? 'Introdu un preț pozitiv sub 1.000 €/kg pentru simulare.' : isUserEditedRef.current ? 'Scenariu manual' : 'Germania VEZG · '+data.week+' / '+data.year}</p>
              {!getActiveVezgQuotation(data) && <p className="text-amber-300">VEZG neverificat pentru această ediție. Prețul trebuie introdus manual.</p>}
              {ready && <p>{balanced ? 'Calcul verificat pentru 100 kg de carcasă.' : 'Calcul nevalidat. Verifică datele de intrare.'}</p>}
            </div>
            <div className="overflow-x-auto touch-scroll rounded-lg border border-slate-800/80 w-full">
              <table className="w-full table-fixed text-left text-xs text-slate-300 min-w-[460px]">
                <colgroup>
                  <col className="w-[38%]" />
                  <col className="w-[17%]" />
                  <col className="w-[23%]" />
                  <col className="w-[22%]" />
                </colgroup>
                <thead className="bg-slate-800/70 text-slate-300 uppercase font-semibold text-[11px] tracking-wider border-b border-slate-700/80">
                  <tr className="h-[34px]">
                    <th className="py-1.5 px-3 text-left font-semibold text-slate-300">Produs</th>
                    <th className="py-1.5 px-3 text-center font-semibold text-slate-300">Randament</th>
                    <th className="py-1.5 px-3 text-center font-semibold text-slate-300">Cantitate din 100 kg</th>
                    <th className="py-1.5 px-3 text-right font-semibold text-pink-400">Preț estimat EUR/kg</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-[12px] sm:text-[13px]">
                  {simulatedCuts.map((item) => (
                    <tr key={item.name} className="h-[33px] hover:bg-slate-800/40 transition-colors duration-150">
                      <td className="py-1.5 px-3 text-left font-medium text-slate-100 truncate">{item.name}</td>
                      <td className="py-1.5 px-3 text-center text-slate-300 font-mono tabular-nums">{item.yieldPercent}%</td>
                      <td className="py-1.5 px-3 text-center text-slate-300 font-mono tabular-nums">
                        {item.quantityKg.toFixed(2).replace('.', ',')} kg
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold text-pink-400 font-mono tabular-nums">
                        {balanced ? item.estimatedPrice.toFixed(2).replace('.', ',') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] text-slate-400 italic text-left pt-0.5">
              Prețuri estimative calculate pe baza costului carcasei și a randamentelor de tranșare. Nu reprezintă cotații de piață.
            </p>
          </div>
        )}
      </main>

      {/* Universal Shared Footer */}
      <Footer />
    </div>
  );
}
