import { describe, expect, it } from 'vitest';
import {
  redactPii,
  runLocalFaqHelper,
  runLocalProductFinder,
  runLocalRepairTriage,
  runLocalTechnicianCopilot,
} from '@/services/aiService';
import type { Brand, FaqItem, Product, ProductCategory, ServiceCategory } from '@/types/domain';

const sampleCategories: ProductCategory[] = [
  {
    id: 'cat-laptops',
    slug: 'laptops',
    name: { en: 'Laptops', ta: 'லேப்டாப்' },
    description: { en: '', ta: '' },
    icon: 'laptop',
    sortOrder: 1,
  },
  {
    id: 'cat-printers',
    slug: 'printers',
    name: { en: 'Printers', ta: 'பிரிண்டர்கள்' },
    description: { en: '', ta: '' },
    icon: 'printer',
    sortOrder: 2,
  },
];

const sampleBrands: Brand[] = [
  { id: 'b-lenovo', slug: 'lenovo', name: 'Lenovo' },
  { id: 'b-epson', slug: 'epson', name: 'Epson' },
];

const sampleProducts: Product[] = [
  {
    id: 'p1',
    sku: 'ST-LTP-01',
    slug: 'lenovo-thinkpad-16gb',
    categoryId: 'cat-laptops',
    categorySlug: 'laptops',
    brandId: 'b-lenovo',
    brandName: 'Lenovo',
    name: { en: 'Lenovo ThinkPad E14 Coding Laptop', ta: 'லெனோவா ThinkPad E14' },
    shortDescription: { en: '16GB RAM 512GB NVMe SSD', ta: '16GB RAM' },
    description: { en: 'Enterprise coding laptop', ta: 'கோடிங் லேப்டாப்' },
    specifications: { RAM: '16GB DDR5', Storage: '512GB NVMe SSD', CPU: 'Core i5' },
    basePrice: 54900,
    taxRate: 18,
    warrantyMonths: 12,
    stockQuantity: 5,
    reorderLevel: 2,
    isSerialized: true,
    isFeatured: true,
    images: [],
  },
  {
    id: 'p2',
    sku: 'ST-PRT-01',
    slug: 'epson-ecotank-l6490',
    categoryId: 'cat-printers',
    categorySlug: 'printers',
    brandId: 'b-epson',
    brandName: 'Epson',
    name: { en: 'Epson EcoTank L6490 Printer', ta: 'எப்சன் பிரிண்டர்' },
    shortDescription: { en: 'Duplex Wi-Fi EcoTank printer', ta: 'பிரிண்டர்' },
    description: { en: 'High-yield office printer', ta: 'பிரிண்டர்' },
    specifications: { Type: 'Ink Tank', Connectivity: 'Wi-Fi Duplex' },
    basePrice: 28900,
    taxRate: 18,
    warrantyMonths: 12,
    stockQuantity: 4,
    reorderLevel: 1,
    isSerialized: true,
    isFeatured: false,
    isOffer: true,
    images: [],
  },
];

const sampleServices: ServiceCategory[] = [
  {
    id: 's1',
    slug: 'motherboard-chip-repair',
    name: { en: 'Motherboard Chip-Level Repair', ta: 'மதர்போர்டு பழுது' },
    description: { en: 'Liquid spill & BGA repair', ta: 'மதர்போர்டு' },
    deviceType: 'laptop',
    imageUrl: '',
    priceMin: 1499,
    priceMax: 5500,
    estimatedDuration: { en: '48 hrs', ta: '48 மணி' },
    warrantyDays: 90,
    isAvailable: true,
    highlights: [],
  },
  {
    id: 's2',
    slug: 'laptop-battery-replacement',
    name: { en: 'Laptop Battery & Charging Repair', ta: 'பேட்டரி மாற்றம்' },
    description: { en: 'Battery & USB-C port service', ta: 'பேட்டரி' },
    deviceType: 'laptop',
    imageUrl: '',
    priceMin: 1200,
    priceMax: 4500,
    estimatedDuration: { en: '24 hrs', ta: '24 மணி' },
    warrantyDays: 180,
    isAvailable: true,
    highlights: [],
  },
];

