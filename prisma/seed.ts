/**
 * OpticsHub Jordan — database seed.
 * Run: bun prisma/seed.ts
 * Creates demo users, businesses, catalogue, offers, orders, reviews and plans.
 * All demo passwords: Demo1234!
 */
import { PrismaClient } from '@prisma/client'
import { hashPassword, generateOrderNumber } from '../src/lib/auth'
import { resolveWholesalePrice, round3, computeCommission } from '../src/lib/orders'

// Module-scoped client, injected by seedDemoData() so the seed can be reused
// from the /setup bootstrap route as well as from the CLI entry below.
let db: PrismaClient

// ---------- helpers ----------

function daysAgo(n: number, hourOffset = 0): Date {
  const d = new Date(Date.now() - n * 24 * 3600 * 1000 + hourOffset * 3600 * 1000)
  return d
}

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c] || c))
}

function svgImage(label: string, from: string, to: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="640" height="480" fill="url(#g)"/><g fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="11" stroke-linecap="round"><circle cx="238" cy="216" r="68"/><circle cx="402" cy="216" r="68"/><path d="M306 210 q14 -14 28 0"/><path d="M170 208 L116 188"/><path d="M470 208 L524 188"/></g><text x="320" y="392" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="600" fill="rgba(255,255,255,0.95)">${escapeXml(label)}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

const PALETTES: Record<string, [string, string]> = {
  sunglasses: ['#b45309', '#f59e0b'],
  'optical-frames': ['#0f766e', '#2dd4bf'],
  'contact-lenses': ['#0e7490', '#22d3ee'],
  'lens-solutions': ['#4d7c0f', '#84cc16'],
  'reading-glasses': ['#7c2d12', '#f97316'],
  'kids-eyewear': ['#be185d', '#f472b6'],
  'safety-eyewear': ['#374151', '#9ca3af'],
  accessories: ['#4c1d95', '#a78bfa'],
}

function imgFor(label: string, categorySlug: string): string {
  const [a, b] = PALETTES[categorySlug] || ['#334155', '#64748b']
  return svgImage(label, a, b)
}

const DEMO_DOC = `data:text/plain,${encodeURIComponent('OpticsHub Jordan — demo verification document. This file simulates an uploaded trade license / professional license PDF.')}`

// ---------- seed ----------

export async function seedDemoData(client: PrismaClient) {
  db = client
  console.log('Seeding OpticsHub Jordan…')

  // wipe (FK-safe order)
  await db.auditLog.deleteMany()
  await db.review.deleteMany()
  await db.retailCommissionLedger.deleteMany()
  await db.retailOrderItem.deleteMany()
  await db.retailOrder.deleteMany()
  await db.wholesalePaymentRecord.deleteMany()
  await db.wholesaleOrderStatusHistory.deleteMany()
  await db.wholesaleOrderItem.deleteMany()
  await db.wholesaleOrder.deleteMany()
  await db.businessSubscription.deleteMany()
  await db.subscriptionPlan.deleteMany()
  await db.shippingZone.deleteMany()
  await db.retailVariantAttributeValue.deleteMany()
  await db.retailVariant.deleteMany()
  await db.retailListingImage.deleteMany()
  await db.retailListing.deleteMany()
  await db.wholesalePriceTier.deleteMany()
  await db.wholesaleOffer.deleteMany()
  await db.productMasterAttributeValue.deleteMany()
  await db.productMasterImage.deleteMany()
  await db.productMaster.deleteMany()
  await db.attributeOption.deleteMany()
  await db.attribute.deleteMany()
  await db.attributeGroup.deleteMany()
  await db.category.deleteMany()
  await db.brand.deleteMany()
  await db.businessDocument.deleteMany()
  await db.businessVerificationEvent.deleteMany()
  await db.businessCapability.deleteMany()
  await db.businessMembership.deleteMany()
  await db.business.deleteMany()
  await db.user.deleteMany()

  const pw = hashPassword('Demo1234!')

  // ===== users =====
  const admin = await db.user.create({ data: { email: 'admin@opticshub.jo', fullName: 'Platform Admin', passwordHash: pw, preferredLanguage: 'en', platformRole: 'admin', phone: '+962790000001' } })
  await db.user.create({ data: { email: 'support@opticshub.jo', fullName: 'Platform Support', passwordHash: pw, preferredLanguage: 'en', platformRole: 'support' } })
  const sara = await db.user.create({ data: { email: 'customer@opticshub.jo', fullName: 'Sara Ahmad', passwordHash: pw, preferredLanguage: 'en', phone: '+962791234567' } })
  const layla = await db.user.create({ data: { email: 'layla@opticshub.jo', fullName: 'Layla Nabil', passwordHash: pw, preferredLanguage: 'ar', phone: '+962796555444' } })
  const owner1 = await db.user.create({ data: { email: 'shop1@opticshub.jo', fullName: 'Ahmad Khalil', passwordHash: pw, preferredLanguage: 'ar', phone: '+962791110011' } })
  const owner2 = await db.user.create({ data: { email: 'shop2@opticshub.jo', fullName: 'Lina Haddad', passwordHash: pw, preferredLanguage: 'en', phone: '+962791110022' } })
  const owner3 = await db.user.create({ data: { email: 'shop3@opticshub.jo', fullName: 'Omar Zoubi', passwordHash: pw, preferredLanguage: 'ar', phone: '+962791110033' } })
  const staff1 = await db.user.create({ data: { email: 'staff1@opticshub.jo', fullName: 'Rami Saleh', passwordHash: pw, preferredLanguage: 'ar' } })
  const sup1 = await db.user.create({ data: { email: 'supplier1@opticshub.jo', fullName: 'Malek Shadid', passwordHash: pw, preferredLanguage: 'ar', phone: '+962791110044' } })
  const sup2 = await db.user.create({ data: { email: 'supplier2@opticshub.jo', fullName: 'Rana Qaddoumi', passwordHash: pw, preferredLanguage: 'en', phone: '+962791110055' } })
  const supMgr = await db.user.create({ data: { email: 'manager1@opticshub.jo', fullName: 'Dana Barakat', passwordHash: pw, preferredLanguage: 'ar' } })

  // ===== businesses =====
  const mkBusiness = async (data: Parameters<typeof db.business.create>[0]['data']) => db.business.create({ data })

  const amman = await mkBusiness({
    slug: 'amman-optics', legalNameAr: 'بصريات عمان ش.م.م', legalNameEn: 'Amman Optics Co.',
    tradeNameAr: 'بصريات عمان', tradeNameEn: 'Amman Optics',
    descriptionAr: 'متجر بصريات متكامل في وسط عمان يقدم أشهر الماركات العالمية للنظارات الشمسية والطبية مع فحص نظر مجاني.',
    descriptionEn: 'Full-service optical shop in downtown Amman carrying premium sunglasses and prescription frames with free eye tests.',
    city: 'Amman', address: 'Rainbow Street 14, Jabal Amman', latitude: 31.9497, longitude: 35.9320,
    phone: '+96264620001', whatsapp: '+962790000011', email: 'info@ammanoptics.jo', website: 'https://ammanoptics.jo',
    cliqAlias: 'AMMANOPTICS', cliqIban: 'JO94CBJO0310000000000131000302', bankName: 'Arab Bank', bankAccountName: 'Amman Optics Co.',
    isVerified: true, verificationStatus: 'approved', commissionRate: 6,
    logoUrl: svgImage('AO', '#0f766e', '#2dd4bf'), bannerUrl: svgImage('Amman Optics', '#134e4a', '#14b8a6'),
  })
  const irbid = await mkBusiness({
    slug: 'irbid-vision', legalNameAr: 'مركز إربد للبصريات', legalNameEn: 'Irbid Vision Center',
    tradeNameAr: 'إربد فيجن', tradeNameEn: 'Irbid Vision',
    descriptionAr: 'مركز متخصص في العدسات اللاصقة والنظارات الطبية في إربد مع مختبر عدسات داخلي.',
    descriptionEn: 'Contact-lens and prescription eyewear specialist in Irbid with an in-house lens lab.',
    city: 'Irbid', address: 'University Street 27, Irbid', latitude: 32.5556, longitude: 35.8500,
    phone: '+96227240002', whatsapp: '+962790000022', email: 'hello@irbidvision.jo',
    cliqAlias: 'IRBIDVISION', cliqIban: 'JO93CBJO0310000000000131000402', bankName: 'Housing Bank', bankAccountName: 'Irbid Vision Center',
    isVerified: true, verificationStatus: 'approved', commissionRate: 5,
    logoUrl: svgImage('IV', '#0e7490', '#22d3ee'), bannerUrl: svgImage('Irbid Vision Center', '#155e75', '#06b6d4'),
  })
  const zarqa = await mkBusiness({
    slug: 'zarqa-optical', legalNameAr: 'بيت الزرقاء للبصريات', legalNameEn: 'Zarqa Optical House',
    tradeNameAr: 'بيت الزرقاء', tradeNameEn: 'Zarqa Optical',
    descriptionAr: 'نظارات طبية وشمسية وأسعار عائلية في الزرقاء.',
    descriptionEn: 'Prescription and sunglasses at family-friendly prices in Zarqa.',
    city: 'Zarqa', address: 'King Hussein Street 8, Zarqa', latitude: 32.0650, longitude: 36.0900,
    phone: '+96227900003', whatsapp: '+962790000033', email: 'contact@zarqaoptical.jo',
    isVerified: false, verificationStatus: 'pending', commissionRate: 5,
    logoUrl: svgImage('ZO', '#7c2d12', '#f97316'), bannerUrl: svgImage('Zarqa Optical House', '#7c2d12', '#fb923c'),
  })
  const shadid = await mkBusiness({
    slug: 'shadid-supplies', legalNameAr: 'شديد للتجهيزات البصرية', legalNameEn: 'Shadid Optical Supplies',
    tradeNameAr: 'شديد للتجهيزات', tradeNameEn: 'Shadid Supplies',
    descriptionAr: 'موزع معتمد للنظارات الشمسية والإطارات والعدسات اللاصقة بالجملة لكل الأردن.',
    descriptionEn: 'Authorized wholesale distributor of sunglasses, frames and contact lenses across Jordan.',
    city: 'Amman', address: 'Industrial Area 4, Sahab', latitude: 31.8700, longitude: 36.0100,
    phone: '+96265610004', whatsapp: '+962790000044', email: 'sales@shadidsupplies.jo',
    isVerified: true, verificationStatus: 'approved', commissionRate: 0,
    logoUrl: svgImage('SS', '#4c1d95', '#a78bfa'), bannerUrl: svgImage('Shadid Optical Supplies', '#312e81', '#8b5cf6'),
  })
  const qaddoumi = await mkBusiness({
    slug: 'qaddoumi-wholesale', legalNameAr: 'القادومية للبصريات بالجملة', legalNameEn: 'Qaddoumi Wholesale Optics',
    tradeNameAr: 'القادومية', tradeNameEn: 'Qaddoumi Wholesale',
    descriptionAr: 'مصنّع ومورد إطارات وعدسات بأسعار المصنع لأصحاب المتاجر.',
    descriptionEn: 'Manufacturer and supplier of frames and lenses at factory prices for optical shops.',
    city: 'Zarqa', address: 'Al-Muallimeen Industrial Zone, Zarqa', latitude: 32.0800, longitude: 36.1000,
    phone: '+96227950005', whatsapp: '+962790000055', email: 'orders@qaddoumi.jo',
    isVerified: true, verificationStatus: 'approved', commissionRate: 0,
    logoUrl: svgImage('QW', '#be185d', '#f472b6'), bannerUrl: svgImage('Qaddoumi Wholesale Optics', '#831843', '#ec4899'),
  })

  await db.businessCapability.createMany({
    data: [
      { businessId: amman.id, capability: 'retail_shop' },
      { businessId: irbid.id, capability: 'retail_shop' },
      { businessId: zarqa.id, capability: 'retail_shop' },
      { businessId: shadid.id, capability: 'wholesale_supplier' },
      { businessId: qaddoumi.id, capability: 'wholesale_supplier' },
    ],
  })

  await db.businessMembership.createMany({
    data: [
      { businessId: amman.id, userId: owner1.id, role: 'owner' },
      { businessId: amman.id, userId: staff1.id, role: 'staff', permissions: JSON.stringify({ 'wholesale.buy': true, 'retail.orders': true }) },
      { businessId: irbid.id, userId: owner2.id, role: 'owner' },
      { businessId: zarqa.id, userId: owner3.id, role: 'owner' },
      { businessId: shadid.id, userId: sup1.id, role: 'owner' },
      { businessId: shadid.id, userId: supMgr.id, role: 'manager' },
      { businessId: qaddoumi.id, userId: sup2.id, role: 'owner' },
    ],
  })

  // ===== subscription plans =====
  const plans = await Promise.all([
    db.subscriptionPlan.create({ data: { code: 'starter', nameAr: 'البداية', nameEn: 'Starter', priceMonthly: 0, priceYearly: 0, features: JSON.stringify(['Storefront', 'Up to 20 listings', 'Basic reports']) } }),
    db.subscriptionPlan.create({ data: { code: 'pro', nameAr: 'الاحترافية', nameEn: 'Pro', priceMonthly: 15, priceYearly: 145, features: JSON.stringify(['Unlimited listings', 'Wholesale purchasing', 'Staff accounts', 'Commission reports']) } }),
    db.subscriptionPlan.create({ data: { code: 'supplier', nameAr: 'المورد', nameEn: 'Supplier', priceMonthly: 30, priceYearly: 290, features: JSON.stringify(['Wholesale storefront', 'Tier pricing & MOQ tools', 'Order management', 'Analytics']) } }),
  ])
  await db.businessSubscription.createMany({
    data: [
      { businessId: amman.id, planId: plans[1].id, startsAt: daysAgo(40), endsAt: daysAgo(-325) },
      { businessId: irbid.id, planId: plans[0].id, startsAt: daysAgo(15) },
      { businessId: shadid.id, planId: plans[2].id, startsAt: daysAgo(60), endsAt: daysAgo(-305) },
      { businessId: qaddoumi.id, planId: plans[2].id, startsAt: daysAgo(30), endsAt: daysAgo(-335) },
    ],
  })

  // ===== brands & categories =====
  const brandNames = ['OptiVue', 'SunRay', 'ClearSight', 'Aurora Optics', 'LensPro', 'VisioLine', 'EagleEye', 'KidBright']
  const brands: Record<string, { id: string }> = {}
  for (const name of brandNames) {
    brands[name] = await db.brand.create({ data: { name, slug: name.toLowerCase().replace(/\s+/g, '-') } })
  }

  const catData: [string, string, string][] = [
    ['sunglasses', 'نظارات شمسية', 'Sunglasses'],
    ['optical-frames', 'إطارات نظرية', 'Optical frames'],
    ['contact-lenses', 'عدسات لاصقة', 'Contact lenses'],
    ['lens-solutions', 'محاليل العدسات', 'Lens solutions'],
    ['reading-glasses', 'نظارات قراءة', 'Reading glasses'],
    ['kids-eyewear', 'نظارات أطفال', 'Kids eyewear'],
    ['safety-eyewear', 'نظارات سلامة', 'Safety eyewear'],
    ['accessories', 'ملحقات', 'Accessories'],
  ]
  const cats: Record<string, { id: string; nameAr: string; nameEn: string }> = {}
  let sort = 0
  for (const [slug, nameAr, nameEn] of catData) {
    cats[slug] = await db.category.create({
      data: { slug, nameAr, nameEn, imageUrl: svgImage(nameEn, PALETTES[slug][0], PALETTES[slug][1]), sortOrder: sort++ },
    })
  }

  // ===== attributes =====
  const frameGroup = await db.attributeGroup.create({ data: { code: 'frame', nameAr: 'الإطار', nameEn: 'Frame' } })
  const lensGroup = await db.attributeGroup.create({ data: { code: 'lens', nameAr: 'العدسة', nameEn: 'Lens' } })
  const contactGroup = await db.attributeGroup.create({ data: { code: 'contact', nameAr: 'العدسات اللاصقة', nameEn: 'Contact lens' } })

  const mkAttr = (groupId: string | null, code: string, nameAr: string, nameEn: string, dataType: string, opts: [string, string, string][], appliesTo: string[]) =>
    db.attribute.create({
      data: {
        groupId, code, nameAr, nameEn, dataType, appliesTo: JSON.stringify(appliesTo) as unknown as object,
        options: { create: opts.map(([value, labelAr, labelEn], i) => ({ value, labelAr, labelEn, sortOrder: i })) },
      },
      include: { options: true },
    })

  const aShape = await mkAttr(frameGroup.id, 'frame_shape', 'شكل الإطار', 'Frame shape', 'option',
    [['round', 'دائري', 'Round'], ['square', 'مربع', 'Square'], ['aviator', 'طيار', 'Aviator'], ['cat-eye', 'عين القط', 'Cat-eye'], ['rectangular', 'مستطيل', 'Rectangular'], ['oval', 'بيضوي', 'Oval'], ['wrap', 'ملتف', 'Wrap']],
    ['sunglasses', 'optical-frames', 'reading-glasses', 'kids-eyewear', 'safety-eyewear'])
  const aMaterial = await mkAttr(frameGroup.id, 'frame_material', 'خامة الإطار', 'Frame material', 'option',
    [['acetate', 'أسيتات', 'Acetate'], ['metal', 'معدن', 'Metal'], ['titanium', 'تيتانيوم', 'Titanium'], ['plastic', 'بلاستيك', 'Plastic'], ['tr90', 'TR90', 'TR90']],
    ['sunglasses', 'optical-frames', 'reading-glasses', 'kids-eyewear', 'safety-eyewear'])
  const aGender = await mkAttr(frameGroup.id, 'gender', 'الفئة', 'Gender', 'option',
    [['men', 'رجال', 'Men'], ['women', 'نساء', 'Women'], ['unisex', 'للجنسين', 'Unisex'], ['kids', 'أطفال', 'Kids']],
    ['sunglasses', 'optical-frames', 'reading-glasses', 'kids-eyewear', 'safety-eyewear', 'contact-lenses', 'accessories'])
  const aLensType = await mkAttr(lensGroup.id, 'lens_type', 'نوع العدسة', 'Lens type', 'option',
    [['single-vision', 'أحادية الرؤية', 'Single vision'], ['progressive', 'تدريجية', 'Progressive'], ['blue-light', 'حجب الأزرق', 'Blue light'], ['polarized', 'مستقطبة', 'Polarized'], ['photochromic', 'متلونة بالشمس', 'Photochromic']],
    ['sunglasses', 'optical-frames'])
  const aUV = await mkAttr(lensGroup.id, 'uv_protection', 'الحماية من الأشعة', 'UV protection', 'option',
    [['uv400', 'UV400', 'UV400'], ['uv380', 'UV380', 'UV380']],
    ['sunglasses', 'kids-eyewear', 'safety-eyewear'])
  const aSize = await mkAttr(frameGroup.id, 'frame_size', 'مقاس الإطار', 'Frame size', 'option',
    [['small', 'صغير', 'Small'], ['medium', 'متوسط', 'Medium'], ['large', 'كبير', 'Large']],
    ['sunglasses', 'optical-frames', 'reading-glasses', 'kids-eyewear', 'safety-eyewear'])
  const aPower = await mkAttr(lensGroup.id, 'power_range', 'نطاق القوة', 'Power range', 'text', [], ['reading-glasses'])
  const aDiameter = await mkAttr(contactGroup.id, 'lens_diameter', 'قطر العدسة', 'Lens diameter', 'number', [], ['contact-lenses'])
  await db.attribute.update({ where: { id: aDiameter.id }, data: { unit: 'mm' } })
  const aBaseCurve = await mkAttr(contactGroup.id, 'base_curve', 'انحناء القاعدة', 'Base curve', 'option',
    [['8.4', '8.4', '8.4'], ['8.6', '8.6', '8.6'], ['8.7', '8.7', '8.7']], ['contact-lenses'])
  const aWater = await mkAttr(contactGroup.id, 'water_content', 'نسبة الماء', 'Water content', 'number', [], ['contact-lenses'])
  await db.attribute.update({ where: { id: aWater.id }, data: { unit: '%' } })

  const opt = (attr: { options: { id: string; value: string }[] }, value: string) => attr.options.find((o) => o.value === value)!.id

  // ===== product masters =====
  type P = {
    brand: string; cat: string; nameEn: string; nameAr: string; model: string;
    descEn: string; descAr: string; attrs: [string, string, (string | null)?][] // [attrRef, value, numberAsText?]
    extraImage?: boolean
  }
  const products: P[] = [
    { brand: 'OptiVue', cat: 'sunglasses', nameEn: 'OptiVue Aurora Aviator', nameAr: 'أوبتفيو أورورا أفياتور', model: 'OV-AUR-01', descEn: 'Iconic aviator silhouette with polarized UV400 lenses and a featherweight metal frame.', descAr: 'شكل الطيار الأيقوني مع عدسات مستقطبة UV400 وإطار معدني خفيف الوزن.', attrs: [['aShape', 'aviator'], ['aMaterial', 'metal'], ['aGender', 'unisex'], ['aLensType', 'polarized'], ['aUV', 'uv400'], ['aSize', 'large']], extraImage: true },
    { brand: 'OptiVue', cat: 'sunglasses', nameEn: 'OptiVue Horizon Round', nameAr: 'أوبتفيو هورايزن دائري', model: 'OV-HOR-02', descEn: 'Retro round acetate frame with warm gradient lenses for everyday sun.', descAr: 'إطار أسيتات دائري بطراز ريترو مع عدسات متدرجة لأشعة الشمس اليومية.', attrs: [['aShape', 'round'], ['aMaterial', 'acetate'], ['aGender', 'women'], ['aUV', 'uv400'], ['aSize', 'medium']] },
    { brand: 'SunRay', cat: 'sunglasses', nameEn: 'SunRay Classic Square', nameAr: 'صن راي كلاسيك مربع', model: 'SR-CLS-03', descEn: 'Timeless square frame that suits every face — a best-seller year after year.', descAr: 'إطار مربع كلاسيكي يناسب كل الوجوه — الأكثر مبيعاً عاماً بعد عام.', attrs: [['aShape', 'square'], ['aMaterial', 'plastic'], ['aGender', 'men'], ['aUV', 'uv380'], ['aSize', 'medium']] },
    { brand: 'SunRay', cat: 'sunglasses', nameEn: 'SunRay Sport Wrap', nameAr: 'صن راي سبورت ملتف', model: 'SR-SPT-04', descEn: 'Wrap-around sports shield with anti-slip temples and polarized lenses.', descAr: 'واقي رياضي ملتف مع أذرع مضادة للانزلاق وعدسات مستقطبة.', attrs: [['aShape', 'wrap'], ['aMaterial', 'plastic'], ['aGender', 'men'], ['aLensType', 'polarized'], ['aUV', 'uv400'], ['aSize', 'large']] },
    { brand: 'ClearSight', cat: 'optical-frames', nameEn: 'ClearSight Everyday Rect', nameAr: 'كليير سايت إيفريدي مستطيل', model: 'CS-EVD-05', descEn: 'Flexible TR90 frame with built-in blue-light filtering — made for screens.', descAr: 'إطار TR90 مرن مع فلترة مدمجة للضوء الأزرق — مصمم لشاشات العرض.', attrs: [['aShape', 'rectangular'], ['aMaterial', 'tr90'], ['aGender', 'unisex'], ['aLensType', 'blue-light'], ['aSize', 'medium']] },
    { brand: 'ClearSight', cat: 'optical-frames', nameEn: 'ClearSight Bold Square', nameAr: 'كليير سايت بولد مربع', model: 'CS-BLD-06', descEn: 'Thick acetate square frame with a confident, contemporary look.', descAr: 'إطار أسيتات مربع عريض بمظهر عصري واثق.', attrs: [['aShape', 'square'], ['aMaterial', 'acetate'], ['aGender', 'men'], ['aSize', 'large']] },
    { brand: 'Aurora Optics', cat: 'optical-frames', nameEn: 'Aurora Grace Cat-Eye', nameAr: 'أورورا جريس عين القط', model: 'AO-GRC-07', descEn: 'Elegant cat-eye in polished acetate with gold-tone hinges.', descAr: 'إطار عين القط أنيق من الأسيتات المصقول بمفصلات بلون الذهب.', attrs: [['aShape', 'cat-eye'], ['aMaterial', 'acetate'], ['aGender', 'women'], ['aSize', 'small']], extraImage: true },
    { brand: 'Aurora Optics', cat: 'optical-frames', nameEn: 'Aurora Minimal Oval', nameAr: 'أورورا مينيمال بيضوي', model: 'AO-MIN-08', descEn: 'Feather-light titanium oval frame — 14 grams of everyday comfort.', descAr: 'إطار تيتانيوم بيضوي خفيف جداً — 14 غراماً من الراحة اليومية.', attrs: [['aShape', 'oval'], ['aMaterial', 'titanium'], ['aGender', 'unisex'], ['aSize', 'medium']] },
    { brand: 'VisioLine', cat: 'optical-frames', nameEn: 'VisioLine Comfort Round', nameAr: 'فيجن لاين كومفورت دائري', model: 'VL-CMF-09', descEn: 'Adjustable metal round frame with silicone nose pads.', descAr: 'إطار معدني دائري قابل للتعديل مع وسائد أنف سيليكون.', attrs: [['aShape', 'round'], ['aMaterial', 'metal'], ['aGender', 'women'], ['aSize', 'small']] },
    { brand: 'LensPro', cat: 'contact-lenses', nameEn: 'LensPro Daily Contact — 30 pack', nameAr: 'لينز برو عدسات يومية — عبوة 30', model: 'LP-DLY-10', descEn: 'Daily disposable hydrogel lenses, 58% water content for all-day comfort.', descAr: 'عدسات هيدروجيل يومية الاستخدام، نسبة ماء 58% لراحة تدوم طوال اليوم.', attrs: [['aGender', 'unisex'], ['aDiameter', '14.2'], ['aBaseCurve', '8.6'], ['aWater', '58']] },
    { brand: 'LensPro', cat: 'contact-lenses', nameEn: 'LensPro Monthly Color — 2 pack', nameAr: 'لينز برو شهرية ملونة — عبوة 2', model: 'LP-MCL-11', descEn: 'Monthly colored lenses with natural iris patterns and UV filter.', descAr: 'عدسات شهرية ملونة بأنماط قزحية طبيعية وفلتر أشعة.', attrs: [['aGender', 'women'], ['aDiameter', '14.0'], ['aBaseCurve', '8.4'], ['aWater', '55']] },
    { brand: 'VisioLine', cat: 'contact-lenses', nameEn: 'VisioLine Toric Monthly', nameAr: 'فيجن لاين توريك شهرية', model: 'VL-TRC-12', descEn: 'Monthly toric lenses for astigmatism with stable visual axis.', descAr: 'عدسات توريك شهرية للاستجماتيزم بمحور بصري ثابت.', attrs: [['aGender', 'unisex'], ['aDiameter', '14.5'], ['aBaseCurve', '8.7'], ['aWater', '55']] },
    { brand: 'ClearSight', cat: 'lens-solutions', nameEn: 'ClearSight Saline Solution 360ml', nameAr: 'كليير سايت محلول ملحي 360 مل', model: 'CS-SAL-13', descEn: 'Preservative-free saline for rinsing and storing soft lenses.', descAr: 'محلول ملحي خالٍ من المواد الحافظة لشطف وتخزين العدسات اللاصقة.', attrs: [['aGender', 'unisex']] },
    { brand: 'LensPro', cat: 'lens-solutions', nameEn: 'LensPro Deluxe Care Kit', nameAr: 'لينز برو طقم العناية الفاخر', model: 'LP-KIT-14', descEn: 'Multi-purpose solution 120ml, lens case and tweezers in one kit.', descAr: 'محلول متعدد الأغراض 120 مل مع علبة عدسات وملاقط في طقم واحد.', attrs: [['aGender', 'unisex']] },
    { brand: 'OptiVue', cat: 'reading-glasses', nameEn: 'OptiVue Reader Comfort', nameAr: 'أوبتفيو ريدر كومفورت', model: 'OV-RDR-15', descEn: 'Spring-hinge readers from +1.00 to +3.50 in four classic colours.', descAr: 'نظارات قراءة بمفصلات مرنة من +1.00 إلى +3.50 بأربعة ألوان كلاسيكية.', attrs: [['aShape', 'round'], ['aMaterial', 'plastic'], ['aGender', 'unisex'], ['aPower', '+1.00 إلى +3.50', null], ['aSize', 'medium']] },
    { brand: 'SunRay', cat: 'reading-glasses', nameEn: 'SunRay Reader Fold +2.00', nameAr: 'صن راي ريدر قابل للطي +2.00', model: 'SR-FLD-16', descEn: 'Folding metal readers with a slim pocket case — always ready.', descAr: 'نظارات قراءة معدنية قابلة للطي مع علبة جيب رفيعة — جاهزة دائماً.', attrs: [['aShape', 'square'], ['aMaterial', 'metal'], ['aGender', 'unisex'], ['aPower', '+2.00', null], ['aSize', 'small']] },
    { brand: 'KidBright', cat: 'kids-eyewear', nameEn: 'KidBright Flex Blue-Light', nameAr: 'كيد برايت فليكس حجب الأزرق', model: 'KB-FLX-17', descEn: 'Nearly indestructible TR90 kids frame with blue-light lenses for tablets.', descAr: 'إطار TR90 شبه قابل للتحطيم مع عدسات حجب الأزرق لأجهزة الأطفال.', attrs: [['aShape', 'rectangular'], ['aMaterial', 'tr90'], ['aGender', 'kids'], ['aLensType', 'blue-light'], ['aSize', 'small']] },
    { brand: 'KidBright', cat: 'kids-eyewear', nameEn: 'KidBright Play Round', nameAr: 'كيد برايت بلاي دائري', model: 'KB-PLY-18', descEn: 'Playful round frames in candy colours with flex temples.', descAr: 'إطارات دائرية مرحة بألوان زاهية مع أذرع مرنة.', attrs: [['aShape', 'round'], ['aMaterial', 'plastic'], ['aGender', 'kids'], ['aSize', 'small']] },
    { brand: 'EagleEye', cat: 'safety-eyewear', nameEn: 'EagleEye Shield Safety', nameAr: 'إيغل آي شيلد للسلامة', model: 'EE-SHD-19', descEn: 'ANSI-rated wrap safety glasses with anti-fog coating.', descAr: 'نظارات سلامة ملتفة بمعيار ANSI مع طلاء مضاد للضباب.', attrs: [['aShape', 'wrap'], ['aMaterial', 'plastic'], ['aGender', 'men'], ['aUV', 'uv400'], ['aSize', 'large']] },
    { brand: 'EagleEye', cat: 'safety-eyewear', nameEn: 'EagleEye Site Pro', nameAr: 'إيغل آي سايت برو', model: 'EE-SIT-20', descEn: 'Clear-lens site protection with side shields and scratch resistance.', descAr: 'حماية موقع بعدسات شفافة وحواجز جانبية ومقاومة للخدش.', attrs: [['aShape', 'square'], ['aMaterial', 'plastic'], ['aGender', 'unisex'], ['aSize', 'medium']] },
    { brand: 'OptiVue', cat: 'accessories', nameEn: 'OptiVue Hard Case Large', nameAr: 'أوبتفيو علبة صلبة كبيرة', model: 'OV-CSE-21', descEn: 'Crush-resistant hard case with microfiber lining, fits large frames.', descAr: 'علبة صلبة مقاومة للضغط مع بطانة ألياف دقيقة، تتسع للإطارات الكبيرة.', attrs: [['aGender', 'unisex']] },
    { brand: 'LensPro', cat: 'accessories', nameEn: 'LensPro Microfiber 3-pack', nameAr: 'لينز برو ألياف دقيقة — 3 قطع', model: 'LP-MFB-22', descEn: 'Three lint-free microfiber cloths for glasses and screens.', descAr: 'ثلاث قطع ألياف دقيقة خالية من الوبر للنظارات والشاشات.', attrs: [['aGender', 'unisex']] },
    { brand: 'Aurora Optics', cat: 'optical-frames', nameEn: 'Aurora Signature Titanium', nameAr: 'أورورا سيغنتشر تيتانيوم', model: 'AO-SGT-23', descEn: 'Hand-finished titanium rectangular frame — the house signature.', descAr: 'إطار تيتانيوم مستطيل بلمسة يدوية — توقيع الدار.', attrs: [['aShape', 'rectangular'], ['aMaterial', 'titanium'], ['aGender', 'men'], ['aSize', 'medium']], extraImage: true },
    { brand: 'SunRay', cat: 'sunglasses', nameEn: 'SunRay Summer Cat-Eye', nameAr: 'صن راي صمر عين القط', model: 'SR-SMR-24', descEn: 'Playful cat-eye sunglasses in glossy summer acetate.', descAr: 'نظارة عين القط مرحة بأسيتات صيفية لامعة.', attrs: [['aShape', 'cat-eye'], ['aMaterial', 'acetate'], ['aGender', 'women'], ['aUV', 'uv400'], ['aSize', 'small']] },
    { brand: 'VisioLine', cat: 'optical-frames', nameEn: 'VisioLine Blue Shield', nameAr: 'فيجن لاين بلو شيلد', model: 'VL-BLS-25', descEn: 'Office-ready rectangular frame with certified blue-light filtering lenses.', descAr: 'إطار مستطيل جاهز للمكتب مع عدسات معتمدة لحجب الضوء الأزرق.', attrs: [['aShape', 'rectangular'], ['aMaterial', 'tr90'], ['aGender', 'unisex'], ['aLensType', 'blue-light'], ['aSize', 'medium']] },
    { brand: 'ClearSight', cat: 'contact-lenses', nameEn: 'ClearSight Hydro Daily — 90 pack', nameAr: 'كليير سايت هايدرو يومية — عبوة 90', model: 'CS-HYD-26', descEn: 'Value 90-pack of daily hydrogel lenses — a whole season of comfort.', descAr: 'عبوة اقتصادية من 90 عدسة يومية — موسم كامل من الراحة.', attrs: [['aGender', 'unisex'], ['aDiameter', '14.2'], ['aBaseCurve', '8.6'], ['aWater', '58']] },
  ]

  const attrRefs: Record<string, { id: string; dataType: string; options?: { id: string; value: string }[] }> = {
    aShape, aMaterial, aGender, aLensType, aUV, aSize, aPower, aDiameter, aBaseCurve, aWater,
  }

  type MasterRec = { id: string; nameEn: string; nameAr: string; cat: string; brand: string }
  const masters: MasterRec[] = []
  for (const p of products) {
    const master = await db.productMaster.create({
      data: {
        brandId: brands[p.brand].id, categoryId: cats[p.cat].id, modelCode: p.model,
        nameAr: p.nameAr, nameEn: p.nameEn, descriptionAr: p.descAr, descriptionEn: p.descEn,
        images: {
          create: [
            { url: imgFor(p.nameEn, p.cat), isPrimary: true, sortOrder: 0 },
            ...(p.extraImage ? [{ url: imgFor(p.nameEn + ' — detail', p.cat), isPrimary: false, sortOrder: 1 }] : []),
          ],
        },
      },
    })
    for (const [ref, value, numText] of p.attrs as [string, string, string | null][]) {
      const attr = attrRefs[ref]
      const data: { productMasterId: string; attributeId: string; valueText?: string; valueNumber?: number; optionId?: string } = { productMasterId: master.id, attributeId: attr.id }
      if (attr.dataType === 'option') data.optionId = opt(attr as never, value)
      else if (attr.dataType === 'number') data.valueNumber = parseFloat(value)
      else data.valueText = numText ?? value
      await db.productMasterAttributeValue.create({ data })
    }
    masters.push({ id: master.id, nameEn: p.nameEn, nameAr: p.nameAr, cat: p.cat, brand: p.brand })
  }

  // ===== retail listings =====
  // [masterIndex, price, compareAt, stock, featured]
  const shopListings: Record<string, [number, number, number | null, number, boolean][]> = {
    [amman.id]: [[0, 89.9, 119, 8, true], [1, 74.5, null, 12, false], [2, 45, 52, 20, true], [3, 62, null, 6, false], [4, 55, null, 15, false], [6, 92, 108, 5, true], [9, 27.5, null, 40, true], [14, 22, null, 25, false], [16, 34.9, null, 10, false], [19, 24.5, null, 18, false], [23, 58.9, 64.9, 9, false], [24, 59.9, null, 14, false]],
    [irbid.id]: [[4, 52.5, null, 11, false], [7, 110, 129, 4, true], [9, 26.9, null, 35, false], [10, 19.9, null, 22, false], [12, 6.5, null, 50, false], [15, 18.5, null, 30, false], [16, 32.5, null, 12, false], [20, 4.5, null, 60, false], [23, 62, null, 7, true], [24, 57.5, null, 13, false]],
    [zarqa.id]: [[1, 69.9, null, 9, false], [2, 42.5, null, 16, false], [5, 68, null, 6, true], [13, 12.9, null, 24, false], [18, 28, null, 14, false], [19, 31, null, 20, true], [21, 2.95, null, 80, false], [25, 42.5, null, 18, false]],
  }
  const listRecs: Record<string, { id: string; masterIdx: number; price: number }[]> = {}
  for (const [bizId, specs] of Object.entries(shopListings)) {
    listRecs[bizId] = []
    for (const [idx, price, compareAt, stock, featured] of specs) {
      const m = masters[idx]
      const listing = await db.retailListing.create({
        data: {
          businessId: bizId, productMasterId: m.id, sku: `${m.nameEn.split(' ')[0].slice(0, 3).toUpperCase()}-${idx}-${price}`,
          retailPrice: price, compareAtPrice: compareAt, stockQuantity: stock, isFeatured: featured,
          viewCount: Math.floor(Math.random() * 400) + 40, soldCount: Math.floor(Math.random() * 30),
        },
      })
      await db.retailListingImage.create({ data: { retailListingId: listing.id, url: imgFor(m.nameEn, m.cat), isPrimary: true } })
      listRecs[bizId].push({ id: listing.id, masterIdx: idx, price })
    }
  }

  // ===== wholesale offers =====
  type OfferSpec = { masterIdx: number; base: number; tiers: [number, number | null, number][]; moq: number; inc: number; stock: number | null }
  const supplierOffers: Record<string, OfferSpec[]> = {
    [shadid.id]: [
      { masterIdx: 0, base: 48, moq: 12, inc: 6, stock: 400, tiers: [[12, 47, 42.5], [48, 95, 39], [96, null, 36]] },
      { masterIdx: 2, base: 24, moq: 12, inc: 6, stock: 600, tiers: [[12, 47, 21.5], [48, 95, 19.5], [96, null, 18]] },
      { masterIdx: 4, base: 30, moq: 12, inc: 6, stock: 250, tiers: [[12, 47, 27], [48, 95, 25], [96, null, 23]] },
      { masterIdx: 9, base: 14, moq: 12, inc: 6, stock: 1000, tiers: [[12, 47, 12.5], [48, 95, 11.5], [96, null, 10.5]] },
      { masterIdx: 12, base: 3.2, moq: 24, inc: 12, stock: 2000, tiers: [[24, 95, 2.8], [96, null, 2.5]] },
      { masterIdx: 16, base: 17, moq: 12, inc: 6, stock: 300, tiers: [[12, 47, 15], [48, 95, 13.75], [96, null, 12.5]] },
      { masterIdx: 18, base: 12, moq: 12, inc: 6, stock: 500, tiers: [[12, 47, 10.5], [48, 95, 9.5], [96, null, 8.75]] },
      { masterIdx: 20, base: 1.8, moq: 24, inc: 12, stock: null, tiers: [[24, 95, 1.5], [96, null, 1.3]] },
      { masterIdx: 6, base: 50, moq: 12, inc: 6, stock: 150, tiers: [[12, 47, 45], [48, 95, 42], [96, null, 39]] },
      { masterIdx: 3, base: 33, moq: 12, inc: 6, stock: 220, tiers: [[12, 47, 30], [48, 95, 27.5], [96, null, 25]] },
    ],
    [qaddoumi.id]: [
      { masterIdx: 7, base: 58, moq: 24, inc: 12, stock: 120, tiers: [[24, 71, 52], [72, null, 48]] },
      { masterIdx: 8, base: 25, moq: 24, inc: 12, stock: 240, tiers: [[24, 71, 22], [72, null, 20]] },
      { masterIdx: 10, base: 10, moq: 24, inc: 12, stock: 800, tiers: [[24, 71, 8.75], [72, null, 8]] },
      { masterIdx: 11, base: 18, moq: 24, inc: 12, stock: 360, tiers: [[24, 71, 16], [72, null, 14.5]] },
      { masterIdx: 17, base: 14, moq: 24, inc: 12, stock: 400, tiers: [[24, 71, 12.25], [72, null, 11]] },
      { masterIdx: 23, base: 30, moq: 24, inc: 12, stock: 180, tiers: [[24, 71, 27], [72, null, 24.75]] },
      { masterIdx: 13, base: 6.5, moq: 24, inc: 12, stock: 600, tiers: [[24, 71, 5.5], [72, null, 5]] },
      { masterIdx: 14, base: 11, moq: 24, inc: 12, stock: 320, tiers: [[24, 71, 9.5], [72, null, 8.75]] },
    ],
  }
  type OfferRec = { id: string; masterIdx: number; supplierId: string; base: number }
  const offerRecs: Record<string, OfferRec[]> = { [shadid.id]: [], [qaddoumi.id]: [] }
  for (const [supId, specs] of Object.entries(supplierOffers)) {
    for (const s of specs) {
      const m = masters[s.masterIdx]
      const offer = await db.wholesaleOffer.create({
        data: {
          businessId: supId, productMasterId: m.id, sku: `WS-${s.masterIdx}-${s.base}`,
          baseWholesalePrice: s.base, minOrderQuantity: s.moq, quantityIncrement: s.inc,
          stockQuantity: s.stock,
        },
      })
      await db.wholesalePriceTier.createMany({
        data: s.tiers.map(([minQ, maxQ, unitPrice], i) => ({ wholesaleOfferId: offer.id, minQuantity: minQ, maxQuantity: maxQ, unitPrice, sortOrder: i })),
      })
      offerRecs[supId].push({ id: offer.id, masterIdx: s.masterIdx, supplierId: supId, base: s.base })
    }
  }

  // ===== shipping zones =====
  await db.shippingZone.createMany({
    data: [
      { businessId: amman.id, name: 'Amman', cities: JSON.stringify(['Amman']) as unknown as object, price: 2, estimatedDaysMin: 1, estimatedDaysMax: 2 },
      { businessId: amman.id, name: 'Nationwide', cities: JSON.stringify(['Irbid', 'Zarqa', 'Aqaba', 'Madaba', 'Karak', 'Salt', 'Jerash', 'Mafraq']) as unknown as object, price: 3.5, estimatedDaysMin: 2, estimatedDaysMax: 4 },
      { businessId: irbid.id, name: 'North', cities: JSON.stringify(['Irbid', 'Jerash', 'Ajloun', 'Mafraq']) as unknown as object, price: 2, estimatedDaysMin: 1, estimatedDaysMax: 2 },
      { businessId: irbid.id, name: 'Nationwide', cities: JSON.stringify(['Amman', 'Zarqa', 'Aqaba', 'Madaba', 'Karak', 'Salt']) as unknown as object, price: 4, estimatedDaysMin: 2, estimatedDaysMax: 5 },
      { businessId: zarqa.id, name: 'Zarqa', cities: JSON.stringify(['Zarqa']) as unknown as object, price: 2, estimatedDaysMin: 1, estimatedDaysMax: 1 },
      { businessId: zarqa.id, name: 'Nationwide', cities: JSON.stringify(['Amman', 'Irbid', 'Aqaba', 'Madaba']) as unknown as object, price: 3.5, estimatedDaysMin: 2, estimatedDaysMax: 4 },
    ],
  })

  // ===== reviews =====
  const ammanListing0 = listRecs[amman.id][0].id // OptiVue Aurora Aviator
  const ammanListing2 = listRecs[amman.id][2].id // SunRay Classic
  const ammanListing6 = listRecs[amman.id][6].id // LensPro Daily
  const irbidListing1 = listRecs[irbid.id][1].id // Aurora Minimal
  const irbidListing2 = listRecs[irbid.id][2].id // LensPro Daily
  const zarqaListing2 = listRecs[zarqa.id][2].id // ClearSight Bold

  await db.review.createMany({
    data: [
      { retailListingId: ammanListing0, businessId: amman.id, retailOrderId: null, customerId: sara.id, rating: 5, title: 'Exactly as described', comment: 'Polarized lenses are superb for driving down to Aqaba. Fits perfectly.', isVerifiedPurchase: true, isApproved: true, createdAt: daysAgo(16) },
      { retailListingId: ammanListing0, businessId: amman.id, customerId: layla.id, rating: 4, title: 'ممتازة', comment: 'النظارة جميلة جداً والخدمة سريعة، لكن أتمنى توفر مقاس أصغر.', isVerifiedPurchase: false, isApproved: true, createdAt: daysAgo(12) },
      { retailListingId: ammanListing2, businessId: amman.id, customerId: layla.id, rating: 5, title: 'أفضل سعر في عمان', comment: 'جربت عدة محلات قبلها وهذا أفضل سعر وسعر البائعين ممتاز.', isVerifiedPurchase: true, isApproved: true, createdAt: daysAgo(9) },
      { retailListingId: ammanListing6, businessId: amman.id, customerId: sara.id, rating: 5, title: 'Comfortable lenses', comment: 'No dryness even after 10 hours at the office. Will reorder the 90-pack.', isVerifiedPurchase: true, isApproved: true, createdAt: daysAgo(6) },
      { retailListingId: irbidListing1, businessId: irbid.id, customerId: sara.id, rating: 5, title: 'Feather-light', comment: 'You genuinely forget you are wearing them. Worth every fils.', isVerifiedPurchase: true, isApproved: true, createdAt: daysAgo(11) },
      { retailListingId: irbidListing2, businessId: irbid.id, customerId: layla.id, rating: 4, title: 'جيدة جداً', comment: 'الأسعار منافسة والتوصيل وصل خلال يومين إلى الزرقاء.', isVerifiedPurchase: false, isApproved: true, createdAt: daysAgo(8) },
      { retailListingId: zarqaListing2, businessId: zarqa.id, customerId: layla.id, rating: 4, title: 'متجر مرتب', comment: 'الإطار ثقيل قليلاً لكن الخامات ممتازة والسعر مناسب.', isVerifiedPurchase: false, isApproved: true, createdAt: daysAgo(4) },
      { retailListingId: null, businessId: amman.id, customerId: sara.id, rating: 5, title: 'Great shop overall', comment: 'Free eye test, honest advice, and they adjusted my frame on the spot.', isVerifiedPurchase: false, isApproved: true, createdAt: daysAgo(14) },
      { retailListingId: null, businessId: amman.id, customerId: layla.id, rating: 4, title: 'خدمة ممتازة', comment: 'المكان مرتب والموظفون متعاونون.', isVerifiedPurchase: false, isApproved: true, createdAt: daysAgo(7) },
      { retailListingId: null, businessId: irbid.id, customerId: sara.id, rating: 5, title: 'Lens lab is fast', comment: 'Prescription ready in two days. The WhatsApp updates were a nice touch.', isVerifiedPurchase: false, isApproved: true, createdAt: daysAgo(10) },
      { retailListingId: null, businessId: irbid.id, customerId: layla.id, rating: 5, title: 'مختبر عدسات سريع', comment: 'طلبت النظارة ووصلت خلال ثلاثة أيام مع متابعة عبر واتساب.', isVerifiedPurchase: false, isApproved: true, createdAt: daysAgo(5) },
      { retailListingId: null, businessId: irbid.id, customerId: sara.id, rating: 4, title: 'Solid shop', comment: 'Slightly crowded on weekends but worth the visit.', isVerifiedPurchase: false, isApproved: true, createdAt: daysAgo(3) },
      { retailListingId: null, businessId: zarqa.id, customerId: layla.id, rating: 4, title: 'أسعار عائلية', comment: 'اشتريت نظارة لابني ونظارة قراءة لأبي بسعر جيد.', isVerifiedPurchase: false, isApproved: true, createdAt: daysAgo(2) },
    ],
  })

  // recalc ratings
  const ratingAgg = await db.review.groupBy({ by: ['businessId'], where: { isApproved: true }, _avg: { rating: true }, _count: { rating: true } })
  for (const r of ratingAgg) {
    await db.business.update({
      where: { id: r.businessId },
      data: { ratingAvg: Math.round((r._avg.rating || 0) * 100) / 100, ratingCount: r._count.rating },
    })
  }

  // ===== documents & verification =====
  const docFor = (bizId: string, uploadedById: string, status: string, reviewedAt?: Date) =>
    db.businessDocument.create({
      data: {
        businessId: bizId, documentType: 'trade_license', fileUrl: DEMO_DOC, fileName: 'trade-license.pdf',
        uploadedById, status, reviewedById: reviewedAt ? admin.id : undefined, reviewedAt,
        notes: reviewedAt ? 'Documents verified — approved for marketplace operations.' : undefined,
      },
    })
  await docFor(amman.id, owner1.id, 'approved', daysAgo(45))
  await docFor(irbid.id, owner2.id, 'approved', daysAgo(20))
  await docFor(shadid.id, sup1.id, 'approved', daysAgo(70))
  await docFor(qaddoumi.id, sup2.id, 'approved', daysAgo(35))
  await docFor(zarqa.id, owner3.id, 'pending')

  await db.businessVerificationEvent.createMany({
    data: [
      { businessId: amman.id, eventType: 'approved', fromStatus: 'pending', toStatus: 'approved', performedBy: admin.id, notes: 'Trade license verified with CSSN records.', createdAt: daysAgo(45) },
      { businessId: irbid.id, eventType: 'approved', fromStatus: 'pending', toStatus: 'approved', performedBy: admin.id, notes: 'Approved.', createdAt: daysAgo(20) },
      { businessId: shadid.id, eventType: 'approved', fromStatus: 'pending', toStatus: 'approved', performedBy: admin.id, notes: 'Distributor agreement on file.', createdAt: daysAgo(70) },
      { businessId: qaddoumi.id, eventType: 'approved', fromStatus: 'pending', toStatus: 'approved', performedBy: admin.id, notes: 'Manufacturer — approved.', createdAt: daysAgo(35) },
      { businessId: zarqa.id, eventType: 'submitted', fromStatus: null, toStatus: 'pending', performedBy: owner3.id, notes: 'Documents uploaded — awaiting review.', createdAt: daysAgo(2) },
    ],
  })

  // ===== retail orders =====
  const mkRetailOrder = async (opts: {
    business: typeof amman; customer: typeof sara; customerNameOverride?: string; status: string; paymentMethod: string; paymentStatus: string;
    items: { listingId: string; masterIdx: number; price: number; qty: number }[]; shipping: number; createdDaysAgo: number;
    shippedDaysAgo?: number; deliveredDaysAgo?: number; settled?: boolean; notes?: string; orderNumber?: string
  }) => {
    const subtotal = round3(opts.items.reduce((s, i) => s + i.price * i.qty, 0))
    const total = round3(subtotal + opts.shipping)
    const rate = opts.business.commissionRate
    const commission = computeCommission(subtotal, rate)
    const order = await db.retailOrder.create({
      data: {
        orderNumber: opts.orderNumber || generateOrderNumber('R'),
        businessId: opts.business.id, customerId: opts.customer.id,
        customerName: opts.customerNameOverride || opts.customer.fullName,
        customerPhone: opts.customer.phone!, customerEmail: opts.customer.email,
        customerCity: 'Amman', customerAddress: 'Abdoun, Saqr Quraysh St 44',
        status: opts.status, paymentMethod: opts.paymentMethod, paymentStatus: opts.paymentStatus,
        subtotal, shippingCost: opts.shipping, totalAmount: total, commissionRate: rate, commissionAmount: commission,
        notes: opts.notes, shippedAt: opts.shippedDaysAgo ? daysAgo(opts.shippedDaysAgo) : undefined,
        deliveredAt: opts.deliveredDaysAgo ? daysAgo(opts.deliveredDaysAgo) : undefined,
        createdAt: daysAgo(opts.createdDaysAgo),
        items: {
          create: opts.items.map((i) => {
            const m = masters[i.masterIdx]
            return {
              retailListingId: i.listingId, productNameSnapshot: `${m.nameEn} / ${m.nameAr}`,
              skuSnapshot: `SEED-${i.masterIdx}`, quantity: i.qty, unitPrice: i.price, totalPrice: round3(i.price * i.qty),
            }
          }),
        },
      },
    })
    await db.retailCommissionLedger.create({
      data: {
        businessId: opts.business.id, retailOrderId: order.id, orderTotal: subtotal,
        commissionRate: rate, commissionAmount: commission, status: opts.settled ? 'settled' : 'pending',
        periodMonth: new Date(order.createdAt.getFullYear(), order.createdAt.getMonth(), 1),
        createdAt: order.createdAt,
      },
    })
    return order
  }

  await mkRetailOrder({
    business: amman, customer: sara, status: 'delivered', paymentMethod: 'cliq', paymentStatus: 'paid',
    items: [{ listingId: listRecs[amman.id][0].id, masterIdx: 0, price: 89.9, qty: 1 }, { listingId: listRecs[amman.id][6].id, masterIdx: 9, price: 27.5, qty: 2 }],
    shipping: 2, createdDaysAgo: 20, shippedDaysAgo: 18, deliveredDaysAgo: 17, settled: true,
    notes: 'Delivered to the doorman.',
  })
  await mkRetailOrder({
    business: amman, customer: layla, status: 'shipped', paymentMethod: 'cod', paymentStatus: 'pending',
    items: [{ listingId: listRecs[amman.id][5].id, masterIdx: 6, price: 92, qty: 1 }],
    shipping: 3.5, createdDaysAgo: 5, shippedDaysAgo: 1,
  })
  await mkRetailOrder({
    business: irbid, customer: sara, status: 'confirmed', paymentMethod: 'cod', paymentStatus: 'pending',
    items: [{ listingId: listRecs[irbid.id][1].id, masterIdx: 7, price: 110, qty: 1 }],
    shipping: 4, createdDaysAgo: 2,
  })
  await mkRetailOrder({
    business: irbid, customer: layla, status: 'pending', paymentMethod: 'cod', paymentStatus: 'pending',
    items: [{ listingId: listRecs[irbid.id][8].id, masterIdx: 23, price: 62, qty: 1 }],
    shipping: 2, createdDaysAgo: 1,
  })

  // ===== wholesale orders =====
  const mkHistory = (orderId: string, from: string | null, to: string, userId: string, daysA: number, notes?: string) =>
    db.wholesaleOrderStatusHistory.create({
      data: { wholesaleOrderId: orderId, fromStatus: from, toStatus: to, changedById: userId, notes, createdAt: daysAgo(daysA) },
    })

  const w1 = await db.wholesaleOrder.create({
    data: {
      orderNumber: generateOrderNumber('W'), buyerBusinessId: irbid.id, supplierBusinessId: shadid.id,
      status: 'completed', subtotal: 0, shippingCost: 15, totalAmount: 0, paymentStatus: 'paid',
      paymentArrangement: 'CliQ to SHADIDSUP after dispatch', createdById: owner2.id, createdAt: daysAgo(12),
    },
  })
  const w1items: { unitPrice: number; qty: number }[] = []
  for (const [offerIdx, qty] of [[0, 48], [2, 12]] as [number, number][]) {
    const offerRec = offerRecs[shadid.id][offerIdx]
    const m = masters[offerRec.masterIdx]
    const spec = supplierOffers[shadid.id][offerIdx]
    const offer = await db.wholesaleOffer.findUnique({ where: { id: offerRec.id }, include: { priceTiers: true } })!
    const res = resolveWholesalePrice(offer as never, offer!.priceTiers as never, qty)
    if (!res.ok) throw new Error('seed tier resolution failed')
    w1items.push({ unitPrice: res.unitPrice, qty })
    await db.wholesaleOrderItem.create({
      data: {
        wholesaleOrderId: w1.id, wholesaleOfferId: offerRec.id, productNameSnapshot: `${m.nameEn} / ${m.nameAr}`,
        skuSnapshot: spec ? `WS-${spec.masterIdx}-${spec.base}` : undefined, quantity: qty,
        unitPrice: res.unitPrice, appliedTierMinQty: res.appliedTierMinQty, lineTotal: res.lineTotal,
      },
    })
  }
  const w1subtotal = round3(w1items.reduce((s, i) => s + i.unitPrice * i.qty, 0))
  await db.wholesaleOrder.update({ where: { id: w1.id }, data: { subtotal: w1subtotal, totalAmount: round3(w1subtotal + 15), confirmedAt: daysAgo(11), dispatchedAt: daysAgo(8), deliveredAt: daysAgo(7), completedAt: daysAgo(6) } })
  await mkHistory(w1.id, null, 'pending_supplier_confirmation', owner2.id, 12)
  await mkHistory(w1.id, 'pending_supplier_confirmation', 'confirmed', sup1.id, 11, 'All items in stock. Dispatching within 48h.')
  await mkHistory(w1.id, 'confirmed', 'preparing', supMgr.id, 9)
  await mkHistory(w1.id, 'preparing', 'dispatched', supMgr.id, 8, 'Driver: Zaid, truck JT-4482.')
  await mkHistory(w1.id, 'dispatched', 'delivered', sup1.id, 7)
  await mkHistory(w1.id, 'delivered', 'completed', owner2.id, 6, 'Received in full — 48 aviators + 12 Everyday Rect.')
  await db.wholesalePaymentRecord.createMany({
    data: [
      { wholesaleOrderId: w1.id, amount: 1000, paymentMethod: 'cliq', paymentReference: 'CLQ-884120', status: 'partial', recordedByBusinessId: irbid.id, recordedByUserId: owner2.id, recordedAt: daysAgo(10), notes: 'Advance payment (45%)' },
      { wholesaleOrderId: w1.id, amount: round3(w1subtotal + 15 - 1000), paymentMethod: 'cash', paymentReference: 'Receipt #2214', status: 'full', recordedByBusinessId: irbid.id, recordedByUserId: owner2.id, recordedAt: daysAgo(6), notes: 'Balance settled on delivery' },
    ],
  })

  const w2OfferRec = offerRecs[qaddoumi.id][5] // SunRay Summer Cat-Eye
  const w2m = masters[w2OfferRec.masterIdx]
  const w2offer = await db.wholesaleOffer.findUnique({ where: { id: w2OfferRec.id }, include: { priceTiers: true } })!
  const w2res = resolveWholesalePrice(w2offer as never, w2offer!.priceTiers as never, 24)
  if (!w2res.ok) throw new Error('seed w2 resolution failed')
  const w2 = await db.wholesaleOrder.create({
    data: {
      orderNumber: generateOrderNumber('W'), buyerBusinessId: amman.id, supplierBusinessId: qaddoumi.id,
      status: 'pending_supplier_confirmation', subtotal: w2res.lineTotal, totalAmount: w2res.lineTotal,
      paymentStatus: 'unpaid', paymentArrangement: 'Cash on pickup from Zarqa warehouse',
      notes: 'Needed before Eid season — please confirm quickly.', createdById: owner1.id, createdAt: daysAgo(1),
      items: {
        create: [{
          wholesaleOfferId: w2OfferRec.id, productNameSnapshot: `${w2m.nameEn} / ${w2m.nameAr}`,
          quantity: 24, unitPrice: w2res.unitPrice, appliedTierMinQty: w2res.appliedTierMinQty, lineTotal: w2res.lineTotal,
        }],
      },
    },
  })
  await mkHistory(w2.id, null, 'pending_supplier_confirmation', owner1.id, 1)

  // bump sold counts for realism
  await db.retailListing.update({ where: { id: listRecs[amman.id][0].id }, data: { soldCount: 23 } })
  await db.retailListing.update({ where: { id: listRecs[amman.id][6].id }, data: { soldCount: 41 } })
  await db.retailListing.update({ where: { id: listRecs[irbid.id][1].id }, data: { soldCount: 17 } })

  // ===== audit logs =====
  await db.auditLog.createMany({
    data: [
      { actorUserId: admin.id, action: 'business.verified', entityType: 'Business', entityId: amman.id, newValues: JSON.stringify({ verificationStatus: 'approved' }) as unknown as object, createdAt: daysAgo(45) },
      { actorUserId: admin.id, action: 'business.verified', entityType: 'Business', entityId: irbid.id, newValues: JSON.stringify({ verificationStatus: 'approved' }) as unknown as object, createdAt: daysAgo(20) },
      { actorUserId: admin.id, action: 'commission.updated', entityType: 'Business', entityId: amman.id, oldValues: JSON.stringify({ commissionRate: 5 }) as unknown as object, newValues: JSON.stringify({ commissionRate: 6 }) as unknown as object, createdAt: daysAgo(30) },
      { actorUserId: owner2.id, actorBusinessId: irbid.id, action: 'wholesale_order.created', entityType: 'WholesaleOrder', entityId: w1.id, newValues: JSON.stringify({ orderNumber: w1.orderNumber }) as unknown as object, createdAt: daysAgo(12) },
      { actorUserId: sup1.id, actorBusinessId: shadid.id, action: 'wholesale_order.confirmed', entityType: 'WholesaleOrder', entityId: w1.id, createdAt: daysAgo(11) },
    ],
  })

  const counts = {
    users: await db.user.count(), businesses: await db.business.count(), masters: await db.productMaster.count(),
    listings: await db.retailListing.count(), offers: await db.wholesaleOffer.count(),
    retailOrders: await db.retailOrder.count(), wholesaleOrders: await db.wholesaleOrder.count(), reviews: await db.review.count(),
  }
  console.log('Seed complete:', counts)
}

// CLI entry: bun prisma/seed.ts  (also used via `bun run db:seed`)
if (import.meta.main) {
  const client = new PrismaClient()
  seedDemoData(client)
    .catch((e) => { console.error(e); process.exit(1) })
    .finally(() => client.$disconnect())
}
