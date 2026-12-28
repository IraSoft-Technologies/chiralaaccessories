/**
 * Clearly labelled READ-ONLY preview data rendered on public storefront views
 * ONLY when PostgreSQL is unreachable (e.g. before initial DB setup).
 * All API mutations, auth, cart persistence, checkout, and admin operations
 * strictly require PostgreSQL and never write to preview data.
 */

export interface StorefrontProductDTO {
  id: string;
  productCode: string;
  sku: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string;
  specifications: Record<string, string> | null;
  brand: string | null;
  category: { id: string; name: string; slug: string };
  imageUrl: string;
  images: { id: string; url: string; altText: string | null }[];
  variants?: {
    id: string;
    sku: string;
    label: string;
    color: string | null;
    size: string | null;
    mrp: number | null;
    regularPrice: number | null;
    memberPrice: number | null;
  }[];
  mrp: number;
  regularPrice: number;
  memberPrice: number;
  flashPrice: number | null;
  flashSaleName: string | null;
  flashSaleEndAt: string | null;
  flashRemainingQty: number | null;
  availableStock: number;
  trackInventory: boolean;
  codEligible?: boolean;
  reorderLevel: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
}

export interface StorefrontCategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  productCount: number;
}

export interface StorefrontBannerDTO {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  placement: string;
}

export interface StorefrontMembershipPlanDTO {
  id: string;
  code: string;
  name: string;
  slug: string;
  description: string;
  fee: number;
  validityDays: number;
  isPopular: boolean;
  freeLocalDelivery: boolean;
  flashSaleEarlyAccess: boolean;
  benefits: string[];
}

export const PREVIEW_CATEGORIES: StorefrontCategoryDTO[] = [
  {
    id: "preview-cat-bags",
    name: "Handbags & Wallets",
    slug: "fashion-accessories",
    description: "Structured handbags, sling bags, leather wallets & belts",
    imageUrl: "/images/handbag-tan.jpg",
    productCount: 4,
  },
  {
    id: "preview-cat-ghee",
    name: "Ghee & Food Products",
    slug: "food-grocery",
    description: "Farm-sourced pure desi cow ghee & kitchen staples",
    imageUrl: "/images/ghee-jar.jpg",
    productCount: 1,
  },
  {
    id: "preview-cat-toys",
    name: "Kids & Toys",
    slug: "kids-toys",
    description: "Montessori wooden toys & cuddly soft plush gifts",
    imageUrl: "/images/toy-rainbow.jpg",
    productCount: 2,
  },
  {
    id: "preview-cat-jewellery",
    name: "Jewellery & Keychains",
    slug: "jewellery-keychains",
    description: "South Indian jhumkas, bracelets & brass keychains",
    imageUrl: "/images/earrings-jhumka.jpg",
    productCount: 2,
  },
  {
    id: "preview-cat-home",
    name: "Home & Lifestyle",
    slug: "home-lifestyle",
    description: "Minimalist organizers & curated daily utility goods",
    imageUrl: "/images/home-organizer.jpg",
    productCount: 1,
  },
];

const FLASH_END_ISO = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString();

