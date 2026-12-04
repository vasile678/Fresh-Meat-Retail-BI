"""Publish the current EU report and check the files that the site actually reads."""
import datetime as dt
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from zoneinfo import ZoneInfo
from PIL import Image

base = Path(__file__).resolve().parent
public = base.parent / 'public'
now = dt.datetime.now(ZoneInfo('Europe/Bucharest'))
year, number, _ = now.isocalendar()
week = f'WK{number:02d}'
subprocess.run([sys.executable, str(base / 'eu_pork_collector.py'), '--run-pipeline'], check=True)
report = json.loads((public / 'data/eu_pork_market_export.json').read_text())
dataset = (base / f'EU_PORK_MARKET_DATASET_{week}.json').read_bytes()
assert report['hashes']['dataset_sha256'] == hashlib.sha256(dataset).hexdigest()
assert report['week'] == week and report['year'] == year and report['release_status'] == 'RELEASE_PASS'
assert len(report['rows']) == 8
for row in report['rows']:
    if row['status'] == 'VERIFIED':
        date = dt.datetime.strptime(row['quotation_date'], '%d.%m.%Y').date()
        assert date.isocalendar()[:2] == (year, number) and date <= now.date()
    else:
        assert row['price'] in ('N/V', 'NQ')
with Image.open(public / f'EU_PORK_MARKET_{week}_{year}.png') as image:
    assert image.size == (1536, 1024)
    image.verify()
