"""Build complete, link-free product sections from refreshed public supplier pages."""
import importlib.util
import json
import re
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tmp/orotex-python'))
from bs4 import BeautifulSoup
spec = importlib.util.spec_from_file_location('orotex_builder', ROOT / 'scripts/build-orotex-storefront.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


def scrub(text):
    """Keep factual details; source prices and contact destinations do not become store offers."""
    text = re.sub(r'\$\s*[\d,.]+\+?', '', text)
    text = re.sub(r'\b[\d.]+\s*(?:cents|dollars)\s*per\s*(?:piece|unit|pair)', '', text, flags=re.I)
    text = re.sub(r'\bat\s+per\s+(?:piece|unit|pair)', '', text, flags=re.I)
    text = re.sub(r'Pricing Model for this program:', 'Published quantity configurations:', text, flags=re.I)
    text = re.sub(r'^\s*for\s+(?=\d)', 'Quantity configuration: ', text, flags=re.I)
    text = re.sub(r'\b(?:www\.)?(?:truckloadliquidations|smartsourcewholesale)\.com\b', 'our team', text, flags=re.I)
    text = re.sub(r'[\w.+-]+@[\w.-]+\.[a-z]+', '', text, flags=re.I)
    text = re.sub(r'\b(?:Truckload Liquidations|Smart Source Wholesale)\b', 'the supplier', text, flags=re.I)
    return re.sub(r'\s+', ' ', text).strip()


def sanitize(blocks):
    """Remove source-only navigation and obsolete offers while retaining lists and quantities."""
    output = []
    skip = False
    for block in blocks:
        if block['type'] == 'heading':
            skip = bool(re.search(r'related.*categor|secure your|customers also', block['text'], re.I))
        if skip:
            continue
        if 'text' in block:
            original = block['text']
            if '$' in original and re.search(r'price|pricing|cost|retail value|retail', original, re.I):
                # Retail estimates already have their own typed field; do not mix them into prices.
                if block['type'] != 'paragraph':
                    continue
            block['text'] = scrub(original)
            if not block['text'] or re.fullmatch(r'(?:to|from|[-–—/:])+', block['text'], re.I):
                continue
        if block['type'] == 'list':
            block['items'] = [scrub(x) for x in block['items'] if not ('$' in x and re.search(r'price|retail|cost', x, re.I))]
            block['items'] = [x for x in block['items'] if x]
            if not block['items']:
                continue
        if block['type'] == 'table':
            block['head'] = [scrub(x) for x in block['head']]
            block['rows'] = [[scrub(x) for x in row] for row in block['rows']]
        output.append(block)
    return output


def main():
    """Generate a detail overlay; original snapshots, prices and availability remain unchanged."""
    products = json.loads((ROOT / 'data/truckloads/catalog.json').read_text(encoding='utf-8'))['products']
    copy = json.loads((ROOT / 'data/truckloads/storefront-pricing.json').read_text(encoding='utf-8'))['product_copy']
    output = {}
    report = []
    for product in products:
        file = ROOT / '.tmp/product-detail-pages' / (product['id'] + '.html')
        soup = BeautifulSoup(file.read_text(encoding='utf-8'), 'html.parser')
        for node in soup.select('script,style,noscript,form,iframe'):
            node.decompose()
        selected = []
        if product['supplier_id'] == 'smartsource':
            panel = soup.select_one('main .sidebar .pallet')
            if panel:
                container = BeautifulSoup('<div></div>', 'html.parser').div
                for node in panel.find_all(['p','ul','ol','table'], recursive=False):
                    if node.name == 'table':
                        table = BeautifulSoup('<table><tr><th>Specification</th><th>Details</th></tr></table>', 'html.parser')
                        for row in node.find_all('tr'):
                            cells = row.find_all(['th','td'])
                            if len(cells) == 2:
                                tr = table.new_tag('tr')
                                for cell in cells:
                                    td = table.new_tag('td')
                                    td.string = cell.get_text(' ',strip=True).rstrip(':') or 'Not specified'
                                    tr.append(td)
                                table.table.append(tr)
                        container.append(table)
                    else:
                        # Preserve tier quantities on separate lines without obsolete supplier prices.
                        fragment = BeautifulSoup(str(node), 'html.parser')
                        for br in fragment.find_all('br'):
                            br.replace_with('\n')
                        for line in fragment.get_text().splitlines():
                            if not line.strip():
                                continue
                            paragraph = soup.new_tag('p')
                            paragraph.string = line.strip()
                            container.append(paragraph)
                selected = [container]
        else:
            heading = next((h for h in soup.find_all(['h2','h3']) if re.search(r'^(?:truckload|pallet|product|load|container load) details$',h.get_text(' ',strip=True),re.I)), None)
            if heading:
                selected = [heading.parent]
            else:
                # Legacy templates put product copy in editable text containers, separate from menus.
                selected = [node for node in soup.select('.dmNewParagraph')
                            if not node.find_parent(['header','footer']) and len(node.get_text(' ',strip=True)) > 150
                            and not re.search(r'copyright|privacy policy|secure your next|sign up|subscribe|email specials',node.get_text(' ',strip=True),re.I)]
        blocks = []
        for container in selected:
            blocks.extend(builder.description_blocks({'id':product['id'], 'description_html':str(container), 'short_description':''}))
        blocks = sanitize(blocks)
        if product['supplier_id'] != 'smartsource':
            # The original fact table includes count/size details outside the prose section.
            # Supplier prices remain evidence only and cannot replace the owner's current prices.
            fields = {}
            for observation in product['specification_observations']:
                for label, value in observation['fields'].items():
                    if value and not re.search(r'price|retail|wholesale|charge', label, re.I):
                        fields[label] = scrub(value)
            if fields:
                blocks.extend([
                    {'type': 'heading', 'level': 2, 'text': 'Published lot specifications'},
                    {'type': 'table', 'head': ['Specification', 'Details'], 'rows': [[label, value] for label, value in fields.items()]},
                ])
        # Existing factual summaries remain useful alongside all the newly extracted sections.
        summary = copy.get(product['id'], {}).get('description', product['description'])
        if not blocks:
            blocks = [{'type':'paragraph','text':summary}]
        if product['supplier_id']=='smartsource':
            blocks.insert(0,{'type':'heading','level':2,'text':'Product details'})
        seen = set()
        unique = []
        for block in blocks:
            block.pop('id',None)
            key = json.dumps(block,sort_keys=True)
            if key not in seen:
                seen.add(key)
                block['id'] = f"{product['id']}-complete-{len(unique)+1}"
                unique.append(block)
        description = builder.blocks_text(unique)
        output[product['id']] = {'description':description,'detail_blocks':unique}
        report.append({'id':product['id'],'source_url':product['canonical_url'],'selected_sections':len(selected),'blocks':len(unique),'source_file':str(file.relative_to(ROOT))})
    folder=ROOT/'data/product-details'
    (folder/'storefront.json').write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (folder/'detail-report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    print(f'Prepared full detail sections for {len(output)} products; {sum(not x["selected_sections"] for x in report)} extraction fallbacks.')


if __name__=='__main__':
    main()
