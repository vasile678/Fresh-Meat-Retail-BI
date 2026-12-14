"""Parse live retailer evidence. No historical prices or invented offer dates."""
import datetime as dt
import hashlib
import html
import json
import math
import re
import unicodedata
from html.parser import HTMLParser
from urllib.parse import urljoin
from zoneinfo import ZoneInfo

TZ = ZoneInfo('Europe/Bucharest')
KVI = ['Spată porc fără os', 'Pulpă porc fără os', 'Cotlet porc fără os',
       'Ceafă porc fără os', 'Piept pui dezosat']
PRIMARY = {
    'Kaufland': ['https://www.kaufland.ro/oferte/oferte-saptamanale.html'],
    'Lidl': ['https://www.lidl.ro/h/carne-proaspata/h10095752'],
    'PENNY': ['https://www.penny.ro/produse/carne-proaspata',
              'https://www.penny.ro/categorie/carne-proaspata-porc-si-vita-5642',
              'https://www.penny.ro/categorie/carne-proaspata-pui-si-curcan-5641'],
    'Carrefour': ['https://carrefour.ro/campanii/oferte-saptamanale'],
    'Auchan': ['https://www.auchan.ro/carne-si-peste/carne-de-porc/c',
               'https://www.auchan.ro/carne-si-peste/carne-de-pasare/c'],
}


def normalized(value):
    text = html.unescape(re.sub('<[^>]+>', ' ', str(value)))
    return ''.join(c for c in unicodedata.normalize('NFKD', text.lower())
                   if not unicodedata.combining(c))


def match_kvi(name):
    """Require species, cut and explicit boneless state; reject processed/premium cuts."""
    text = normalized(name)
    if re.search(r'\b(afumat\w*|marinat\w*|tocat\w*|congelat\w*|gatit[aei]|gata gatit|'
                 r'semipreparat\w*|iberico|rulada|gulas|salam|carnati|carnaciori)\b', text):
        return None
    if re.search(r'\bcu\s+os\b', text) or not re.search(r'\bfara\s+os\b|\bdezosat\w*', text):
        return None
    if re.search(r'\bpiept\b', text) and re.search(r'\bpui\b', text) and not re.search(r'\bcurcan\b', text):
        return KVI[4]
    if not re.search(r'\bporc\b', text):
        return None
    for cut, kvi in zip(['spata', 'pulpa', 'cotlet', 'ceafa'], KVI):
        if re.search(r'\b' + cut + r'\b', text):
            return kvi
    return None


def source_date(value):
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return dt.datetime.fromtimestamp(value, TZ).date()
    if isinstance(value, str):
        try:
            parsed = dt.datetime.fromisoformat(value.replace('Z', '+00:00'))
            return parsed.astimezone(TZ).date() if parsed.tzinfo else parsed.date()
        except ValueError:
            pass
    raise ValueError('Missing or invalid source validity date')


def price_per_kg(price, unit):
    """Only normalize an explicit sale unit; never treat an unknown pack as 1 kg."""
    if isinstance(price, bool):
        raise ValueError('Invalid price')
    number = float(str(price).replace(',', '.'))
    if not math.isfinite(number) or number <= 0:
        raise ValueError('Invalid price')
    unit = normalized(unit).replace('per ', '').strip()
    if unit in ('kg', 'kgm', '1 kg', '/kg', 'lei/kg'):
        mass = 1
    else:
        match = re.fullmatch(r'(\d+(?:[.,]\d+)?)\s*(kg|g|gr)', unit)
        if not match:
            raise ValueError('Missing explicit mass unit')
        mass = float(match[1].replace(',', '.')) / (1000 if match[2] in ('g', 'gr') else 1)
    return round(number / mass, 2)


