"""Collect public Orotex apparel/footwear listings and their original product assets.

This is an evidence snapshot, not a storefront import. It never sends supplier forms,
uses private APIs, invents prices/manifests, or changes any application database.
Requires beautifulsoup4 (or the workspace-local .tmp/orotex-python parser installation).
"""
from __future__ import annotations
from bs4 import BeautifulSoup
import csv
import hashlib
import io
import json
import re
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tmp/orotex-python'))

BASE = 'https://orotexliquidation.com'
OUT = ROOT / 'data/orotex'
RAW = OUT / 'raw'
ASSETS = ROOT / 'public/images/products/orotex'
DOCS = OUT / 'manifests'
STAMP = datetime.now(timezone.utc).isoformat()
NS = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
ERRORS = []


def dump(file, value):
    """Write UTF-8 JSON with stable indentation so records are easy to maintain locally."""
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def fetch(url, target):
    """Cache public downloads; retry transient failures without losing completed work."""
    if target.exists() and target.stat().st_size:
        return target.read_bytes()
    target.parent.mkdir(parents=True, exist_ok=True)
    temp = target.with_name(target.name + '.partial')
    command = [
        'curl.exe',
        '--fail',
        '--location',
        '--silent',
        '--show-error',
        '--max-time',
        '50',
        '--connect-timeout',
        '15',
        '--retry',
        '2',
        '--retry-delay',
        '2',
        '--user-agent',
        'Mozilla/5.0',
        '--output',
        str(temp),
        url]
    result = subprocess.run(command, capture_output=True, timeout=180)
    if result.returncode or not temp.exists() or not temp.stat().st_size:
        temp.unlink(missing_ok=True)
        raise RuntimeError(
            f'HTTP download failed for {url}: {
                result.stderr.decode(
                    errors="replace")[
                    :140]}')
    temp.replace(target)
    return target.read_bytes()


def soup_of(raw):
    return BeautifulSoup(raw, 'html.parser')


def text(node):
    if not node:
        return ''
    clone = soup_of(str(node))
    for element in clone.select('script,style,noscript,form,svg'):
        element.decompose()
    return clone.get_text(' ', strip=True)


def clean_url(url):
    parsed = urlsplit(urljoin(BASE, url))
    return parsed._replace(fragment='', query='').geturl()


def slug_for(url):
    return urlsplit(url).path.strip('/').split('/')[-1] or 'index'


def safe_name(value):
    return re.sub(r'[^a-zA-Z0-9._-]+', '-', unquote(value)).strip('-')[:110] or 'asset'


def is_image(url):
    return bool(re.search(r'\.(?:jpe?g|png|webp|avif|gif)(?:[?#]|$)', url, re.I))


def image_source(img):
    """Prefer explicit original gallery images, otherwise the largest published srcset."""
    for attr in ['data-large_image', 'data-large-image', 'data-full-url']:
        if img.get(attr):
            return urljoin(BASE, img[attr])
    parent = img.find_parent('a')
    if parent and is_image(parent.get('href', '')):
        return urljoin(BASE, parent['href'])
    candidates = []
    for chunk in (img.get('data-srcset') or img.get('srcset') or '').split(','):
        bits = chunk.strip().split()
        if bits:
            candidates.append(
                (float(re.sub('[^0-9.]', '', bits[-1]) or 0) if len(bits) > 1 else 0, bits[0]))
    if candidates:
        return urljoin(BASE, max(candidates)[1])
    return urljoin(BASE, img.get('data-src') or img.get('data-lazy-src') or img.get('src') or '')


