/**
 * @file Built-in content for photos. Keeping this information separate from the page layout makes
 * the wording and configuration easier to locate and maintain.
 */

// Representative supplier photography, served from local verified image files.
// Legacy image keys remain stable for saved settings and content references.
import sourcePhotos from "./source-photos.json";
import { displayImage } from "@/lib/mediaUrls";

export type StockPhoto = {
  id: string;
  src: string;
  /**
   * Verified Cloudinary copy; original local path stays available for audits.
   */
  cdnSrc?: string;
  sourceUrl: string;
  alt: string;
  by: string;
  page: string;
  width: number;
  height: number;
};

const sourceById = new Map(sourcePhotos.map((photo) => [photo.id, photo]));
/**
 * Provides the supplier photo step used by editable pages and articles.
 */
function supplierPhoto(id: string): StockPhoto {
  const photo = sourceById.get(id);
  return photo ?? sourcePhotos[0];
}
const SOURCE_LIBRARY = Object.fromEntries(
  sourcePhotos.map((photo) => [`supplier_${photo.id}`, photo]),
) as Record<`supplier_${string}`, StockPhoto>;

export const PHOTOS = {
  ...SOURCE_LIBRARY,
  // Warehouse / brand
  heroWarehouse: supplierPhoto("target-raw-general-merchandise-image-01"),
  forklift: supplierPhoto("target-raw-general-merchandise-image-01"),
  boxesOnRacks: supplierPhoto("target-raw-general-merchandise-image-01"),
  warehouseBoxes: supplierPhoto("target-raw-general-merchandise-image-01"),
  warehouseBoxes2: supplierPhoto("target-raw-general-merchandise-image-01"),
  boxStack: supplierPhoto("target-raw-general-merchandise-image-01"),
  shelving: supplierPhoto("target-raw-general-merchandise-image-01"),
  shelvingBoxes: supplierPhoto("target-raw-general-merchandise-image-01"),
  aisleTeam: supplierPhoto("target-raw-general-merchandise-image-01"),
  woodenPallets: supplierPhoto("target-raw-general-merchandise-image-01"),
  palletPile: supplierPhoto("target-raw-general-merchandise-image-01"),
  boxLot: supplierPhoto("kohls-housewares-bedding-image-01"),
  boxesOnShelf: supplierPhoto("target-raw-general-merchandise-image-01"),
  openBox: supplierPhoto("target-raw-general-merchandise-image-01"),
  // Freight
  semiTruck: supplierPhoto("target-export-container-image-01"),
  freightTruck: supplierPhoto("target-export-container-image-01"),
  loadingVan: supplierPhoto("target-export-container-image-01"),
  truckCity: supplierPhoto("target-export-container-image-01"),
  // Buying / retail
  checklist: supplierPhoto("target-raw-general-merchandise-image-01"),
  clipboard: supplierPhoto("target-raw-general-merchandise-image-01"),
  storeDisplay: supplierPhoto("target-raw-general-merchandise-image-01"),
  storeShelf: supplierPhoto("target-raw-general-merchandise-image-01"),
  // Categories
  electronics: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  homeKitchen: supplierPhoto("kohls-housewares-bedding-image-01"),
  blender: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  apparel: supplierPhoto("amazon-clothing-image-01"),
  tools: supplierPhoto("harbor-freight-tools-image-01"),
  carpentryTools: supplierPhoto("harbor-freight-tools-image-01"),
  hammer: supplierPhoto("harbor-freight-tools-image-01"),
  toys: supplierPhoto("target-toys-image-01"),
  woodenTrain: supplierPhoto("target-toys-image-01"),
  beauty: supplierPhoto("drug-store-image-01"),
  cosmetics: supplierPhoto("drug-store-image-01"),
  lotion: supplierPhoto("drug-store-image-01"),
  furniture: supplierPhoto("wayfair-furniture-image-02"),
  armchair: supplierPhoto("wayfair-furniture-image-02"),
  // Added to keep every marketing slot unique
  sweaters: supplierPhoto("amazon-clothing-image-01"),
  deviceTable: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  metalTool: supplierPhoto("harbor-freight-tools-image-01"),
  baubles: supplierPhoto("target-raw-general-merchandise-image-01"),
  cardboardLot: supplierPhoto("target-raw-general-merchandise-image-01"),
  boxStackBrown: supplierPhoto("target-raw-general-merchandise-image-01"),
  boxesLeaning: supplierPhoto("target-raw-general-merchandise-image-01"),
  truckField: supplierPhoto("target-export-container-image-01"),
  emptyShelves: supplierPhoto("target-raw-general-merchandise-image-01"),
  shelfBoxes: supplierPhoto("target-raw-general-merchandise-image-01"),
  twoPhones: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  clawHammer: supplierPhoto("harbor-freight-tools-image-01"),
  yellowTruck: supplierPhoto("target-export-container-image-01"),
  warehouseBig: supplierPhoto("target-raw-general-merchandise-image-01"),
  warehouseWide: supplierPhoto("target-raw-general-merchandise-image-01"),
  vanBoxes: supplierPhoto("target-raw-general-merchandise-image-01"),
  recycleBox: supplierPhoto("target-raw-general-merchandise-image-01"),
  boxesOnPallets: supplierPhoto("target-raw-general-merchandise-image-01"),
  // v0.8 departments (category cards and lot stock photos)
  tvOn: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  tvOff: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  tvBlack: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  laptopDesk: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  laptopTable: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  laptopBed: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  phoneHand: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  phoneWhite: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  phoneScreen: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  controllerNeon: supplierPhoto("target-toys-image-01"),
  controllerWood: supplierPhoto("target-toys-image-01"),
  controllerHand: supplierPhoto("target-toys-image-01"),
  washer: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  washerCabinet: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  fridge: supplierPhoto("amazon-electronics-small-appliances-image-01"),
  sneakersPastel: supplierPhoto("amazon-shoes-image-01"),
  sneakersBox: supplierPhoto("amazon-shoes-image-01"),
  handbagRed: supplierPhoto("target-raw-general-merchandise-image-01"),
  handbagBrown: supplierPhoto("target-raw-general-merchandise-image-01"),
  handbagBlack: supplierPhoto("target-raw-general-merchandise-image-01"),
  watch: supplierPhoto("target-raw-general-merchandise-image-01"),
  necklaces: supplierPhoto("target-raw-general-merchandise-image-01"),
  rings: supplierPhoto("target-raw-general-merchandise-image-01"),
  perfumeBlack: supplierPhoto("drug-store-image-01"),
  perfumeClear: supplierPhoto("drug-store-image-01"),
  sprayBottle: supplierPhoto("paper-products-diapers-truckload-image-01"),
  sprayBottles: supplierPhoto("paper-products-diapers-truckload-image-01"),
  paperRolls: supplierPhoto("paper-products-diapers-truckload-image-01"),
  paperRoll: supplierPhoto("paper-products-diapers-truckload-image-01"),
  snackAisle: supplierPhoto("amazon-grocery-image-01"),
  pantryShelf: supplierPhoto("amazon-grocery-image-01"),
  coffeeSack: supplierPhoto("amazon-grocery-image-01"),
  sportsCards: supplierPhoto("target-toys-image-01"),
  toyCar: supplierPhoto("target-toys-image-01"),
  fishingReel: supplierPhoto("target-raw-general-merchandise-image-01"),
  fishingRod: supplierPhoto("target-raw-general-merchandise-image-01"),
  tent: supplierPhoto("target-raw-general-merchandise-image-01"),
  dumbbellRack: supplierPhoto("target-raw-general-merchandise-image-01"),
  dumbbells: supplierPhoto("target-raw-general-merchandise-image-01"),
  tirePile: supplierPhoto("target-raw-general-merchandise-image-01"),
  tires: supplierPhoto("target-raw-general-merchandise-image-01"),
  engine: supplierPhoto("target-raw-general-merchandise-image-01"),
  firewood: supplierPhoto("target-raw-general-merchandise-image-01"),
  jackOLantern: supplierPhoto("target-raw-general-merchandise-image-01"),
  mower: supplierPhoto("harbor-freight-tools-image-01"),
  pushMower: supplierPhoto("harbor-freight-tools-image-01"),
} satisfies Record<string, StockPhoto>;

