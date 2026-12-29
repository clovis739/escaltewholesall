"""Refresh public product detail pages without changing stock, prices, or customer records."""
import concurrent.futures
import json
from pathlib import Path
import subprocess
from datetime import datetime, timezone
ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.tmp/product-detail-pages'
CACHE.mkdir(parents=True, exist_ok=True)


def fetch(product):
    """Cache one public page; failures remain explicit rather than becoming missing descriptions."""
    file = CACHE / (product['id'] + '.html')
    if file.exists() and file.stat().st_size > 1000:
        return {'id': product['id'], 'url': product['canonical_url'], 'status': 'cached', 'file': str(file.relative_to(ROOT))}
    result = subprocess.run(['curl.exe', '--fail', '--location', '--silent', '--show-error', '--max-time', '65', '--connect-timeout', '15', '--retry', '1', '--output', str(file)+'.partial', product['canonical_url']], capture_output=True)
    if result.returncode:
        return {'id': product['id'], 'url': product['canonical_url'], 'status': 'failed', 'error': 'Public page could not be retrieved'}
    Path(str(file)+'.partial').replace(file)
    return {'id': product['id'], 'url': product['canonical_url'], 'status': 'downloaded', 'file': str(file.relative_to(ROOT))}


def main():
    """Collect original supplier pages with limited concurrency and a readable coverage report."""
    products = json.loads((ROOT / 'data/truckloads/catalog.json').read_text(encoding='utf-8'))['products']
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for result in pool.map(fetch, products):
            results.append(result)
            if len(results) % 10 == 0:
                print(f'Checked {len(results)}/{len(products)} detail pages', flush=True)
    out = ROOT / 'data/product-details'
    out.mkdir(exist_ok=True)
    (out / 'collection-report.json').write_text(json.dumps({'retrieved_at': datetime.now(timezone.utc).isoformat(), 'pages': results}, indent=2)+'\n', encoding='utf-8')
    print(f"Finished {len(results)} pages; {sum(x['status']=='failed' for x in results)} failures.")


if __name__ == '__main__':
    main()