export const PREVIEW_PRODUCTS: StorefrontProductDTO[] = [
  {
    id: "preview-prod-1",
    productCode: "CA-HB-001",
    sku: "CA-HB-001-TAN",
    name: "Structured Cognac Leather Handbag",
    slug: "structured-cognac-leather-handbag",
    shortDescription: "Premium tan faux-leather top-handle handbag with brushed gold clasp.",
    description:
      "Hand-picked signature structured handbag crafted for everyday elegance and festive outings. Features a spacious dual-compartment interior, satin lining, detachable crossbody strap, and anti-tarnish gold-tone turn-lock clasp. Sample seed item.",
    specifications: {
      Material: "Premium PU Pebbled Leather",
      Dimensions: "28 cm × 21 cm × 11 cm",
      Hardware: "Brushed Gold Alloy",
      Strap: "Top Handle + Detachable Shoulder Strap",
    },
    brand: "Chirala Select",
    category: { id: "preview-cat-bags", name: "Handbags & Wallets", slug: "fashion-accessories" },
    imageUrl: "/images/handbag-tan.jpg",
    images: [{ id: "img-1", url: "/images/handbag-tan.jpg", altText: "Structured Cognac Leather Handbag" }],
    mrp: 1599,
    regularPrice: 1099,
    memberPrice: 849,
    flashPrice: 799,
    flashSaleName: "Today's Flash Drops",
    flashSaleEndAt: FLASH_END_ISO,
    flashRemainingQty: 6,
    availableStock: 14,
    trackInventory: true,
    reorderLevel: 5,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: true,
  },
  {
    id: "preview-prod-2",
    productCode: "CA-GH-002",
    sku: "CA-GH-002-500ML",
    name: "Pure Bilona Desi Cow Ghee (500 ml)",
    slug: "pure-bilona-desi-cow-ghee-500ml",
    shortDescription: "Rich, aromatic golden granular cow ghee in a reusable glass jar.",
    description:
      "Traditional slow-clarified golden desi cow ghee with authentic aroma and rich granular texture. Sealed cleanly in a glass jar to preserve freshness. Confirm applicable FSSAI registration & batch label details prior to live retail dispatch. Sample seed item.",
    specifications: {
      Volume: "500 ml Glass Jar",
      Origin: "Andhra Pradesh Dairy Farms",
      ShelfLife: "9 Months (Sealed)",
    },
    brand: "Chirala Naturals",
    category: { id: "preview-cat-ghee", name: "Ghee & Food Products", slug: "food-grocery" },
    imageUrl: "/images/ghee-jar.jpg",
    images: [{ id: "img-2", url: "/images/ghee-jar.jpg", altText: "Pure Bilona Desi Cow Ghee 500ml" }],
    mrp: 950,
    regularPrice: 780,
    memberPrice: 699,
    flashPrice: null,
    flashSaleName: null,
    flashSaleEndAt: null,
    flashRemainingQty: null,
    availableStock: 22,
    trackInventory: true,
    reorderLevel: 6,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: false,
  },
  {
    id: "preview-prod-3",
    productCode: "CA-HB-003",
    sku: "CA-HB-003-NVY",
    name: "Quilted Navy Crossbody Sling Bag",
    slug: "quilted-navy-crossbody-sling-bag",
    shortDescription: "Diamond-quilted navy evening sling with antique gold chain strap.",
    description:
      "Effortlessly transition from casual shopping to weddings with our diamond-quilted navy blue sling bag. Fitted with a magnetic turn-lock closure, zippered pocket, and woven gold chain strap. Sample seed item.",
    specifications: {
      Color: "Deep Navy",
      Closure: "Gold Turn-Lock",
      Carry: "Shoulder / Crossbody",
    },
    brand: "Chirala Select",
    category: { id: "preview-cat-bags", name: "Handbags & Wallets", slug: "fashion-accessories" },
    imageUrl: "/images/handbag-navy-sling.jpg",
    images: [{ id: "img-3", url: "/images/handbag-navy-sling.jpg", altText: "Quilted Navy Crossbody Sling Bag" }],
    mrp: 1299,
    regularPrice: 899,
    memberPrice: 729,
    flashPrice: 649,
    flashSaleName: "Today's Flash Drops",
    flashSaleEndAt: FLASH_END_ISO,
    flashRemainingQty: 4,
    availableStock: 9,
    trackInventory: true,
    reorderLevel: 4,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: true,
  },
  {
    id: "preview-prod-4",
    productCode: "CA-BT-004",
    sku: "CA-BT-004-BRN",
    name: "Full-Grain Espresso Leather Belt",
    slug: "full-grain-espresso-leather-belt",
    shortDescription: "Classic men's formal dress belt with antique brass buckle.",
    description:
      "Durable single-piece dark espresso leather dress belt designed for formal trousers and festive ethnic wear. Finished with rounded edges and a brushed antique gold pin buckle. Sample seed item.",
    specifications: {
      Width: "35 mm",
      Material: "Full-Grain Leather",
      Sizes: "32–42 Adjustable",
    },
    brand: "Chirala Classics",
    category: { id: "preview-cat-bags", name: "Handbags & Wallets", slug: "fashion-accessories" },
    imageUrl: "/images/belt-brown.jpg",
    images: [{ id: "img-4", url: "/images/belt-brown.jpg", altText: "Full-Grain Espresso Leather Belt" }],
    mrp: 899,
    regularPrice: 599,
    memberPrice: 449,
    flashPrice: null,
    flashSaleName: null,
    flashSaleEndAt: null,
    flashRemainingQty: null,
    availableStock: 18,
    trackInventory: true,
    reorderLevel: 5,
    isFeatured: true,
    isBestSeller: false,
    isNewArrival: true,
  },
  {
    id: "preview-prod-5",
    productCode: "CA-JW-005",
    sku: "CA-JW-005-GLD",
    name: "Pearl Accent Gold Jhumka Earrings",
    slug: "pearl-accent-gold-jhumka-earrings",
    shortDescription: "Lightweight South Indian-inspired festive jhumkas with pearl drops.",
    description:
      "Statement traditional jhumka earrings featuring intricate antique gold detailing and delicate ivory pearl fringes. Designed to be feather-light for comfortable all-day festive wear. Sample seed item.",
    specifications: {
      Plating: "18K Matte Gold Tone",
      Weight: "14g per pair",
      Closure: "Push Back",
    },
    brand: "Chirala Heritage",
    category: { id: "preview-cat-jewellery", name: "Jewellery & Keychains", slug: "jewellery-keychains" },
    imageUrl: "/images/earrings-jhumka.jpg",
    images: [{ id: "img-5", url: "/images/earrings-jhumka.jpg", altText: "Pearl Accent Gold Jhumka Earrings" }],
    mrp: 699,
    regularPrice: 449,
    memberPrice: 349,
    flashPrice: 299,
    flashSaleName: "Today's Flash Drops",
    flashSaleEndAt: FLASH_END_ISO,
    flashRemainingQty: 11,
    availableStock: 26,
    trackInventory: true,
    reorderLevel: 8,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: true,
  },
  {
    id: "preview-prod-6",
    productCode: "CA-TY-006",
    sku: "CA-TY-006-WDN",
    name: "Montessori Wooden Rainbow Stacker",
    slug: "montessori-wooden-rainbow-stacker",
    shortDescription: "Child-safe pastel wooden arch stacker & geometric block set.",
    description:
      "Open-ended Montessori educational toy encouraging motor coordination, color recognition, and imaginative stacking. Hand-sanded smooth edges painted with non-toxic water-based colors. Sample seed item.",
    specifications: {
      AgeGroup: "2+ Years",
      Material: "Natural Beech Wood",
      Pieces: "12 Pieces",
    },
    brand: "Chirala Little",
    category: { id: "preview-cat-toys", name: "Kids & Toys", slug: "kids-toys" },
    imageUrl: "/images/toy-rainbow.jpg",
    images: [{ id: "img-6", url: "/images/toy-rainbow.jpg", altText: "Montessori Wooden Rainbow Stacker" }],
    mrp: 999,
    regularPrice: 699,
    memberPrice: 549,
    flashPrice: null,
    flashSaleName: null,
    flashSaleEndAt: null,
    flashRemainingQty: null,
    availableStock: 10,
    trackInventory: true,
    reorderLevel: 3,
    isFeatured: true,
    isBestSeller: false,
    isNewArrival: true,
  },
  {
    id: "preview-prod-7",
    productCode: "CA-KC-007",
    sku: "CA-KC-007-NVY",
    name: "Pebbled Leather & Brass Keychain",
    slug: "pebbled-leather-brass-keychain",
    shortDescription: "Minimalist navy leather loop keychain with solid spring clasp.",
    description:
      "Tactile pebbled leather fob paired with a brushed gold spring-gate carabiner ring — ideal for car fobs, home keys, or handbag charms. Comes in gift-ready pouch. Sample seed item.",
    specifications: {
      Material: "Pebbled Leather & Brass",
      Length: "10.5 cm",
    },
    brand: "Chirala Classics",
    category: { id: "preview-cat-jewellery", name: "Jewellery & Keychains", slug: "jewellery-keychains" },
    imageUrl: "/images/keychain-navy.jpg",
    images: [{ id: "img-7", url: "/images/keychain-navy.jpg", altText: "Pebbled Leather & Brass Keychain" }],
    mrp: 399,
    regularPrice: 249,
    memberPrice: 179,
    flashPrice: null,
    flashSaleName: null,
    flashSaleEndAt: null,
    flashRemainingQty: null,
    availableStock: 35,
    trackInventory: true,
    reorderLevel: 10,
    isFeatured: false,
    isBestSeller: true,
    isNewArrival: true,
  },
  {
    id: "preview-prod-8",
    productCode: "CA-TY-008",
    sku: "CA-TY-008-CRM",
    name: "Cream Plush Teddy Bear with Navy Bow",
    slug: "cream-plush-teddy-bear-navy-bow",
    shortDescription: "Ultra-soft huggable plush gift teddy with satin ribbon bow.",
    description:
      "Adorable 30 cm plush teddy bear made from hypoallergenic microfiber fur with embroidered safety eyes and a neat deep navy satin bow. Perfect birthday or surprise gift. Sample seed item.",
    specifications: {
      Height: "30 cm",
      Filling: "Recycled Polyfiber",
      Washable: "Gentle Hand Wash",
    },
    brand: "Chirala Little",
    category: { id: "preview-cat-toys", name: "Kids & Toys", slug: "kids-toys" },
    imageUrl: "/images/toy-teddy.jpg",
    images: [{ id: "img-8", url: "/images/toy-teddy.jpg", altText: "Cream Plush Teddy Bear" }],
    mrp: 799,
    regularPrice: 549,
    memberPrice: 429,
    flashPrice: null,
    flashSaleName: null,
    flashSaleEndAt: null,
    flashRemainingQty: null,
    availableStock: 3,
    trackInventory: true,
    reorderLevel: 5,
    isFeatured: false,
    isBestSeller: true,
    isNewArrival: false,
  },
  {
    id: "preview-prod-9",
    productCode: "CA-HM-009",
    sku: "CA-HM-009-IVR",
    name: "Ceramic & Bamboo Organizer Caddy",
    slug: "ceramic-bamboo-organizer-caddy",
    shortDescription: "Countertop vanity & kitchen organizer with brushed gold handles.",
    description:
      "Declutter your kitchen counter or dressing table in style. Matte ivory ceramic body rests on a solid warm bamboo tray accented with satin gold side handles. Sample seed item.",
    specifications: {
      Material: "Matte Ceramic & Bamboo",
      Dimensions: "22 cm × 12 cm × 13 cm",
    },
    brand: "Chirala Home",
    category: { id: "preview-cat-home", name: "Home & Lifestyle", slug: "home-lifestyle" },
    imageUrl: "/images/home-organizer.jpg",
    images: [{ id: "img-9", url: "/images/home-organizer.jpg", altText: "Ceramic & Bamboo Organizer Caddy" }],
    mrp: 1199,
    regularPrice: 799,
    memberPrice: 649,
    flashPrice: 599,
    flashSaleName: "Today's Flash Drops",
    flashSaleEndAt: FLASH_END_ISO,
    flashRemainingQty: 5,
    availableStock: 12,
    trackInventory: true,
    reorderLevel: 4,
    isFeatured: true,
    isBestSeller: false,
    isNewArrival: true,
  },
  {
    id: "preview-prod-10",
    productCode: "CA-WL-010",
    sku: "CA-WL-010-SET",
    name: "Navy Wallet & Gold Cuff Gift Set",
    slug: "navy-wallet-gold-cuff-gift-set",
    shortDescription: "Curated festive gift duo: bifold leather wallet & minimalist cuff.",
    description:
      "An elevated gifting combo featuring our RFID-shielded navy pebbled bifold wallet paired with a sleek polished gold-tone cuff bracelet. Ideal for anniversaries and celebrations. Sample seed item.",
    specifications: {
      Includes: "1 Bifold Wallet + 1 Cuff Bracelet",
      CardSlots: "6 Slots + Cash Sleeve",
    },
    brand: "Chirala Classics",
    category: { id: "preview-cat-bags", name: "Handbags & Wallets", slug: "fashion-accessories" },
    imageUrl: "/images/wallet-bracelet.jpg",
    images: [{ id: "img-10", url: "/images/wallet-bracelet.jpg", altText: "Navy Wallet & Gold Cuff Gift Set" }],
    mrp: 1499,
    regularPrice: 999,
    memberPrice: 799,
    flashPrice: null,
    flashSaleName: null,
    flashSaleEndAt: null,
    flashRemainingQty: null,
    availableStock: 15,
    trackInventory: true,
    reorderLevel: 4,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: true,
  },
];

