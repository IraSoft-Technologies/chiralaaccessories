/**
 * Chirala Accessories - Development Database Seed Script
 * Developed by IraSoft Technologies
 *
 * IMPORTANT:
 * - Idempotent: safe to run multiple times.
 * - Seeds ONLY sample catalogue products, categories, roles, permissions,
 *   super admin, membership plans, flash sale, shipping zones, coupons,
 *   banners, notification templates, and site settings.
 * - Per project requirement 5.D, does NOT import existing WhatsApp group customers.
 */

import { PrismaClient, Prisma } from "@prisma/client";
import { hashPassword } from "../src/lib/crypto";
import {
  ADMIN_ROLE_CODES,
  ALL_PERMISSIONS,
  ROLE_DEFINITIONS,
  ROLE_PERMISSION_MATRIX,
  SITE_SETTING_KEYS,
} from "../src/lib/constants";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Chirala Accessories PostgreSQL database...");

  // 1. Permissions
  const permissionRecords = new Map<string, string>();
  for (const code of ALL_PERMISSIONS) {
    const [moduleName] = code.split(".");
    const perm = await prisma.permission.upsert({
      where: { code },
      update: {},
      create: {
        code,
        module: moduleName || "general",
        description: `Allows ${code.replace(".", " ")}`,
      },
    });
    permissionRecords.set(code, perm.id);
  }

  // 2. Roles & role-permission mappings (7 RBAC roles + 3 legacy compatibility roles)
  const roleDefs = [
    ...ROLE_DEFINITIONS,
    { code: ADMIN_ROLE_CODES.PRODUCT_MANAGER, name: "Product Manager", description: "Legacy: products, categories, flash sales & promotions" },
    { code: ADMIN_ROLE_CODES.ACCOUNTS_MANAGER, name: "Accounts Manager", description: "Legacy: payments, verification, refunds & reports" },
    { code: ADMIN_ROLE_CODES.SUPPORT_STAFF, name: "Support Staff", description: "Legacy: customer enquiries & notifications" },
  ];

  const roleRecords = new Map<string, string>();
  for (const def of roleDefs) {
    const role = await prisma.role.upsert({
      where: { code: def.code },
      update: { name: def.name, description: def.description },
      create: {
        code: def.code,
        name: def.name,
        description: def.description,
        isSystem: true,
      },
    });
    roleRecords.set(def.code, role.id);

    const permCodes = ROLE_PERMISSION_MATRIX[def.code] ?? [];
    for (const pCode of permCodes) {
      const pId = permissionRecords.get(pCode);
      if (!pId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: pId } },
        update: {},
        create: { roleId: role.id, permissionId: pId },
      });
    }
  }

  // 3. Initial Super Admin
  const adminEmail =
    process.env.SEED_SUPER_ADMIN_EMAIL || "admin@srichiralaaccessories.in";
  const adminPassword =
    process.env.SEED_SUPER_ADMIN_PASSWORD || "ChangeMe@Strong2026!";
  const adminName = process.env.SEED_SUPER_ADMIN_NAME || "Chirala Super Admin";
  const superRoleId = roleRecords.get(ADMIN_ROLE_CODES.SUPER_ADMIN)!;
  const passwordHash = await hashPassword(adminPassword);

  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      fullName: adminName,
      passwordHash,
      roleId: superRoleId,
      status: "ACTIVE",
    },
  });

  // 4. Default Inventory Location
  const location = await prisma.inventoryLocation.upsert({
    where: { code: "CHIRALA-MAIN" },
    update: {},
    create: {
      code: "CHIRALA-MAIN",
      name: "Chirala Main Store & Warehouse",
      address: "Main Road, Chirala",
      city: "Chirala",
      state: "Andhra Pradesh",
      pincode: "523155",
      isDefault: true,
      isActive: true,
    },
  });

  // 5. Categories
  const categoryDefs = [
    { name: "Handbags & Wallets", slug: "fashion-accessories", imageUrl: "/images/handbag-tan.jpg", desc: "Structured handbags, sling bags, leather wallets & belts", order: 1 },
    { name: "Ghee & Food Products", slug: "food-grocery", imageUrl: "/images/ghee-jar.jpg", desc: "Pure desi cow ghee & curated food staples", order: 2 },
    { name: "Kids & Toys", slug: "kids-toys", imageUrl: "/images/toy-rainbow.jpg", desc: "Educational wooden toys & soft plush gifts", order: 3 },
    { name: "Jewellery & Keychains", slug: "jewellery-keychains", imageUrl: "/images/earrings-jhumka.jpg", desc: "Jhumka earrings, bracelets & brass keychains", order: 4 },
    { name: "Home & Lifestyle", slug: "home-lifestyle", imageUrl: "/images/home-organizer.jpg", desc: "Minimalist countertop organizers & daily utilities", order: 5 },
  ];

  const catMap = new Map<string, string>();
  for (const c of categoryDefs) {
    const rec = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, imageUrl: c.imageUrl, displayOrder: c.order },
      create: {
        name: c.name,
        slug: c.slug,
        description: c.desc,
        imageUrl: c.imageUrl,
        displayOrder: c.order,
        isActive: true,
        isFeatured: true,
      },
    });
    catMap.set(c.slug, rec.id);
  }

  // 6. Realistic Sample Products (clearly identified as sample seed data)
  const productDefs = [
    {
      code: "CA-HB-001", sku: "CA-HB-001-TAN", cat: "fashion-accessories",
      name: "Structured Cognac Leather Handbag", slug: "structured-cognac-leather-handbag",
      short: "Premium tan pebbled handbag with brushed gold clasp.",
      desc: "Signature structured handbag crafted for everyday elegance and festive outings. Features dual compartments, satin lining, detachable strap, and gold-tone turn-lock hardware. [Sample Seed Data]",
      mrp: 1599, regular: 1099, member: 849, cost: 520, stock: 14, reorder: 5, weight: 650,
      img: "/images/handbag-tan.jpg", featured: true, best: true, arrival: true,
      specs: { Material: "Pebbled PU Leather", Dimensions: "28 × 21 × 11 cm", Hardware: "Brushed Gold" },
    },
    {
      code: "CA-GH-002", sku: "CA-GH-002-500ML", cat: "food-grocery",
      name: "Pure Bilona Desi Cow Ghee (500 ml)", slug: "pure-bilona-desi-cow-ghee-500ml",
      short: "Rich golden granular desi cow ghee in reusable glass jar.",
      desc: "Traditional slow-clarified golden desi cow ghee with authentic aroma and rich granular texture. Ensure FSSAI licensing & product labels are verified before commercial sale. [Sample Seed Data]",
      mrp: 950, regular: 780, member: 699, cost: 480, stock: 22, reorder: 6, weight: 820,
      img: "/images/ghee-jar.jpg", featured: true, best: true, arrival: false,
      specs: { Volume: "500 ml Glass Jar", ShelfLife: "9 Months" },
    },
    {
      code: "CA-HB-003", sku: "CA-HB-003-NVY", cat: "fashion-accessories",
      name: "Quilted Navy Crossbody Sling Bag", slug: "quilted-navy-crossbody-sling-bag",
      short: "Diamond-quilted navy evening sling with gold chain strap.",
      desc: "Stylish diamond-quilted navy blue crossbody sling bag with woven gold chain strap and magnetic turn-lock closure. [Sample Seed Data]",
      mrp: 1299, regular: 899, member: 729, cost: 410, stock: 9, reorder: 4, weight: 450,
      img: "/images/handbag-navy-sling.jpg", featured: true, best: true, arrival: true,
      specs: { Color: "Deep Navy", Strap: "Gold Chain" },
    },
    {
      code: "CA-BT-004", sku: "CA-BT-004-BRN", cat: "fashion-accessories",
      name: "Full-Grain Espresso Leather Belt", slug: "full-grain-espresso-leather-belt",
      short: "Classic men's formal dress belt with antique brass buckle.",
      desc: "Durable dark espresso leather dress belt with rounded edges and polished antique gold buckle for formal and festive outfits. [Sample Seed Data]",
      mrp: 899, regular: 599, member: 449, cost: 260, stock: 18, reorder: 5, weight: 280,
      img: "/images/belt-brown.jpg", featured: true, best: false, arrival: true,
      specs: { Width: "35 mm", Sizes: "32–42 Adjustable" },
    },
    {
      code: "CA-JW-005", sku: "CA-JW-005-GLD", cat: "jewellery-keychains",
      name: "Pearl Accent Gold Jhumka Earrings", slug: "pearl-accent-gold-jhumka-earrings",
      short: "Lightweight South Indian festive jhumkas with pearl drops.",
      desc: "Intricate antique gold-toned jhumka drop earrings accented with delicate ivory pearls. Lightweight for comfortable all-day wear. [Sample Seed Data]",
      mrp: 699, regular: 449, member: 349, cost: 160, stock: 26, reorder: 8, weight: 80,
      img: "/images/earrings-jhumka.jpg", featured: true, best: true, arrival: true,
      specs: { Plating: "18K Matte Gold Tone", Weight: "14g per pair" },
    },
    {
      code: "CA-TY-006", sku: "CA-TY-006-WDN", cat: "kids-toys",
      name: "Montessori Wooden Rainbow Stacker", slug: "montessori-wooden-rainbow-stacker",
      short: "Child-safe pastel wooden arch stacker & geometric blocks.",
      desc: "Open-ended educational Montessori rainbow stacker with smooth rounded edges and non-toxic water-based paint. [Sample Seed Data]",
      mrp: 999, regular: 699, member: 549, cost: 310, stock: 10, reorder: 3, weight: 700,
      img: "/images/toy-rainbow.jpg", featured: true, best: false, arrival: true,
      specs: { AgeGroup: "2+ Years", Material: "Natural Beech Wood" },
    },
    {
      code: "CA-KC-007", sku: "CA-KC-007-NVY", cat: "jewellery-keychains",
      name: "Pebbled Leather & Brass Keychain", slug: "pebbled-leather-brass-keychain",
      short: "Minimalist navy leather loop keychain with solid clasp.",
      desc: "Luxury pebbled navy leather fob paired with a brushed brass spring-gate clasp. [Sample Seed Data]",
      mrp: 399, regular: 249, member: 179, cost: 90, stock: 35, reorder: 10, weight: 60,
      img: "/images/keychain-navy.jpg", featured: false, best: true, arrival: true,
      specs: { Length: "10.5 cm", Material: "Leather & Brass" },
    },
    {
      code: "CA-TY-008", sku: "CA-TY-008-CRM", cat: "kids-toys",
      name: "Cream Plush Teddy Bear with Navy Bow", slug: "cream-plush-teddy-bear-navy-bow",
      short: "Ultra-soft huggable plush teddy with satin navy ribbon.",
      desc: "Soft 30 cm cream plush teddy bear made from hypoallergenic microfiber fur with navy satin bow. [Sample Seed Data]",
      mrp: 799, regular: 549, member: 429, cost: 220, stock: 3, reorder: 5, weight: 320,
      img: "/images/toy-teddy.jpg", featured: false, best: true, arrival: false,
      specs: { Height: "30 cm", Filling: "Polyfiber" },
    },
    {
      code: "CA-HM-009", sku: "CA-HM-009-IVR", cat: "home-lifestyle",
      name: "Ceramic & Bamboo Organizer Caddy", slug: "ceramic-bamboo-organizer-caddy",
      short: "Countertop vanity & kitchen organizer with gold handles.",
      desc: "Minimalist ivory ceramic caddy resting on a warm bamboo base with brushed gold handles. [Sample Seed Data]",
      mrp: 1199, regular: 799, member: 649, cost: 340, stock: 12, reorder: 4, weight: 950,
      img: "/images/home-organizer.jpg", featured: true, best: false, arrival: true,
      specs: { Material: "Matte Ceramic & Bamboo", Dimensions: "22 × 12 × 13 cm" },
    },
    {
      code: "CA-WL-010", sku: "CA-WL-010-SET", cat: "fashion-accessories",
      name: "Navy Wallet & Gold Cuff Gift Set", slug: "navy-wallet-gold-cuff-gift-set",
      short: "Curated gift duo: bifold leather wallet & gold cuff.",
      desc: "An elevated gifting combo featuring a navy pebbled bifold wallet paired with a minimalist gold-tone cuff bracelet. [Sample Seed Data]",
      mrp: 1499, regular: 999, member: 799, cost: 430, stock: 15, reorder: 4, weight: 290,
      img: "/images/wallet-bracelet.jpg", featured: true, best: true, arrival: true,
      specs: { Includes: "Wallet + Cuff Bracelet", CardSlots: "6 Slots" },
    },
  ];

  const prodMap = new Map<string, string>();
  for (const p of productDefs) {
    const product = await prisma.product.upsert({
      where: { productCode: p.code },
      update: {},
      create: {
        productCode: p.code,
        sku: p.sku,
        categoryId: catMap.get(p.cat)!,
        name: p.name,
        slug: p.slug,
        shortDescription: p.short,
        description: p.desc,
        specifications: p.specs as Prisma.InputJsonValue,
        brand: "Chirala Select",
        mrp: p.mrp,
        regularPrice: p.regular,
        memberPrice: p.member,
        costPrice: p.cost,
        weightGrams: p.weight,
        trackInventory: true,
        status: "PUBLISHED",
        isFeatured: p.featured,
        isBestSeller: p.best,
        isNewArrival: p.arrival,
        images: {
          create: {
            url: p.img,
            altText: p.name,
            isPrimary: true,
            displayOrder: 0,
          },
        },
      },
    });
    prodMap.set(p.code, product.id);

    const existingInv = await prisma.inventory.findUnique({
      where: {
        productId_variantKey_locationId: {
          productId: product.id,
          variantKey: "",
          locationId: location.id,
        },
      },
    });
    if (!existingInv) {
      await prisma.inventory.create({
        data: {
          productId: product.id,
          variantKey: "",
          locationId: location.id,
          quantityOnHand: p.stock,
          quantityReserved: 0,
          reorderLevel: p.reorder,
        },
      });
      await prisma.stockMovement.create({
        data: {
          productId: product.id,
          locationId: location.id,
          movementType: "OPENING",
          quantityDelta: p.stock,
          balanceAfter: p.stock,
          referenceType: "SEED",
          reason: "Initial sample opening stock",
        },
      });
    }
  }

  // 7. Membership Plans (sample configurable plans)
  const planDefs = [
    {
      code: "CA-SILVER-30", name: "Silver Monthly", slug: "silver-monthly",
      desc: "Try exclusive member pricing across the entire catalogue for 30 days. [Sample Plan]",
      fee: 99, days: 30, popular: false, freeLocal: false, early: false, order: 1,
      benefits: ["Instant Member Price on all eligible products", "Transparent savings shown at checkout", "Priority WhatsApp support"],
    },
    {
      code: "CA-GOLD-90", name: "Gold Quarterly", slug: "gold-quarterly",
      desc: "Most popular plan for regular families & repeat Chirala shoppers. [Sample Plan]",
      fee: 249, days: 90, popular: true, freeLocal: true, early: true, order: 2,
      benefits: ["Member-exclusive prices across all categories", "Free local delivery inside Chirala", "Early Flash Sale announcements", "Member-only coupon access"],
    },
    {
      code: "CA-PLAT-365", name: "Platinum Annual", slug: "platinum-annual",
      desc: "Year-round maximum savings for loyal shoppers & gift buyers. [Sample Plan]",
      fee: 799, days: 365, popular: false, freeLocal: true, early: true, order: 3,
      benefits: ["Lowest Member Prices for 365 days", "Free local Chirala delivery all year", "First access to daily Flash Drops", "Automatic expiry reminders"],
    },
  ];
  for (const pl of planDefs) {
    const existing = await prisma.membershipPlan.findUnique({ where: { code: pl.code } });
    if (!existing) {
      await prisma.membershipPlan.create({
        data: {
          code: pl.code,
          name: pl.name,
          slug: pl.slug,
          description: pl.desc,
          fee: pl.fee,
          validityDays: pl.days,
          discountMode: "PRODUCT_MEMBER_PRICE",
          flashSaleEarlyAccess: pl.early,
          freeLocalDelivery: pl.freeLocal,
          isPopular: pl.popular,
          displayOrder: pl.order,
          benefits: {
            create: pl.benefits.map((label, idx) => ({ label, displayOrder: idx })),
          },
        },
      });
    }
  }

  // 8. Active Flash Sale Campaign linked to EXISTING products (zero duplication)
  const startAt = new Date(Date.now() - 60 * 60 * 1000);
  const endAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const flash = await prisma.flashSale.upsert({
    where: { slug: "todays-flash-drops" },
    update: {},
    create: {
      name: "Today's Flash Drops",
      slug: "todays-flash-drops",
      description: "Daily hand-picked deals with limited stock reservation.",
      bannerUrl: "/images/flash-sale-banner.jpg",
      startAt,
      endAt,
      status: "ACTIVE",
      membersOnly: false,
      stackWithMember: false,
    },
  });
  const flashItems = [
    { code: "CA-HB-001", price: 799, maxQty: 6 },
    { code: "CA-HB-003", price: 649, maxQty: 4 },
    { code: "CA-JW-005", price: 299, maxQty: 11 },
    { code: "CA-HM-009", price: 599, maxQty: 5 },
  ];
  for (const [idx, fi] of flashItems.entries()) {
    const productId = prodMap.get(fi.code);
    if (!productId) continue;
    await prisma.flashSaleItem.upsert({
      where: {
        flashSaleId_productId_variantKey: {
          flashSaleId: flash.id,
          productId,
          variantKey: "",
        },
      },
      update: {},
      create: {
        flashSaleId: flash.id,
        productId,
        variantKey: "",
        flashPrice: fi.price,
        maxQuantity: fi.maxQty,
        perCustomerLimit: 2,
        displayOrder: idx,
      },
    });
  }

  // 9. Shipping Zones
  const zoneDefs = [
    {
      code: "CHIRALA-LOCAL", name: "Chirala Town Local Delivery", isLocal: true,
      pincodes: ["523155", "523157", "523165", "523166", "523187"],
      baseCharge: 30, freeAbove: 499, cod: true, codCharge: 0, minDays: 1, maxDays: 1,
    },
    {
      code: "AP-TS-COURIER", name: "Andhra Pradesh & Telangana Courier", isLocal: false,
      pincodes: [], baseCharge: 60, freeAbove: 1499, cod: true, codCharge: 40, minDays: 2, maxDays: 4,
    },
  ];
  for (const z of zoneDefs) {
    await prisma.shippingZone.upsert({
      where: { code: z.code },
      update: {},
      create: {
        code: z.code,
        name: z.name,
        isLocal: z.isLocal,
        pincodes: z.pincodes,
        baseCharge: z.baseCharge,
        freeAboveAmount: z.freeAbove,
        codAvailable: z.cod,
        codCharge: z.codCharge,
        estimatedDaysMin: z.minDays,
        estimatedDaysMax: z.maxDays,
        isActive: true,
      },
    });
  }

  // 9b. Starter Courier Companies (editable/deletable from Admin -> Delivery)
  const courierDefs = [
    {
      code: "DTDC",
      name: "DTDC Courier",
      websiteUrl: "https://www.dtdc.in",
      trackingUrlTemplate: "https://www.dtdc.in/tracking/tracking_results.asp?strCnno={trackingId}",
      baseRate: 60,
      freeAboveAmount: 1499,
      estimatedDaysMin: 2,
      estimatedDaysMax: 5,
      codAvailable: true,
      notes: "Default nationwide parcel courier",
    },
    {
      code: "PROFESSIONAL",
      name: "Professional Courier",
      websiteUrl: "https://www.tpcindia.com",
      trackingUrlTemplate: "https://www.tpcindia.com/",
      baseRate: 55,
      freeAboveAmount: 1499,
      estimatedDaysMin: 2,
      estimatedDaysMax: 4,
      codAvailable: true,
      notes: "Strong AP & Telangana coverage",
    },
    {
      code: "APSRTC-CARGO",
      name: "APSRTC Logistics / Cargo",
      websiteUrl: "https://www.apsrtclogistics.in",
      trackingUrlTemplate: "https://www.apsrtclogistics.in/",
      baseRate: 50,
      freeAboveAmount: 1999,
      estimatedDaysMin: 1,
      estimatedDaysMax: 2,
      codAvailable: false,
      notes: "Fast bus-parcel office dispatch within Andhra Pradesh",
    },
  ];
  for (const c of courierDefs) {
    await prisma.courierCompany.upsert({
      where: { code: c.code },
      update: {},
      create: { ...c, isActive: true },
    });
  }

  // 10. Sample Coupons
  await prisma.coupon.upsert({
    where: { code: "WELCOME50" },
    update: {},
    create: {
      code: "WELCOME50",
      title: "Welcome ₹50 Off",
      description: "Flat ₹50 off on orders above ₹499",
      discountType: "FIXED_AMOUNT",
      discountValue: 50,
      minOrderAmount: 499,
      usageLimitPerUser: 1,
      startAt: new Date(Date.now() - 86_400_000),
      endAt: new Date(Date.now() + 90 * 86_400_000),
      isActive: true,
    },
  });
  await prisma.coupon.upsert({
    where: { code: "MEMBER10" },
    update: {},
    create: {
      code: "MEMBER10",
      title: "Member Extra 10% Off",
      description: "Members-only extra 10% off up to ₹200 on orders above ₹999",
      discountType: "PERCENTAGE",
      discountValue: 10,
      minOrderAmount: 999,
      maxDiscountAmount: 200,
      membersOnly: true,
      usageLimitPerUser: 3,
      startAt: new Date(Date.now() - 86_400_000),
      endAt: new Date(Date.now() + 90 * 86_400_000),
      isActive: true,
    },
  });

  // 11. Banners & Announcement
  const bannerCount = await prisma.homepageBanner.count();
  if (bannerCount === 0) {
    await prisma.homepageBanner.createMany({
      data: [
        {
          title: "Curated Everyday Luxury from Chirala to Your Doorstep",
          subtitle:
            "Shop handbags, belts, pure desi ghee, toys, jewellery & home essentials with Regular & Member pricing plus daily Flash Drops.",
          imageUrl: "/images/hero-banner.jpg",
          ctaLabel: "Shop Catalogue",
          ctaUrl: "/products",
          placement: "HERO",
          displayOrder: 0,
        },
        {
          title: "Today's Flash Drops",
          subtitle: "Hand-picked limited-quantity deals updated daily with live stock reservation.",
          imageUrl: "/images/flash-sale-banner.jpg",
          ctaLabel: "Explore Flash Sales",
          ctaUrl: "/flash-sales",
          placement: "FLASH_SALE",
          displayOrder: 1,
        },
      ],
    });
  }

  const promoCount = await prisma.promotion.count();
  if (promoCount === 0) {
    await prisma.promotion.create({
      data: {
        title: "Launch Free Local Delivery",
        message: "Free Local Delivery in Chirala on orders above ₹499 • Nationwide Shipping Across India • Use code WELCOME50",
        isAnnouncement: true,
        isActive: true,
        displayOrder: 0,
      },
    });
  }

  // 12. Site Settings
  const settings: { key: string; value: Prisma.InputJsonValue; description: string }[] = [
    {
      key: SITE_SETTING_KEYS.BUSINESS_INFO,
      value: {
        name: "Chirala Accessories",
        owner: "Mithil",
        developer: "IraSoft Technologies",
        phone: "+91 63003 08778",
        whatsappNumber: process.env.NEXT_PUBLIC_BUSINESS_WHATSAPP_NUMBER || "916300308778",
        email: "valivetimithil@gmail.com",
        address: "Main Road, Chirala, Andhra Pradesh 523155",
      },
      description: "Core store identity and contact details",
    },
    {
      key: SITE_SETTING_KEYS.PRICING_RULES,
      value: { defaultStackFlashWithMember: false, currency: "INR" },
      description: "Global pricing precedence configuration",
    },
    {
      key: SITE_SETTING_KEYS.PAYMENT_SETTINGS,
      value: {
        codEnabled: true,
        manualUpiEnabled: true,
        razorpayEnabled: true,
        directUpiId: process.env.DIRECT_UPI_ID || "chiralaaccessories@upi",
      },
      description: "Enabled checkout payment methods",
    },
  ];
  for (const s of settings) {
    await prisma.siteSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 13. Notification Templates
  const templates = [
    { eventCode: "ORDER_PLACED", channel: "WHATSAPP" as const, body: "Thank you {{name}}! Order {{orderNumber}} for ₹{{total}} received.", externalName: "order_confirmation" },
    { eventCode: "PAYMENT_CONFIRMED", channel: "WHATSAPP" as const, body: "Payment received for {{orderNumber}} (₹{{total}}). Confirmed!", externalName: "payment_confirmation" },
    { eventCode: "MEMBERSHIP_ACTIVATED", channel: "WHATSAPP" as const, body: "Welcome to {{planName}}! Membership {{membershipNumber}} is now ACTIVE.", externalName: "membership_activated" },
    { eventCode: "MEMBERSHIP_EXPIRING_SOON", channel: "WHATSAPP" as const, body: "Your {{planName}} membership expires soon. Renew to keep member savings.", externalName: "membership_expiring_soon" },
    { eventCode: "ORDER_SHIPPED", channel: "WHATSAPP" as const, body: "Order {{orderNumber}} has been shipped via {{courier}}. Track: {{awb}}", externalName: "order_shipped" },
  ];
  for (const t of templates) {
    await prisma.notificationTemplate.upsert({
      where: {
        eventCode_channel_language: {
          eventCode: t.eventCode,
          channel: t.channel,
          language: "en",
        },
      },
      update: {},
      create: { ...t, language: "en", isActive: true },
    });
  }

  console.log("Seed completed successfully! Super Admin:", adminEmail);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
