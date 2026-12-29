"""Build storefront records from the archived supplier snapshot; never edit source evidence."""
import json
import re
import shutil
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tmp/orotex-python'))
from bs4 import BeautifulSoup


def clean(value):
    """Remove the unwanted image label while keeping readable supplier wording."""
    return re.sub(r'\bsamples?\b', '', value or '', flags=re.I).strip()



def product_text(tag):
    """Keep source text readable without external URLs or supplier contact instructions."""
    text = clean(re.sub(r'\s+', ' ', tag.get_text(' ', strip=True)))
    text = re.sub(r'https?://[^\s<>]+', '', text)
    text = re.sub(r'Orotex(?: Liquidation)?', 'our team', text, flags=re.I)
    text = re.sub(r'Contact our team today.*', 'Contact our team for current lot details and pricing.', text)
    return text.strip()


def description_blocks(product):
    """Convert product-specific HTML into safe, link-free blocks in source order.

    Images stay in the gallery. Supplier-wide checkout, visits and shipping policies are not
    imported as store promises; this site's existing checkout and fulfillment panels cover them.
    """
    soup = BeautifulSoup(product['description_html'], 'html.parser')
    blocks = []
    for tag in soup.find_all(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'table']):
        if tag.find_parent(['ul', 'ol', 'table']):
            continue
        text = product_text(tag)
        if not text:
            continue
        if tag.name.startswith('h') and tag.name[1:].isdigit():
            blocks.append({'type': 'heading', 'level': 2 if tag.name in ['h1', 'h2'] else 3, 'text': text})
        elif tag.name in ['ul', 'ol']:
            items = [product_text(li) for li in tag.find_all('li', recursive=False)]
            if any(items):
                blocks.append({'type': 'list', 'ordered': tag.name == 'ol', 'items': [x for x in items if x]})
        elif tag.name == 'table':
            rows = [[product_text(cell) for cell in row.find_all(['th', 'td'], recursive=False)]
                    for row in tag.find_all('tr')]
            rows = [row for row in rows if any(row)]
            if rows:
                has_header = bool(tag.find('th'))
                blocks.append({'type': 'table', 'head': rows[0] if has_header else [], 'rows': rows[1:] if has_header else rows})
        else:
            # These sentences describe the source company's operations, not the product.
            if re.search(r'our (?:Miami|Hialeah)|our.*warehouse|Ex.Works|we assure|ready for immediate shipment|book.*appointment', text, re.I):
                continue
            blocks.append({'type': 'paragraph', 'text': text})
    if not blocks:
        # Older supplier templates use plain text rather than semantic paragraph elements.
        fallback = product_text(soup) or clean(product['short_description'])
        if fallback:
            blocks.append({'type': 'paragraph', 'text': fallback})
    for index, block in enumerate(blocks):
        block['id'] = f"{product['id']}-detail-{index + 1}"
    return blocks


def blocks_text(blocks):
    """Keep the searchable/admin description in sync with the structured public content."""
    parts = []
    for block in blocks:
        if 'text' in block:
            parts.append(block['text'])
        elif block['type'] == 'list':
            parts.extend(block['items'])
        elif block['type'] == 'table':
            parts.extend(' | '.join(row) for row in [block['head'], *block['rows']] if row)
    return '\n\n'.join(parts)


def published_sizes(blocks):
    """Read the explicit size section instead of inferring sizes from photographs."""
    for index, block in enumerate(blocks):
        if block.get('text', '').lower() == 'size range':
            return blocks_text([b for b in blocks[index+1:index+3] if b['type'] != 'heading']) or None
    return None


