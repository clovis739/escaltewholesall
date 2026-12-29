"""Calculate complete-lot prices from saved counts, with explicit admin-review estimates."""
import json,math,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]


def load(file):return json.loads((ROOT/file).read_text(encoding='utf-8'))


def rate(name,category):
 name=name.lower()
 if category=='footwear':return (250 if re.search('boot barn|hiking|western',name) else 230 if re.search('athletic|sneaker',name) else 200 if 'converse' in name else 180 if 'women' in name else 190),'pair'
 if re.search('perfume|fragrance',name):return (25 if 'mini' in name else 100),'bottle'
 if re.search('hoodie|hoodies',name):return (120 if re.search('fear of god|essentials|ohio|nike',name) else 100),'item'
 return (21 if re.search('dress|gown|designer',name) else 20),'item'


def main():
 original=load('data/truckloads/catalog.json')['products'];orotex=load('data/orotex/storefront.json')
 owners=[json.loads(p.read_text(encoding='utf-8')) for p in (ROOT/'data/owner-products').glob('*.json')]
 existing=load('data/truckloads/storefront-pricing.json')['product_prices_minor']
 source=load('data/orotex/catalog.json')['products'];raw={p['id']:p for p in source}
 records={};counts={}
 def save(p,count,pallets,estimated,evidence,owner=False):
  category='footwear' if 'footwear' in p['category_ids'] else 'clothing'
  targeted=owner or p.get('supplier_id')=='orotex' or any(c in p['category_ids'] for c in ['clothing','footwear'])
  cents,unit=rate(p['name'],category) if targeted else (100,'item')
  count=int(count or (1000*(pallets or (24 if p['lot_type']=='truckload' else 1))))
  if not pallets:
   pallets=1 if count<=2000 else math.ceil(count/1500)
   estimated=True;evidence+='; pallet count estimated from the owner-described lot sizes'
  per=count//pallets;upper=math.ceil(count/pallets)
  counts[p['id']]={'pieces_per_lot':count,'pallet_count':pallets,'estimated':estimated,'quantity_evidence':evidence}
  if not targeted and existing.get(p['id'],0)>0:return # Keep existing positive commercial prices.
  records[p['id']]={'unit_cents':cents,'unit':unit,'pieces_per_lot':count,'pallet_count':pallets,'items_per_pallet':per,'items_per_pallet_max':upper,'pallet_price_cents':count*cents,'lot_price_cents':count*cents,'minimum_pallets':1,'quantity_evidence':evidence,'status':'estimated_admin_review' if estimated else 'published_quantity','estimated':estimated,'order_basis':'lot','rate_estimated':not targeted}
 for p in original:
  q=p['quantities'];items=q['items'] or (q['minimum_order'] if q['minimum_order'] and q['minimum_order']['unit']=='item' else None);pal=q['pallets']
  count=items['min'] if items else None;pallets=pal['min'] if pal and pal['min']>0 else None
  save(p,count,pallets,not items or bool(items.get('approximate')) or items['max']!=items['min'] or bool(pal and pal.get('approximate')),'Saved published lot quantity' if items else 'Planning estimate: 1,000 pieces per pallet; admin review required')
 for p in orotex:
  r=raw[p['id']];q=p['quantities']['items'];count=q['min'] if q else None
  per_pallet=bool((r['quantity'].get('units') or r['quantity'].get('minimum_units')) and re.search('per pallet',r['quantity'].get('text_published') or '',re.I))
  pallets=1 if per_pallet else None
  save(p,count,pallets,not count or bool(q and(q['approximate'] or q['max']!=q['min'])),'Published pieces per pallet' if per_pallet else 'Published whole-lot count' if count else 'Planning estimate: 1,000 pieces per pallet; admin review required')
 for o in owners:
  p={'id':o['id'],'name':o['title'],'category_ids':[o['category_slug']],'lot_type':'pallet_lot','supplier_id':'owner'}
  save(p,o['units'],o.get('pallet_count') or None,not bool(o.get('pallet_count')),'Owner-provided pieces per offered lot; pallet allocation subject to admin review',True)
 out=ROOT/'data/pallet-pricing';out.mkdir(exist_ok=True)
 overrides_path=out/'quantity-overrides.json'
 if overrides_path.exists():
  for id,override in json.loads(overrides_path.read_text(encoding='utf-8')).items():
   if id not in counts:continue
   total=override['pieces_per_lot'];pallets=override['pallet_count']
   counts[id].update({'pieces_per_lot':total,'pallet_count':pallets,'quantity_evidence':'Owner-set offered lot quantity: '+override['rule']})
   if id in records:
    records[id].update({'pieces_per_lot':total,'pallet_count':pallets,'items_per_pallet':total//pallets,'items_per_pallet_max':math.ceil(total/pallets),'lot_price_cents':total*records[id]['unit_cents'],'pallet_price_cents':total*records[id]['unit_cents'],'quantity_evidence':'Owner-set offered lot quantity: '+override['rule']})
 (out/'products.json').write_text(json.dumps(records,indent=2)+'\n',encoding='utf-8')
 (out/'lot-counts.json').write_text(json.dumps(counts,indent=2)+'\n',encoding='utf-8')
 print(f"Calculated {len(records)} lot prices; {sum(r['estimated'] for r in records.values())} marked for quantity/pallet review. Other saved positive prices retained.")


if __name__=='__main__':main()
