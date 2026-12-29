"""Prepare human-readable local previews and verify that every downloaded asset remains mapped to its lot."""
from pathlib import Path
import json
import hashlib
import html
import os
import re
import sys
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'.tmp/orotex-python'))
OUT = ROOT/'data/orotex'


def h(value): return html.escape(str(value or ''))


def local_link(
    file,
    from_file): return Path(
        os.path.relpath(
            ROOT/file,
            from_file.parent)).as_posix()


def manifest_images(doc, product, entry):
    """Export manifest photographs without losing which product, PDF and pages they belong to."""
    records, seen = [], {}
    for number, page in enumerate(doc, 1):
        for item in page.get_images(full=True):
            xref = item[0]
            if xref in seen:
                seen[xref]['pages'].append(number)
                continue
            asset = doc.extract_image(xref)
            body = asset['image']
            folder = ROOT / 'public/images/products/orotex' / product['slug'] / 'manifest-images'
            folder.mkdir(parents=True, exist_ok=True)
            target = folder / f"page-{number:02d}-image-{len(records)+1:02d}.{asset['ext']}"
            target.write_bytes(body)
            record = {
                'source_manifest_path': entry['local_path'], 'pages': [number], 'xref': xref,
                'role': 'manifest_embedded',
                'alt': f"{product['name']} - manifest page {number}, image {len(records)+1}",
                'alt_origin': 'generated_from_product_and_manifest_page',
                'local_path': target.relative_to(ROOT).as_posix(),
                'public_url': '/' + target.relative_to(ROOT / 'public').as_posix(),
                'width': asset['width'], 'height': asset['height'],
                'sha256': hashlib.sha256(body).hexdigest(), 'bytes': len(body),
            }
            records.append(record)
            seen[xref] = record
    return records