def parse_product(url):
    """Keep supplier wording and raw evidence separate from normalized purchase fields."""
    raw_path = RAW / 'products' / \
        (slug_for(url) + '-' + hashlib.sha256(url.encode()).hexdigest()[:8] + '.html')
    soup = soup_of(fetch(url, raw_path))
    heading = soup.select_one('h1.product_title')
    main = soup.select_one('div.product')
    if not heading or not main:
        return {
            'url': url,
            'excluded_reason': 'not_a_product_detail_page',
            'raw_html': str(
                raw_path.relative_to(ROOT))}
    title = text(heading)
    categories = [text(a) for a in main.select('.posted_in a,.woocommerce-breadcrumb a')]
    relevant = urlsplit(url).path.startswith(
        ('/clothing/',
         '/shoes/')) or bool(
        re.search(
            r'apparel|clothing|fashion|jeans|denim|pants|shorts|shirts|sweater|footwear|sneaker|boots|shoes|underwear|swimwear|ties|handbags',
            title,
            re.I))
    if not relevant:
        return {
            'url': url,
            'title': title,
            'excluded_reason': 'outside_apparel_and_footwear',
            'raw_html': str(
                raw_path.relative_to(ROOT))}
    canonical = soup.select_one('link[rel="canonical"]')
    canonical_url = canonical.get('href', url) if canonical else url
    short = main.select_one('.woocommerce-product-details__short-description')
    description = main.select_one('#tab-description')
    summary = main.select_one('.summary')
    structured = []
    for script in soup.select('script[type="application/ld+json"]'):
        try:
            structured.append(json.loads(script.string or script.get_text()))
        except (ValueError, TypeError):
            pass
    specs = []
    if summary:
        for strong in summary.select('strong'):
            label = text(strong)
            if label in ['Source', 'Condition', 'Quantity', 'Lot Type', 'Warehouse', 'Shipping']:
                parent = strong.parent
                value = text(parent)
                if value.startswith(label):
                    value = value[len(label):].strip(' :')
                specs.append({'name': label, 'value': value})
    for area in [main.select_one('#tab-description'),
                 main.select_one('#tab-additional_information')]:
        if not area:
            continue
        for row in area.select('tr'):
            cells = row.select('th,td')
            if len(cells) >= 2:
                specs.append({'name': text(cells[0]),
                              'value': ' | '.join(text(c) for c in cells[1:])})
        for box in area.select('.oxd-price > div,.oxd-specs > div'):
            label = text(box.select_one('small'))
            if label:
                value = text(box)
                specs.append({'name': label, 'value': value[len(label):].strip()})
    by_name = {s['name'].lower(): s['value'] for s in specs}
    price_node = summary.select_one('.price') if summary else None
    price_text = text(price_node)
    explicit_prices = [s for s in specs if re.search(r'price|cost|pricing|precio', s['name'], re.I)]
    if not price_text and explicit_prices:
        price_text = ' | '.join(f"{p['name']}: {p['value']}" for p in explicit_prices)
    amounts = re.findall(r'\$\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)', price_text)
    amount = float(amounts[0].replace(',', '')) if len(amounts) == 1 else None
    variants = []
    for form in main.select('form[data-product_variations]'):
        try:
            parsed = json.loads(form.get('data-product_variations') or '[]')
            if isinstance(parsed, list):
                variants.extend(parsed)
        except ValueError:
            pass
    availability = 'sold_out' if 'outofstock' in main.get(
        'class', []) or main.select_one('.stock.out-of-stock') else 'not_confirmed'
    stock = text(main.select_one('.stock'))
    status_evidence = [stock] if stock else []
    if main.select_one('.orotex-sold-badge,.orotex-badge-sold'):
        availability = 'sold_out'
    all_main_text = text(main)
    details_text = text(description)
    units_text = by_name.get('quantity') or by_name.get(
        'pieces in lot') or by_name.get('units per pallet') or None
    unit_match = re.search(r'([0-9][0-9,]*)', units_text or '')
    packing = by_name.get('lot type', '')
    format_hint = 'truckload' if '/truckload/' in url or re.search(
        r'truckload', title, re.I) else 'pallet' if re.search(
        r'pallet|per pallet', title + ' ' + (
            units_text or ''), re.I) else 'wholesale_lot'
    image_map = {}
    for selector, role in [('.woocommerce-product-gallery img', 'gallery'), ('#tab-description img',
                                                                             'description'), ('.woocommerce-product-details__short-description img', 'description')]:
        for img in main.select(selector):
            image_url = image_source(img)
            if is_image(image_url):
                image_map.setdefault(
                    image_url, {
                        'source_url': image_url, 'role': role, 'alt_original': img.get(
                            'alt', ''), 'title_original': img.get(
                            'title', ''), 'caption_original': text(
                            img.find_parent('figure').select_one('figcaption')) if img.find_parent('figure') else '', 'source_attributes': dict(
                            img.attrs)})
    for variant in variants:
        img = variant.get('image') or {}
        image_url = img.get('full_src') or img.get('src')
        if image_url and is_image(image_url):
            image_map.setdefault(
                image_url, {
                    'source_url': image_url, 'role': 'variant', 'alt_original': img.get(
                        'alt', ''), 'title_original': img.get(
                        'title', ''), 'caption_original': img.get(
                        'caption', '')})
    manifests = []
    seen_links = set()
    for a in main.select('a[href]'):
        if a.find_parent(class_='related'):
            continue
        href = urljoin(url, a['href'])
        label = text(a)
        if re.search(
            r'\.(?:pdf|csv|xlsx?|ods|zip)(?:[?#]|$)',
            href,
            re.I) or (
            'manifest' in (
                label +
                ' ' +
                href).lower() and not href.startswith(
                ('javascript:',
                 'mailto:',
                 'tel:')) and not (
                'wa.me' in href or '#' in a['href'])):
            if href not in seen_links:
                manifests.append({'source_url': href, 'label': label, 'download_status': 'pending'})
                seen_links.add(href)
    manifest_mentions = [text(n) for n in main.select(
        'p,li') if re.search(r'manifest', text(n), re.I)]
    tabs = []
    for tab in main.select('.woocommerce-Tabs-panel'):
        tabs.append({'id': tab.get('id'), 'text': text(tab), 'html': str(tab)})
    videos = sorted(set(urljoin(url, e.get('src') or e.get('href') or '') for e in main.select(
        'iframe[src],video[src],video source[src],a[href]') if re.search(r'youtu|vimeo|\.(mp4|webm)', e.get('src') or e.get('href') or '', re.I)))
    item = {
        'id': 'orotex-' + main.get(
            'id',
            slug_for(url)).replace(
            'product-',
            ''),
        'source': {
            'supplier': 'Orotex Liquidation',
                'url': url,
                'canonical_url': canonical_url,
                'retrieved_at': STAMP,
                'raw_html_path': str(
                    raw_path.relative_to(ROOT)).replace(
                        '\\',
                        '/'),
            'alternate_languages': [
                    {
                        'language': e.get('hreflang'),
                        'url': e.get('href')} for e in soup.select('link[rel="alternate"][hreflang]')]},
        'slug': slug_for(canonical_url),
        'name': title,
        'category': 'footwear' if '/shoes/' in url or re.search(
            r'\b(shoes|sneakers|boots|footwear)\b',
            title,
            re.I) else 'apparel',
        'subcategories_published': categories,
        'lot_format': format_hint,
        'sku': text(
            main.select_one('.sku')) or None,
        'short_description': text(short),
        'description': details_text,
        'description_html': str(description) if description else None,
        'price': {
            'amount': amount,
            'currency': 'USD' if amounts else None,
            'display_text': price_text or None,
            'status': 'published' if amounts else 'not_published_request_supplier',
            'basis': 'unspecified',
            'all_amounts_published': amounts,
            'evidence': explicit_prices},
        'availability': {
            'status': availability,
            'text_published': stock or None,
            'evidence': status_evidence,
            'note': 'Snapshot only. Confirm current inventory directly with the supplier.'},
        'quantity': {
            'units': int(
                unit_match[1].replace(
                    ',',
                    '')) if unit_match else None,
            'text_published': units_text,
            'unit_type': 'pairs' if re.search(
                r'pairs',
                units_text or '',
                re.I) else 'pieces' if unit_match else None},
        'condition_published': by_name.get('condition'),
        'source_type_published': by_name.get('source'),
        'warehouse_published': by_name.get('warehouse'),
        'shipping_published': by_name.get('shipping'),
        'minimum_order_published': next(
            (text(n) for n in main.select('p,li,span') if re.search(
                r'^Minimum Purchase:',
                text(n))),
            None),
        'specifications': specs,
        'variants': variants,
        'images': list(
            image_map.values()),
        'manifest': {
            'status': 'download_links_found' if manifests else 'mentioned_no_public_download' if manifest_mentions else 'not_published',
            'mentions': list(
                dict.fromkeys(manifest_mentions)),
            'files': manifests},
        'videos': videos,
        'tabs': tabs,
        'structured_data': structured,
        'product_page_text': all_main_text}
    quantity_range = re.search(r'([0-9][0-9,]*)\s*[-–—]\s*([0-9][0-9,]*)', units_text or '')
    if quantity_range:
        item['quantity'].update({
            'units': None,
            'minimum_units': int(quantity_range[1].replace(',', '')),
            'maximum_units': int(quantity_range[2].replace(',', '')),
            'is_range': True,
        })
    item['variant_options'] = [
        {'name': select.get('name'), 'options': [
            {'value': opt.get('value'), 'label': opt.get_text(' ', strip=True)}
            for opt in select.select('option') if opt.get('value')
        ]}
        for select in main.select('form.variations_form select[name]')
    ]
    return item