export const PREVIEW_BANNERS: StorefrontBannerDTO[] = [
  {
    id: "preview-banner-hero",
    title: "Curated Everyday Luxury from Chirala to Your Doorstep",
    subtitle:
      "Shop handbags, belts, pure desi ghee, toys, jewellery & home essentials with transparent Regular & Member pricing plus daily Flash Drops.",
    imageUrl: "/images/hero-banner.jpg",
    ctaLabel: "Shop Catalogue",
    ctaUrl: "/products",
    placement: "HERO",
  },
  {
    id: "preview-banner-flash",
    title: "Today's Flash Drops",
    subtitle:
      "Hand-picked limited-quantity deals updated daily with real-time stock reservation.",
    imageUrl: "/images/flash-sale-banner.jpg",
    ctaLabel: "Explore Flash Sales",
    ctaUrl: "/flash-sales",
    placement: "FLASH_SALE",
  },
];

export const PREVIEW_MEMBERSHIP_PLANS: StorefrontMembershipPlanDTO[] = [
  {
    id: "preview-plan-monthly",
    code: "CA-SILVER-30",
    name: "Silver Monthly",
    slug: "silver-monthly",
    description: "Try exclusive member pricing across the entire catalogue for 30 days.",
    fee: 99,
    validityDays: 30,
    isPopular: false,
    freeLocalDelivery: false,
    flashSaleEarlyAccess: false,
    benefits: [
      "Instant Member Price on all eligible products",
      "Transparent savings displayed at checkout",
      "WhatsApp priority support",
    ],
  },
  {
    id: "preview-plan-quarterly",
    code: "CA-GOLD-90",
    name: "Gold Quarterly",
    slug: "gold-quarterly",
    description: "Our most popular plan for regular families & repeat Chirala shoppers.",
    fee: 249,
    validityDays: 90,
    isPopular: true,
    freeLocalDelivery: true,
    flashSaleEarlyAccess: true,
    benefits: [
      "Member-exclusive prices across all categories",
      "Free local delivery inside Chirala",
      "Early notification for Flash Sale drops",
      "Exclusive member-only coupon codes",
    ],
  },
  {
    id: "preview-plan-annual",
    code: "CA-PLAT-365",
    name: "Platinum Annual",
    slug: "platinum-annual",
    description: "Maximum year-round savings for loyal shoppers & gift buyers.",
    fee: 799,
    validityDays: 365,
    isPopular: false,
    freeLocalDelivery: true,
    flashSaleEarlyAccess: true,
    benefits: [
      "Lowest Member Prices for 365 days",
      "Free local Chirala delivery all year",
      "First access to festive & daily Flash Sales",
      "Priority WhatsApp order conversion",
      "Automatic expiry reminder before renewal",
    ],
  },
];