export type PhotoKey = keyof typeof PHOTOS;

export const CATEGORY_PHOTOS: Record<string, PhotoKey> = {
  "phones-computers": "laptopDesk",
  "tvs-home-theater": "tvOn",
  "video-games": "controllerNeon",
  appliances: "washer",
  shoes: "sneakersPastel",
  "accessories-jewelry": "handbagBrown",
  "household-essentials": "sprayBottles",
  "grocery-beverages": "snackAisle",
  collectibles: "sportsCards",
  "sports-outdoors": "tent",
  seasonal: "baubles",
  automotive: "tirePile",
  "warehouse-industrial": "forklift",
  electronics: "electronics",
  "home-kitchen": "homeKitchen",
  apparel: "apparel",
  "tools-hardware": "tools",
  "toys-baby": "toys",
  "health-beauty": "beauty",
  furniture: "furniture",
  "general-merchandise": "warehouseBoxes",
};
/**
 * Secondary image for category page heroes.
 */
export const CATEGORY_HERO_PHOTOS: Record<string, PhotoKey> = {
  "phones-computers": "phoneHand",
  "tvs-home-theater": "tvOff",
  "video-games": "controllerWood",
  appliances: "fridge",
  shoes: "sneakersBox",
  "accessories-jewelry": "watch",
  "household-essentials": "paperRolls",
  "grocery-beverages": "pantryShelf",
  collectibles: "toyCar",
  "sports-outdoors": "fishingReel",
  seasonal: "jackOLantern",
  automotive: "engine",
  "warehouse-industrial": "woodenPallets",
  electronics: "openBox",
  "home-kitchen": "blender",
  apparel: "sweaters",
  "tools-hardware": "carpentryTools",
  "toys-baby": "woodenTrain",
  "health-beauty": "cosmetics",
  furniture: "armchair",
  "general-merchandise": "warehouseBoxes2",
};