def main():
    catalog = json.loads((OUT/'catalog.json').read_text(encoding='utf8'))
    report = json.loads((OUT/'collection-report.json').read_text(encoding='utf8'))
    previews = OUT/'previews'
    previews.mkdir(exist_ok=True)
    seen_ids = set()
    image_count = 0
    errors = []
    for product in catalog['products']:
        assert product['id'] not in seen_ids
        seen_ids.add(product['id'])
        preview = previews/(product['slug']+'.html')
        # A supplier can publish image derivatives separately. Preserve them all
        # but label the original families.
        families = {}
        for image in product['images']:
            key = re.sub(r'-\d+x\d+(?=\.[^.]+$)', '', image['source_url'])
            families.setdefault(key, []).append(image)
            if image.get('download_status') != 'downloaded':
                errors.append({'product': product['slug'],
                               'image': image['source_url'],
                               'error': 'not downloaded'})
                continue
            file = ROOT/image['local_path']
            assert file.exists()
            assert hashlib.sha256(file.read_bytes()).hexdigest() == image['sha256']
            image_count += 1
        for key, images in families.items():
            first = next((i for i in images if i['source_url'] == key), images[0])
            for image in images:
                image['original_family'] = key
                image['is_primary_in_family'] = image is first
                image['family_primary_local_path'] = first.get('local_path')
        product['gallery_original_count'] = len(families)
        quantities = product['quantity']['text_published'] or 'Not published'
        facts = [
            ('Source product',
             product['id']),
            ('Category',
             product['category']),
            ('Format',
             product['lot_format']),
            ('Price',
             product['price']['display_text'] or 'Not publicly published — supplier quote required'),
            ('Quantity',
             quantities),
            ('Condition',
             product['condition_published'] or 'Not published'),
            ('Availability',
             product['availability']['status']),
            ('Manifest',
             product['manifest']['status'])]
        gallery = ''.join('<figure><a href="' +
                          h(local_link(i['local_path'], preview)) +
                          '"><img loading="lazy" src="' +
                          h(local_link(i['local_path'], preview)) +
                          '" alt="' +
                          h(i['alt']) +
                          '"></a><figcaption>' +
                          h(i['alt']) +
                          ('<br>' +
                              h(i['caption_original'])if i.get('caption_original')else '') +
                          '</figcaption></figure>'for i in product['images']if i.get('download_status') == 'downloaded' and i.get('is_primary_in_family'))
        manifests = ''
        for entry in product['manifest']['files']:
            if entry.get('download_status') != 'downloaded':
                continue
            target = ROOT/entry['local_path']
            assert target.exists()
            assert hashlib.sha256(target.read_bytes()).hexdigest() == entry['sha256']
            manifests += '<li><a href="' + \
                h(local_link(entry['local_path'], preview))+'">'+h(entry['label'] or target.name)+'</a></li>'
            if target.suffix.lower() == '.pdf':
                import pymupdf
                doc = pymupdf.open(target)
                pages = []
                for number, page in enumerate(doc, 1):
                    tables = []
                    try:
                        tables = [table.extract()for table in page.find_tables().tables]
                    except Exception:
                        pass
                    pages.append({'page': number, 'text': page.get_text(), 'tables': tables})
                parsed = target.with_suffix('.json')
                parsed.write_text(
                    json.dumps(
                        {
                            'source_url': entry['source_url'],
                            'product_id': product['id'],
                            'pages': pages},
                        ensure_ascii=False,
                        indent=2)+'\n',
                    encoding='utf8')
                txt = target.with_suffix('.txt')
                txt.write_text(
                    '\n\n'.join(
                        f"PAGE {
                            p['page']}\n{
                            p['text']}"for p in pages),
                    encoding='utf8')
                entry['extracted_json_path'] = parsed.relative_to(ROOT).as_posix()
                entry['extracted_text_path'] = txt.relative_to(ROOT).as_posix()
                entry['pages'] = len(pages)
                png = ROOT/'.tmp/orotex-manifest-review' / (product['slug']+'.png')
                png.parent.mkdir(parents=True, exist_ok=True)
                doc[0].get_pixmap(matrix=pymupdf.Matrix(1, 1)).save(png)
                entry['embedded_images'] = manifest_images(doc, product, entry)
                manifests += '<li><a href="' + \
                    h(local_link(entry['extracted_json_path'], preview)) + '">Manifest rows (JSON)</a></li>'
                manifests += '<li><a href="' + \
                    h(local_link(entry['extracted_text_path'], preview)) + '">Manifest text</a></li>'
        specs = ''.join('<tr><th>'+h(s['name'])+'</th><td>' +
                        h(s['value'])+'</td></tr>'for s in product['specifications'])
        details = ''.join('<details><summary>' +
                          h(t['id']) +
                          '</summary><p class="description">' +
                          h(t['text']) +
                          '</p></details>'for t in product['tabs']if t['id'] != 'tab-description')
        css = 'body{font:16px/1.6 system-ui,sans-serif;color:#153b2a;background:#f3f7f3;max-width:1180px;margin:auto;padding:24px}a{color:#216d43}h1{line-height:1.2}table{width:100%;border-collapse:collapse;background:white;margin:20px 0}th,td{padding:10px;border-bottom:1px solid #dde8df;text-align:left;vertical-align:top}th{width:25%}.description{white-space:pre-wrap;background:white;padding:20px;border-radius:12px}.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:20px}figure{margin:0;padding:12px;background:white;border-radius:12px}img{width:100%;height:260px;object-fit:contain}figcaption{font-size:13px;color:#536c5c}summary{cursor:pointer;font-weight:600;padding:12px}small{color:#536c5c}'
        content = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+h(
            product['name'])+'</title><style>'+css+'</style><a href="../index.html">All collected products</a><h1>'+h(
            product['name'])+'</h1><p><a href="'+h(
            product['source']['url'])+'">Original supplier listing</a> · <small>Local research snapshot; no stock or pricing guarantee.</small></p><table>'+''.join(
                '<tr><th>'+h(k)+'</th><td>'+h(v)+'</td></tr>'for k, v in facts)+'</table><p class="description">'+h(
                    product['short_description'])+'</p><h2>Product description</h2><p class="description">'+h(
                        product['description'])+'</p><h2>Published specifications</h2><table>'+specs+'</table>'+(
                            '<h2>Manifest files</h2><ul>'+manifests+'</ul>'if manifests else '<p>No public downloadable manifest was supplied for this listing.</p>')+'<h2>Product images ('+str(
                                len(families))+' original families)</h2><div class="gallery">'+gallery+'</div>'+details+'</html>'
        preview.write_text(content, encoding='utf8')
        product['local_preview_path'] = preview.relative_to(ROOT).as_posix()
        (OUT/'products'/(product['slug']+'.json')).write_text(json.dumps(product,
                                                                         ensure_ascii=False, indent=2)+'\n', encoding='utf8')
    (OUT/'catalog.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=2)+'\n', encoding='utf8')
    index = OUT/'index.html'
    rows = []
    for p in catalog['products']:
        rows.append('<tr><td><a href="previews/' +
                    h(p['slug']) +
                    '.html">' +
                    h(p['name']) +
                    '</a></td><td>' +
                    h(p['category']) +
                    '</td><td>' +
                    h(p['lot_format']) +
                    '</td><td>' +
                    h(p['quantity']['text_published'] or '—') +
                    '</td><td>' +
                    h(p['availability']['status']) +
                    '</td><td>' +
                    str(p['gallery_original_count']) +
                    '</td><td>' +
                    h(p['manifest']['status']) +
                    '</td></tr>')
    index.write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orotex local catalogue</title><style>' +
                     css +
                     'table{font-size:14px}th{width:auto}.scroll{overflow-x:auto}</style><h1>Orotex clothing & footwear</h1><p>' +
                     str(len(catalog['products'])) +
                     ' supplier listings, grouped by product with locally saved images and manifests.</p><p>Prices are not publicly displayed. Sold-out listings remain marked. Truckloads are labelled separately from pallets.</p><input id="search" type="search" placeholder="Search product, format or category" aria-label="Search collected products" style="padding:12px;width:90%;max-width:500px"><div class="scroll"><table><thead><tr><th>Product</th><th>Category</th><th>Format</th><th>Quantity</th><th>Status</th><th>Images</th><th>Manifest</th></tr></thead><tbody>' +
                     ''.join(rows) +
                     '</tbody></table></div><script>document.querySelector("#search").addEventListener("input",function(){for(const r of document.querySelectorAll("tbody tr"))r.hidden=!r.textContent.toLowerCase().includes(this.value.toLowerCase())})</script></html>', encoding='utf8')
    report['manifest_embedded_images'] = sum(
        len(e.get('embedded_images', [])) for p in catalog['products'] for e in p['manifest']['files'])
    report['verified_image_files'] = image_count
    report['image_original_families'] = sum(p['gallery_original_count']for p in catalog['products'])
    report['verification_errors'] = errors
    (OUT/'collection-report.json').write_text(json.dumps(report,
                                                         ensure_ascii=False, indent=2)+'\n', encoding='utf8')
    print(json.dumps({'products': len(catalog['products']),
                      'verified_images': image_count,
                      'original_families': report['image_original_families'],
                      'verification_errors': len(errors)}))
    if errors:
        sys.exit(1)


if __name__ == '__main__':
    main()