def build():
    """Map source facts, deduplicate image sizes, and copy public manifest downloads."""
    source = json.loads((ROOT / 'data/orotex/catalog.json').read_text(encoding='utf-8'))
    overrides_path = ROOT / 'data/orotex/availability-overrides.json'
    overrides = json.loads(overrides_path.read_text(encoding='utf-8')) if overrides_path.exists() else {}
    records = []
    for p in source['products']:
        sid = p['id']
        q = p['quantity']
        count = q.get('minimum_units') or q.get('units')
        qty = {'min': count, 'max': q.get('maximum_units', count), 'unit': 'item', 'approximate': bool(q.get('is_range'))} if count else None
        # Preserve headings, paragraph boundaries, lists and tables as reusable content blocks.
        blocks = description_blocks(p)
        description = blocks_text(blocks) or clean(p['short_description']) or clean(p['name'])
        specs = {clean(s['name']): clean(s['value']) for s in p['specifications'] if s['name'] not in ['Warehouse', 'Shipping']}
        if p['minimum_order_published']:
            specs['Minimum order'] = clean(p['minimum_order_published'])
        photos = []
        seen = set()
        images = [i for i in p['images'] if i.get('is_primary_in_family', True)]
        images += [i for f in p['manifest']['files'] for i in f.get('embedded_images', [])]
        for i in images:
            if i['sha256'] in seen:
                continue
            seen.add(i['sha256'])
            photos.append({'id': f'{sid}-image-{len(photos)+1}', 'url': i['public_url'], 'source_url': i.get('source_url', p['source']['url']), 'alt': clean(i.get('alt')) or clean(p['name']), 'description': clean(i.get('caption_original')) or clean(i.get('alt')) or clean(p['name']), 'source_alt': i.get('alt_original'), 'description_source': 'supplier_metadata', 'visual_review_status': 'not_reviewed', 'usage_status': 'approved_sample', 'visual_role': 'lot_photo', 'shared_image_ids': [], 'review_notes': [], 'gallery_order': len(photos)+1, 'is_sample': True, 'source_id': sid, 'width': i['width'], 'height': i['height'], 'format': i.get('format', Path(i['local_path']).suffix[1:]), 'byte_size': i['bytes'], 'sha256': i['sha256']})
        manifests = []
        for f in p['manifest']['files']:
            if f.get('download_status') != 'downloaded':
                continue
            path = Path('public/downloads/orotex') / p['slug'] / Path(f['local_path']).name
            (ROOT / path).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / f['local_path'], ROOT / path)
            manifests.append({'url': '/' + path.relative_to('public').as_posix(), 'label': clean(f['label']) or 'Manifest (PDF)'})
        condition = p['condition_published'] or ''
        if p['slug'] == 'hiking-boots-jerko':
            qty = {'min': 5040, 'max': 5040, 'unit': 'item', 'approximate': False}
            q = {**q, 'text_published': '5,040 pairs in the published total lot; per-pallet quantity not specified'}
            specs.update({'Total pairs (whole lot)': '5,040', 'Total cartons (whole lot)': '840',
                          'Pairs per carton': '6', 'Styles and color variations': '7',
                          'Packaging': 'Single-size cartons', 'Sizes': 'U.S. men’s 5–13, depending on style'})
            condition = 'Brand new; closeout inventory'

        codes = ['overstock'] if 'overstock' in condition.lower() else ['new'] if re.search(r'\bnew\b', condition, re.I) else ['customer_returns'] if 'return' in condition.lower() else []
        records.append({'supplier_id': 'orotex', 'id': sid, 'slug': 'orotex-' + p['slug'], 'name': clean(p['name']), 'supplier_product_code': p['sku'] or p['slug'], 'supplier_code_aliases': [], 'retailer': None, 'lot_type': {'pallet': 'pallet_lot', 'truckload': 'truckload'}.get(p['lot_format'], 'bulk_lot'), 'category_ids': ['footwear' if p['category']=='footwear' else 'clothing'], 'description': description, 'description_type': 'original_summary', 'detail_blocks': blocks, 'availability': {'status': overrides.get(sid, {}).get('status', 'sold_out' if p['availability']['status']=='sold_out' else 'unknown'), 'independently_verified': False, 'source_id': sid}, 'condition': {'codes': codes, 'source_text': clean(condition) or None}, 'quantities': {'pallets': None, 'items': qty, 'boxes': None, 'minimum_order': None, 'sizes': published_sizes(blocks), 'source_pallet_count': None, 'source_piece_count': q.get('text_published')}, 'estimated_values': {'retail_minor': None, 'wholesale_minor': None, 'currency': 'USD'}, 'shipping': {'origin_country': None, 'origin_states': [], 'source_origin': 'Location to be confirmed', 'lead_time_business_days': None, 'published_freight_minor': None, 'freight_currency': 'USD', 'freight_scope': None}, 'export_only': False, 'excluded_contents': [], 'images': photos, 'primary_offer_id': None, 'offer_ids': [], 'issue_ids': [], 'canonical_url': p['source']['url'], 'url_aliases': [], 'detail_source_id': sid, 'observed_at': p['source']['retrieved_at'], 'specification_observations': [{'source_id': sid, 'section': 'primary_table', 'fields': specs}], 'listing_source_ids': [], 'manifests': manifests})
    path = ROOT / 'data/orotex/storefront.json'
    path.write_text(json.dumps(records, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(f'Prepared {len(records)} listings with {sum(len(p["images"]) for p in records)} distinct gallery images.')


if __name__ == '__main__':
    build()