export const BLOG_PHOTOS: Record<string, PhotoKey> = {
  "liquidation-myths-vs-facts": "warehouseBig",
  "how-to-read-a-manifest": "checklist",
  "buying-strategy": "clipboard",
  "ltl-freight-101": "truckField",
  "liquidation-and-sustainability": "recycleBox",
  "first-pallet-checklist": "cardboardLot",
  "returns-vs-shelf-pulls": "boxesOnShelf",
  "q4-market-report-2026": "shelfBoxes",
  "electronics-sell-through": "deviceTable",
  "bin-store-from-zero": "emptyShelves",
};

export const GUIDE_PHOTOS: Record<string, PhotoKey> = {
  "bin-stores": "storeShelf",
  "online-resellers": "loadingVan",
  "discount-stores": "storeDisplay",
  "flea-market-vendors": "hammer",
  refurbishers: "metalTool",
  exporters: "truckCity",
};

export const COLLECTION_PHOTOS: Record<string, PhotoKey> = {
  "bin-store-starter": "boxStackBrown",
  "under-1000": "boxesLeaning",
  "brand-new-overstock": "boxesOnRacks",
  truckloads: "yellowTruck",
  "flip-ready-electronics": "twoPhones",
  "repair-and-refurb": "clawHammer",
  "holiday-ready": "baubles",
  "staff-picks": "shelvingBoxes",
};

/**
 * Stock photos for lots that don't have real photos yet (always labelled "Stock photo" on screen).
 * Matched to the lot title by keywords; each topic has three photos and lots rotate through them,
 * so two lots with the same kind of goods still get different cover photos.
 */