def download_assets(product):
    """Save originals under their own product, recording exact paths, hashes and source captions."""
    folder = ASSETS / product['slug']
    seen_hashes = {}
    for index, image in enumerate(product['images'], 1):
        url = image['source_url']
        name = f'{index:02d}-' + safe_name(urlsplit(url).path.split('/')[-1])
        target = folder / name
        try:
            body = fetch(url, target)
            if body.lstrip().startswith((b'<!DOCTYPE', b'<html', b'<?xml')):
                raise ValueError('Image URL returned markup instead of image bytes')
            digest = hashlib.sha256(body).hexdigest()
            image.update({'filename': name,
                          'local_path': str(target.relative_to(ROOT)).replace('\\',
                                                                              '/'),
                          'public_url': '/' + str(target.relative_to(ROOT / 'public')).replace('\\',
                                                                                               '/'),
                          'bytes': len(body),
                          'sha256': digest,
                          'gallery_order': index,
                          'download_status': 'downloaded',
                          'alt': image['alt_original'] or f"{product['name']} - product image {index}",
                          'alt_origin': 'supplier' if image['alt_original'] else 'generated_from_product_name'})
            if digest in seen_hashes:
                image['duplicate_of'] = seen_hashes[digest]
            seen_hashes.setdefault(digest, name)
        except Exception as error:
            image.update({'download_status': 'failed', 'error': str(error)[:240]})
            ERRORS.append({'product': product['slug'], 'url': url,
                          'kind': 'image', 'error': str(error)[:240]})
    for index, entry in enumerate(product['manifest']['files'], 1):
        url = entry['source_url']
        # Only download publicly linked documents; never follow inquiry forms or protected storage.
        if not re.search(r'\.(?:pdf|csv|xlsx?|ods|zip)(?:[?#]|$)', url, re.I):
            entry['download_status'] = 'link_only_not_direct_file'
            continue
        try:
            target = DOCS / product['slug'] / \
                (f'{index:02d}-' + safe_name(urlsplit(url).path.split('/')[-1]))
            body = fetch(url, target)
            entry.update({'download_status': 'downloaded', 'local_path': str(target.relative_to(ROOT)).replace(
                '\\', '/'), 'sha256': hashlib.sha256(body).hexdigest(), 'bytes': len(body)})
        except Exception as error:
            entry.update({'download_status': 'failed', 'error': str(error)[:240]})
            ERRORS.append({'product': product['slug'], 'url': url,
                          'kind': 'manifest', 'error': str(error)[:240]})
    dump(OUT / 'products' / (product['slug'] + '.json'), product)
    return product