class Payloads(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.roots = []
        self.scripts = []
        self._script = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'script':
            self._script = []
        raw = attrs.get('data-grid-data')
        if raw:
            try:
                self.roots.append(json.loads(raw))
            except ValueError:
                pass

    def handle_data(self, text):
        if self._script is not None:
            self._script.append(text)

    def handle_endtag(self, tag):
        if tag == 'script' and self._script is not None:
            raw = ''.join(self._script).strip()
            self._script = None
            try:
                self.roots.append(json.loads(raw))
            except ValueError:
                # Kaufland embeds literal JSON in a JS assignment. Parse JSON, never execute JS.
                for match in re.finditer(r'window\.SSR\[[^]]+\]\s*=\s*(\{)', raw):
                    try:
                        value, _ = json.JSONDecoder().raw_decode(raw[match.start(1):])
                        self.roots.append(value)
                    except ValueError:
                        pass


def objects(value):
    if isinstance(value, dict):
        yield value
        for item in value.values():
            yield from objects(item)
    elif isinstance(value, list):
        for item in value:
            yield from objects(item)


def extract_offers(retailer, body):
    """Yield source-derived records; validate all of them separately before use."""
    parser = Payloads()
    parser.feed(body)
    for root in parser.roots:
        for item in objects(root):
            if retailer == 'Kaufland' and item.get('offerId') and 'dateFrom' in item:
                name = ' '.join(str(item.get(k) or '') for k in
                                ('title', 'subtitle', 'detailTitle', 'detailDescription'))
                yield dict(name=name, price=item.get('price'), unit=item.get('unit'),
                           start=item.get('dateFrom'), end=item.get('dateTo'),
                           currency='RON', offer_id=item['offerId'],
                           discount=item.get('discount'), mechanic='reducere catalog',
                           conditions='Kaufland România; verifica magazinul si stocul local')
            elif retailer == 'Lidl' and isinstance(item.get('regionsPrices'), dict):
                name = ' '.join([str(item.get('fullTitle') or ''),
                                 str((item.get('keyfacts') if isinstance(item.get('keyfacts'), dict) else {}).get('description') or '')])
                stock = (item.get('stockAvailability') if isinstance(item.get('stockAvailability'), dict) else {}).get('badgeInfoV2', [])
                stock = stock if isinstance(stock, list) else []
                for region, prices in item['regionsPrices'].items():
                    if not isinstance(prices, dict):
                        continue
                    for field, mechanic in [('currentPrice', 'pret catalog standard'),
                                              ('currentLidlPlusPrice', 'pret cu card Lidl Plus')]:
                        price = prices.get(field)
                        if field == 'currentLidlPlusPrice' and price:
                            price = price.get('price')
                        if not isinstance(price, dict):
                            continue
                        for window in stock:
                            if not isinstance(window, dict):
                                continue
                            # Use advertised store availability, not CMS price creation timestamps.
                            try:
                                start = max(source_date(window.get('validFrom')), source_date(price.get('startDate')))
                                end = min(source_date(window.get('validUntil')), source_date(price.get('endDate')))
                            except (ValueError, TypeError, OverflowError):
                                continue
                            yield dict(name=name, price=price.get('price'),
                                       unit=price.get('packaging', {}).get('text'),
                                       start=start.isoformat(), end=end.isoformat(),
                                       currency=price.get('currencyCode'),
                                       offer_id=str(item.get('itemId')), path=item.get('canonicalUrl'),
                                       mechanic=mechanic, card=(field == 'currentLidlPlusPrice'),
                                       region=region, conditions=mechanic + '; regiune sursa ' + region,
                                       discount=(price.get('discount') or {}).get('discountText'),
                                       standard_price=re.findall(r'fara lidl plus\s+([0-9]+[.,][0-9]+)',
                                                               normalized(price.get('basePrice', {}).get('text', ''))))
            # Interoperable Product/Offer fallback, including independent catalogs.
            elif item.get('@type') == 'Product':
                offers = item.get('offers', [])
                offers = offers if isinstance(offers, list) else [offers]
                for offer in offers:
                    if not isinstance(offer, dict):
                        continue
                    spec = offer.get('priceSpecification') if isinstance(offer.get('priceSpecification'), dict) else {}
                    quantity = spec.get('referenceQuantity') if isinstance(spec.get('referenceQuantity'), dict) else {}
                    unit = quantity.get('unitCode')
                    if quantity.get('value') is not None and unit:
                        unit = f"{quantity['value']} {'kg' if unit == 'KGM' else 'g' if unit == 'GRM' else unit}"
                    yield dict(name=item.get('name', ''), price=spec.get('price', offer.get('price')),
                               unit=unit, start=offer.get('validFrom'),
                               end=offer.get('priceValidUntil') or offer.get('validThrough'),
                               currency=offer.get('priceCurrency'), offer_id=item.get('sku'),
                               path=offer.get('url') or item.get('url'), mechanic='oferta sursa')


def validate_offer(offer, target_week, target_year):
    kvi = match_kvi(offer.get('name', ''))
    if not kvi:
        raise ValueError('Non-comparable product')
    if offer.get('currency') != 'RON':
        raise ValueError('Unverified currency')
    start, end = source_date(offer.get('start')), source_date(offer.get('end'))
    monday = dt.date.fromisocalendar(target_year, int(target_week.removeprefix('WK')), 1)
    sunday = monday + dt.timedelta(days=6)
    if end < start or end < monday - dt.timedelta(days=3) or start > sunday + dt.timedelta(days=3):
        raise ValueError('Offer validity does not overlap target ISO week +/- 3 days')
    price = price_per_kg(offer.get('price'), offer.get('unit'))
    return kvi, price, start, end


def collect_live(retailer, target_week, target_year, fetch, secondary=(), simulate_primary_down=False):
    """Inspect sources once per retailer; preserve missing evidence as unverified, never a price."""
    dt.date.fromisocalendar(target_year, int(target_week.removeprefix('WK')), 1)
    now = dt.datetime.now(dt.timezone.utc).isoformat()
    attempted, reachable, captures, candidates, rejected = [], [], [], {}, []
    sources = [(url, False) for url in PRIMARY[retailer]]
    sources += [(source['url'], True) for source in secondary]
    for url, fallback in sources:
        attempted.append(url)
        code, error, body = (0, 'SIMULATED_PRIMARY_OUTAGE', '') if simulate_primary_down and not fallback else fetch(url)
        if code != 200 or not body:
            captures.append(dict(url=url, status=code, error=error))
            continue
        reachable.append(url)
        sha = hashlib.sha256(body.encode('utf-8')).hexdigest()
        captures.append(dict(url=url, status=code, payload_sha256=sha, checked_at=now))
        try:
            offers = list(extract_offers(retailer if not fallback else 'Secondary', body))
        except (ValueError, KeyError, TypeError, OverflowError) as error:
            rejected.append(dict(source=url, reason='Unsupported or malformed structured payload: ' + str(error)))
            continue
        for offer in offers:
            if not match_kvi(offer.get('name', '')):
                continue
            try:
                kvi, price, start, end = validate_offer(offer, target_week, target_year)
            except (ValueError, TypeError, KeyError, OverflowError) as error:
                rejected.append(dict(source=url, product=offer.get('name'), reason=str(error)))
                continue
            evidence = dict(offer=offer, source_url=url, payload_sha256=sha, checked_at=now)
            source_url = urljoin(url, offer.get('path') or url)
            # Never follow/attribute a product link outside the fetched source's host.
            from urllib.parse import urlparse
            if urlparse(source_url).hostname != urlparse(url).hostname:
                source_url = url
            record = dict(status='VERIFIED', exact_product=html.unescape(re.sub('<[^>]+>', ' ', offer['name'])).strip(),
                          price_lei_kg=price, validity=f'{start:%d.%m.%Y}–{end:%d.%m.%Y}',
                          source=source_url, source_date=now[:10], checked_at=now,
                          sources_checked=list(attempted), result=f'VERIFIED: {price} lei/kg; {start}/{end}; {source_url}',
                          mechanic=offer.get('mechanic', 'oferta sursa'), discount=offer.get('discount') or '—',
                          confirmation_level='CONFIRMAT SECUNDAR' if fallback else 'CONFIRMAT PRIMAR',
                          source_hierarchy='NIVEL_2_SECUNDAR' if fallback else 'NIVEL_1_PRIMAR',
                          fallback_used=fallback, evidence=evidence,
                          conditions=offer.get('conditions', ''))
            if offer.get('card'):
                record['price_card_lei_kg'] = price
                record['mechanic_type'] = 'LIDL_PLUS_CARD'
                if offer.get('standard_price'):
                    record['price_standard_lei_kg'] = price_per_kg(offer['standard_price'][0], offer['unit'])
            else:
                record['price_standard_lei_kg'] = price
            if offer.get('region'):
                record['region'] = str(offer['region'])
            if fallback:
                record['fallback_source'] = url
            # Prefer direct official evidence; then the lower comparable price within that tier.
            rank = (fallback, price)
            if kvi not in candidates or rank < candidates[kvi][0]:
                candidates[kvi] = rank, record
    result = {}
    for kvi in KVI:
        if kvi in candidates:
            result[kvi] = candidates[kvi][1]
            result[kvi]['sources_checked'] = list(attempted)
        else:
            status = 'N/V' if reachable else 'NC'
            note = 'Nu s-a extras o oferta comparabila cu pret, unitate si valabilitate verificabile pentru saptamana ceruta.'
            result[kvi] = dict(status=status, confirmation_level='INDISPONIBIL' if reachable else 'NECONFIRMAT',
                               source=reachable[0] if reachable else PRIMARY[retailer][0], source_date=now[:10],
                               note=note, result=status + ': ' + note, checked_at=now,
                               sources_checked=list(attempted), fallback_used=simulate_primary_down,
                               evidence=dict(source_captures=captures, rejected=rejected))
    return result
