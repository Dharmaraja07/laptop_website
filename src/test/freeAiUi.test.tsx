import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { DEFAULT_WEBSITE_SETTINGS } from '@/data/cmsSeed';
import { AuthProvider } from '@/features/auth/AuthContext';
import { CompareProvider } from '@/hooks/useCompare';
import { ThemeProvider } from '@/hooks/useTheme';
import { ToastProvider } from '@/hooks/useToast';
import { AppRoutes } from '@/routes/AppRouter';

const { mockProducts } = vi.hoisted(() => ({
  mockProducts: [
    {
      id: 'prod-thinkpad',
      sku: 'ST-LTP-E14',
      slug: 'lenovo-thinkpad-e14',
      categoryId: 'cat-1',
      categorySlug: 'laptops',
      brandId: 'brand-1',
      brandName: 'Lenovo',
      name: { en: 'Lenovo ThinkPad E14 Coding Laptop', ta: 'லெனோவா ThinkPad E14' },
      shortDescription: { en: '16GB RAM 512GB NVMe SSD', ta: '16GB RAM' },
      description: { en: 'Business coding laptop', ta: 'கோடிங் லேப்டாப்' },
      specifications: { Processor: 'Intel Core i5', Memory: '16GB DDR5' },
      basePrice: 54900,
      taxRate: 18,
      warrantyMonths: 12,
      stockQuantity: 5,
      reorderLevel: 2,
      isSerialized: true,
      isFeatured: true,
      isOffer: false,
      images: [],
    },
    {
      id: 'prod-epson',
      sku: 'ST-PRT-L6490',
      slug: 'epson-ecotank-l6490',
      categoryId: 'cat-2',
      categorySlug: 'printers',
      brandId: 'brand-2',
      brandName: 'Epson',
      name: { en: 'Epson EcoTank L6490 Printer', ta: 'எப்சன் பிரிண்டர்' },
      shortDescription: { en: 'Duplex Wi-Fi printer', ta: 'பிரிண்டர்' },
      description: { en: 'Office printer', ta: 'பிரிண்டர்' },
      specifications: { Connectivity: 'Wi-Fi' },
      basePrice: 28900,
      taxRate: 18,
      warrantyMonths: 12,
      stockQuantity: 4,
      reorderLevel: 2,
      isSerialized: true,
      isFeatured: true,
      isOffer: true,
      images: [],
    },
  ],
}));

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: false,
  supabase: null,
  requireSupabase: vi.fn(),
}));

vi.mock('@/repositories/authRepository', () => ({
  authRepository: {
    getCurrentSessionProfile: vi.fn().mockResolvedValue(null),
    onAuthChange: vi.fn(() => () => {}),
    signIn: vi.fn(),
    registerCustomer: vi.fn(),
    requestPasswordReset: vi.fn(),
    updatePassword: vi.fn(),
    signOut: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/repositories/adminRepository', () => ({
  adminRepository: {
    getRolePermissionsOverridesSync: vi.fn(() => ({})),
    fetchRolePermissionsMatrix: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/repositories/publicRepository', () => ({
  publicRepository: {
    getWebsiteSettings: vi.fn().mockResolvedValue(DEFAULT_WEBSITE_SETTINGS),
    getBanners: vi.fn().mockResolvedValue([]),
    getProductCategories: vi.fn().mockResolvedValue([
      {
        id: 'cat-1',
        slug: 'laptops',
        name: { en: 'Laptops', ta: 'லேப்டாப்' },
        description: { en: '', ta: '' },
        icon: 'laptop',
        sortOrder: 1,
      },
      {
        id: 'cat-2',
        slug: 'printers',
        name: { en: 'Printers', ta: 'பிரிண்டர்கள்' },
        description: { en: '', ta: '' },
        icon: 'printer',
        sortOrder: 2,
      },
    ]),
    getBrands: vi.fn().mockResolvedValue([
      { id: 'brand-1', slug: 'lenovo', name: 'Lenovo' },
      { id: 'brand-2', slug: 'epson', name: 'Epson' },
    ]),
    getProducts: vi.fn().mockResolvedValue(mockProducts),
    getServices: vi.fn().mockResolvedValue([
      {
        id: 'srv-1',
        slug: 'motherboard-chip-repair',
        name: { en: 'Motherboard Chip-Level Repair', ta: 'மதர்போர்டு பழுது' },
        description: { en: 'Liquid spill & BGA repair', ta: 'பழுது' },
        deviceType: 'laptop',
        imageUrl: 'motherboard',
        priceMin: 1499,
        priceMax: 5500,
        estimatedDuration: { en: '48 hrs', ta: '48 மணி' },
        warrantyDays: 90,
        isAvailable: true,
        highlights: [],
      },
    ]),
    getTestimonials: vi.fn().mockResolvedValue([]),
    getFaqs: vi.fn().mockResolvedValue([
      {
        id: 'faq-1',
        category: 'warranty',
        question: { en: 'How long is repair warranty valid?', ta: 'உத்தரவாதம்?' },
        answer: {
          en: 'All repairs include 90 to 180 days warranty on replaced parts.',
          ta: '90 முதல் 180 நாட்கள் உத்தரவாதம்.',
        },
      },
    ]),
  },
}));

function renderAt(route: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <CompareProvider>
              <MemoryRouter initialEntries={[route]}>
                <AppRoutes />
              </MemoryRouter>
            </CompareProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('Free AI Storefront UI Flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('opens floating AI widget on homepage and runs repair triage', async () => {
    const user = userEvent.setup();
    renderAt('/');

    const trigger = await screen.findByRole('button', { name: /Ask AI \(Free\)/i });
    await user.click(trigger);

    await user.click(screen.getByRole('button', { name: /^Repair$/i }));
    const input = screen.getByLabelText(/Ask SMARTTECH AI query/i);
    await user.type(input, 'Water spilled on laptop keyboard');
    await user.click(screen.getByRole('button', { name: /Ask Assistant/i }));

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/Priority assessment: URGENT/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /Book Service/i })).toHaveAttribute(
      'href',
      expect.stringContaining('/book-service?device=laptop&service=motherboard-chip-repair')
    );
  });

  it('filters products via AI Hardware Finder on /products', async () => {
    const user = userEvent.setup();
    renderAt('/products');

    const preset = await screen.findByRole('button', { name: /Coding laptop under ₹60k/i });
    await user.click(preset);

    expect(await screen.findByText(/Found 1 matching hardware option/i)).toBeInTheDocument();
    expect(screen.queryByText(/Epson EcoTank L6490 Printer/i)).not.toBeInTheDocument();
  });

  it('pre-diagnoses repair symptoms on /book-service and detects tickets on /faq', async () => {
    const user = userEvent.setup();
    const bookView = renderAt('/book-service');

    await user.type(
      await bookView.findByLabelText(/Reported Issue/i),
      'Water spilled on keyboard and no power'
    );
    await user.click(bookView.getByRole('button', { name: /Pre-Diagnose \(Free AI\)/i }));

    expect(await bookView.findByText(/Priority assessment: URGENT/i)).toBeInTheDocument();
    bookView.unmount();

    const faqView = renderAt('/faq');
    const faqInput = await faqView.findByLabelText(/Ask SMARTTECH Help Assistant/i);
    await user.type(faqInput, 'Where is my ticket SRV-2026-000042?');
    await user.click(faqView.getByRole('button', { name: /Ask Assistant/i }));

    expect(
      await faqView.findByRole('link', { name: /Track SRV-2026-000042/i })
    ).toBeInTheDocument();
  });
});