export const LOT_TOPICS: { keywords: RegExp; photos: StockPhoto[] }[] = [
  // Department-specific topics first (v0.8), so e.g. "video game controllers" doesn't fall into the toy topic.
  {
    keywords: /\btvs?\b|television|home theater|soundbar|projector/i,
    photos: [PHOTOS.tvOn, PHOTOS.tvOff, PHOTOS.tvBlack],
  },
  {
    keywords: /laptop|notebook|chromebook|computer|pc monitor|\btablets?\b/i,
    photos: [PHOTOS.laptopDesk, PHOTOS.laptopTable, PHOTOS.laptopBed],
  },
  {
    keywords: /smartphone|cell ?phone|unlocked phone/i,
    photos: [PHOTOS.phoneHand, PHOTOS.phoneWhite, PHOTOS.phoneScreen],
  },
  {
    keywords: /video game|console|controller|gaming/i,
    photos: [PHOTOS.controllerNeon, PHOTOS.controllerWood, PHOTOS.controllerHand],
  },
  {
    keywords:
      /washer|dryer|refrigerator|fridge|freezer|dishwasher|large appliance|major appliance|\brange\b/i,
    photos: [PHOTOS.washer, PHOTOS.fridge, PHOTOS.washerCabinet],
  },
  {
    keywords: /handbag|purse|wallet|tote/i,
    photos: [PHOTOS.handbagBrown, PHOTOS.handbagRed, PHOTOS.handbagBlack],
  },
  {
    keywords: /watch|jewel|necklace|earring|\brings?\b|bracelet|sunglass/i,
    photos: [PHOTOS.watch, PHOTOS.necklaces, PHOTOS.rings],
  },
  { keywords: /fragrance|perfume|cologne/i, photos: [PHOTOS.perfumeBlack, PHOTOS.perfumeClear] },
  {
    keywords: /paper towel|toilet paper|tissue|paper goods|wipes|diaper|incontinence/i,
    photos: [PHOTOS.paperRolls, PHOTOS.paperRoll],
  },
  {
    keywords: /detergent|cleaning|laundry|household essential|sanitizer|trash bag/i,
    photos: [PHOTOS.sprayBottles, PHOTOS.sprayBottle],
  },
  {
    keywords: /snack|grocery|pantry|candy|beverage|soft drink|coffee & tea|ground coffee|pet food/i,
    photos: [PHOTOS.snackAisle, PHOTOS.pantryShelf, PHOTOS.coffeeSack],
  },
  {
    keywords: /trading card|collectible|die-cast|memorabilia|figure/i,
    photos: [PHOTOS.sportsCards, PHOTOS.toyCar],
  },
  {
    keywords: /fishing|camping|tent|hiking|hunting/i,
    photos: [PHOTOS.tent, PHOTOS.fishingReel, PHOTOS.fishingRod],
  },
  {
    keywords: /fitness|dumbbell|\bgym\b|exercise|kettlebell/i,
    photos: [PHOTOS.dumbbellRack, PHOTOS.dumbbells],
  },
  {
    keywords: /\btires?\b|wheels|\brims?\b|automotive|auto parts|car parts/i,
    photos: [PHOTOS.tirePile, PHOTOS.tires, PHOTOS.engine],
  },
  { keywords: /firewood|pellets?\b|charcoal/i, photos: [PHOTOS.firewood] },
  {
    keywords: /pallet jack|material handling|racking|shelving|empty pallets|forklift/i,
    photos: [PHOTOS.forklift, PHOTOS.woodenPallets, PHOTOS.palletPile],
  },
  {
    keywords: /lawn|mower|string trimmer|hedge trimmer|leaf blower|outdoor power/i,
    photos: [PHOTOS.mower, PHOTOS.pushMower],
  },
  { keywords: /halloween/i, photos: [PHOTOS.jackOLantern, PHOTOS.baubles] },
  {
    keywords: /earbud|headphone|audio|speaker/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /smart home|smart plug|smart bulb|doorbell|camera/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /phone|charger|cable|power bank|accessor/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /appliance|air fryer|blender|coffee|kettle|toaster/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /cookware|bakeware|\bpans?\b|\bpots?\b|utensil/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /decor|pillow|lamp|mirror/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /activewear|legging|athletic|sportswear|hoodie/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /footwear|shoe|sneaker|boot/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /power tool|drill|driver|cordless/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /hand tool|tool storage|socket|wrench|tool/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /toy|game|puzzle/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /nursery|baby|crib|infant/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /beauty|cosmetic|makeup|lipstick/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /personal care|toothbrush|trimmer|grooming/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /office|desk|chair|bookshelf/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /patio|outdoor|garden/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /seasonal|holiday|christmas|halloween/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
  {
    keywords: /returns|truckload|general|assorted|mixed|big-box/i,
    photos: [
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
      supplierPhoto("amazon-high-piece-image-01"),
    ],
  },
];

/**
 * Fallback when a title matches no topic: category photos (only used for lots you create without
 * photos).
 */
export const CATEGORY_POOLS: Record<string, PhotoKey[]> = {
  "phones-computers": ["laptopDesk", "phoneHand", "laptopTable", "phoneWhite"],
  "tvs-home-theater": ["tvOn", "tvOff", "tvBlack"],
  "video-games": ["controllerNeon", "controllerWood", "controllerHand"],
  appliances: ["washer", "fridge", "washerCabinet"],
  shoes: ["sneakersPastel", "sneakersBox"],
  "accessories-jewelry": ["handbagBrown", "watch", "necklaces", "handbagRed"],
  "household-essentials": ["sprayBottles", "paperRolls", "sprayBottle"],
  "grocery-beverages": ["snackAisle", "pantryShelf", "coffeeSack"],
  collectibles: ["sportsCards", "toyCar"],
  "sports-outdoors": ["tent", "fishingReel", "dumbbellRack"],
  seasonal: ["baubles", "jackOLantern"],
  automotive: ["tirePile", "engine", "tires"],
  "warehouse-industrial": ["forklift", "woodenPallets", "palletPile"],
  electronics: ["electronics", "openBox"],
  "home-kitchen": ["homeKitchen", "blender"],
  apparel: ["apparel"],
  "tools-hardware": ["tools", "carpentryTools", "hammer"],
  "toys-baby": ["toys", "woodenTrain"],
  "health-beauty": ["beauty", "cosmetics", "lotion"],
  furniture: ["furniture", "armchair"],
  "general-merchandise": ["warehouseBoxes", "warehouseBoxes2", "boxLot", "boxStack"],
};

export const LOT_SIZE_PHOTOS: Record<string, PhotoKey> = {
  CASE: "boxLot",
  PALLET: "woodenPallets",
  TRUCKLOAD: "semiTruck",
};

const FALLBACKS: PhotoKey[] = [
  "warehouseBoxes",
  "shelving",
  "boxStack",
  "forklift",
  "shelvingBoxes",
  "warehouseBoxes2",
];

/**
 * Stable pick for anything without an explicit mapping (guides, collections, new posts).
 */
export function photoFor(key: string, map?: Record<string, PhotoKey>): StockPhoto {
  return PHOTOS[photoKeyFor(key, map)];
}

/**
 * Same as photoFor, but returns the photo key (an image ref usable with <SiteImage>).
 */
export function photoKeyFor(key: string, map?: Record<string, PhotoKey>): PhotoKey {
  const k = map?.[key];
  if (k) return k;
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return FALLBACKS[h % FALLBACKS.length];
}

/**
 * Local representative image. Layout cropping is handled by the image component.
 */
export function photoSrc(photo: StockPhoto, _width = 800, _ratio?: number) {
  return displayImage(photo.cdnSrc ?? photo.src, _width);
}