def main():
    """Discover all English sitemap products, classify before download, then verify coverage."""
    OUT.mkdir(parents=True, exist_ok=True)
    xml = fetch(BASE + '/product-sitemap.xml', RAW / 'product-sitemap.xml')
    root = ET.fromstring(xml)
    urls = [n.text for n in root.findall('s:url/s:loc', NS)]
    candidates = sorted(set(u for u in urls if '/es/' not in u and urlsplit(u).path != '/shop/'))
    dump(OUT / 'discovery.json',
         {'sitemap_urls': urls,
          'candidate_urls': candidates,
          'scope': 'All public English apparel and footwear listings in the product sitemap; includes pallet, bulk lot and separately labelled truckload formats.'})
    records, excluded, failures = [], [], []
    with ThreadPoolExecutor(max_workers=3) as pool:
        futures = {pool.submit(parse_product, u): u for u in candidates}
        for future in as_completed(futures):
            url = futures[future]
            try:
                result = future.result()
                if result.get('excluded_reason'):
                    excluded.append(result)
                else:
                    records.append(result)
                print(
                    f'Pages: {
                        len(records)} relevant, {
                        len(excluded)} excluded, {
                        len(failures)} failed',
                    flush=True)
            except Exception as error:
                failures.append({'url': url, 'error': str(error)[:240]})
                print(f'Page failed: {url}', flush=True)
    unique = {}
    for product in records:
        unique.setdefault(product['id'], product)
    records = sorted(unique.values(), key=lambda p: (p['category'], p['name']))
    with ThreadPoolExecutor(max_workers=3) as pool:
        futures = [pool.submit(download_assets, p) for p in records]
        for index, future in enumerate(as_completed(futures), 1):
            product = future.result()
            print(
                f"Assets {index}/{len(records)}: {product['name']} ({len(product['images'])} images)", flush=True)
    report = {
        'retrieved_at': STAMP,
        'candidate_pages': len(candidates),
        'products': len(records),
        'categories': {
            c: sum(
                p['category'] == c for p in records) for c in [
                'apparel',
                'footwear']},
        'formats': {
            f: sum(
                p['lot_format'] == f for p in records) for f in [
                'pallet',
                'truckload',
                'wholesale_lot']},
        'image_references': sum(
            len(
                p['images']) for p in records),
        'images_downloaded': sum(
            i.get('download_status') == 'downloaded' for p in records for i in p['images']),
        'downloaded_bytes': sum(
            i.get(
                'bytes',
                0) for p in records for i in p['images']),
        'products_without_images': [
            p['slug'] for p in records if not p['images']],
        'published_prices': sum(
            p['price']['status'] == 'published' for p in records),
        'manifest_downloads': sum(
            f.get('download_status') == 'downloaded' for p in records for f in p['manifest']['files']),
        'excluded_pages': excluded,
        'page_failures': failures,
        'asset_failures': ERRORS}
    dump(OUT / 'catalog.json',
         {'schema_version': 1,
          'supplier': {'name': 'Orotex Liquidation',
                       'url': BASE},
          'retrieved_at': STAMP,
          'source_index': BASE + '/liquidation-pallets/',
          'products': records})
    dump(OUT / 'collection-report.json', report)
    with (OUT / 'products.csv').open('w', newline='', encoding='utf-8-sig') as handle:
        writer = csv.writer(handle)
        writer.writerow(['id',
                         'name',
                         'category',
                         'format',
                         'price',
                         'currency',
                         'price_status',
                         'quantity',
                         'condition',
                         'availability',
                         'images',
                         'manifest_status',
                         'source_url'])
        for p in records:
            writer.writerow([p['id'],
                             p['name'],
                             p['category'],
                             p['lot_format'],
                             p['price']['amount'],
                             p['price']['currency'],
                             p['price']['status'],
                             p['quantity']['text_published'],
                             p['condition_published'],
                             p['availability']['status'],
                             len(p['images']),
                             p['manifest']['status'],
                             p['source']['url']])
    print(json.dumps({k: v for k, v in report.items() if k not in [
          'excluded_pages', 'page_failures', 'asset_failures']}, ensure_ascii=False), flush=True)
    print('Page failures:', len(failures), 'asset failures:', len(ERRORS), flush=True)


if __name__ == '__main__':
    main()