const sampleFaqs: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'warranty',
    question: { en: 'How long is repair warranty valid?', ta: 'பழுது உத்தரவாதம் எவ்வளவு காலம்?' },
    answer: {
      en: 'Repairs carry 90 to 180 days warranty on replaced spare parts.',
      ta: 'மாற்றப்பட்ட உதிரி பாகங்களுக்கு 90 முதல் 180 நாட்கள் உத்தரவாதம் உண்டு.',
    },
  },
];

describe('Free Zero-Cost AI Assistant Engine', () => {
  it('redacts emails, phone numbers, and GSTINs while preserving ticket IDs', () => {
    const raw = 'Check SRV-2026-000042, call +91 98400 12345 or email raj@example.com GSTIN 33AABCU9603R1ZM';
    const cleaned = redactPii(raw);
    expect(cleaned).toContain('SRV-2026-000042');
    expect(cleaned).not.toContain('98400');
    expect(cleaned).not.toContain('raj@example.com');
    expect(cleaned).not.toContain('33AABCU9603R1ZM');
    expect(cleaned).toContain('[phone]');
    expect(cleaned).toContain('[email]');
    expect(cleaned).toContain('[gstin]');
  });

  it('parses natural-language hardware queries and price caps locally at zero cost', () => {
    const codingLaptop = runLocalProductFinder(
      'Need coding laptop under 60k with 16GB RAM',
      sampleProducts,
      sampleCategories,
      sampleBrands,
      'en'
    );
    expect(codingLaptop.provider).toBe('local-zero-cost');
    expect(codingLaptop.filters.categorySlug).toBe('laptops');
    expect(codingLaptop.filters.maxPrice).toBe(60000);
    expect(codingLaptop.recommendedProducts[0]?.slug).toBe('lenovo-thinkpad-16gb');

    const printerDeal = runLocalProductFinder(
      'Epson printer offer under 30k',
      sampleProducts,
      sampleCategories,
      sampleBrands,
      'en'
    );
    expect(printerDeal.filters.brand).toBe('epson');
    expect(printerDeal.filters.offersOnly).toBe(true);
    expect(printerDeal.recommendedProducts[0]?.slug).toBe('epson-ecotank-l6490');
  });

  it('triages urgent liquid spills and battery faults into matching service categories', () => {
    const spill = runLocalRepairTriage(
      'Coffee spilled on keyboard and laptop stopped turning on',
      { category: 'laptop', brand: 'Lenovo', model: 'ThinkPad' },
      sampleServices,
      'en'
    );
    expect(spill.urgency).toBe('urgent');
    expect(spill.suggestedServiceSlug).toBe('motherboard-chip-repair');

    const batteryTa = runLocalRepairTriage(
      'பேட்டரி சார்ஜ் ஆகவில்லை',
      { category: 'laptop' },
      sampleServices,
      'ta'
    );
    expect(batteryTa.suggestedServiceSlug).toBe('laptop-battery-replacement');
    expect(batteryTa.probableCauses.length).toBeGreaterThan(0);
  });

  it('detects ticket numbers and answers FAQ queries without API calls', () => {
    const ticketRes = runLocalFaqHelper('Check status for SRV-2026-000042', sampleFaqs, 'en');
    expect(ticketRes.detectedTicketNumber).toBe('SRV-2026-000042');

    const faqRes = runLocalFaqHelper('What is the repair warranty duration?', sampleFaqs, 'en');
    expect(faqRes.matchedFaqs[0]?.id).toBe('faq-1');
    expect(faqRes.answer).toContain('90 to 180 days');
  });

  it('generates technician diagnostic checklist and matches spare parts inventory', () => {
    const copilot = runLocalTechnicianCopilot(
      { category: 'laptop', brand: 'HP', model: 'EliteBook 840' },
      'Battery swollen and not charging via USB-C',
      [
        { name: 'HP Original 3-Cell Battery', sku: 'SP-BAT-HP840' },
        { name: '24-inch IPS Panel', sku: 'SP-MON-24' },
      ],
      'en'
    );
    expect(copilot.checklist.length).toBeGreaterThanOrEqual(3);
    expect(copilot.suggestedParts).toContain('HP Original 3-Cell Battery (SP-BAT-HP840)');
  });
});
