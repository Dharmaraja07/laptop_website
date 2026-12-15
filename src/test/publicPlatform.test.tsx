import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { DEFAULT_WEBSITE_SETTINGS, SERVICE_WORKFLOW_STEPS } from '@/data/cmsSeed';
import { AuthProvider } from '@/features/auth/AuthContext';
import { CompareProvider } from '@/hooks/useCompare';
import { ThemeProvider } from '@/hooks/useTheme';
import { ToastProvider } from '@/hooks/useToast';
import { AppRoutes } from '@/routes/AppRouter';

const { mockProducts } = vi.hoisted(() => ({
  mockProducts: [
    {
      id: 'prod-thinkpad',
      sku: 'ST-LTP-X1C12',
      slug: 'lenovo-thinkpad-x1-carbon-gen12',
      categoryId: 'cat-1',
      categorySlug: 'laptops',
      brandId: 'brand-1',
      brandName: 'Lenovo',
      name: { en: 'Lenovo ThinkPad X1 Carbon Gen 12', ta: 'லெனோவா ThinkPad X1 Carbon Gen 12' },
      shortDescription: { en: 'Enterprise ultrabook', ta: 'நிறுவன லேப்டாப்' },
      description: { en: 'Lightweight flagship laptop', ta: 'நிறுவன லேப்டாப்' },
      specifications: { Processor: 'Intel Core Ultra 7', Memory: '32GB LPDDR5x' },
      basePrice: 158900,
      taxRate: 18,
      warrantyMonths: 36,
      stockQuantity: 6,
      reorderLevel: 2,
      isSerialized: true,
      isFeatured: true,
      isOffer: false,
      images: [],
      variants: [
        {
          id: 'var-1',
          sku: 'ST-LTP-X1C12-2TB',
          variantName: '32GB RAM / 2TB SSD',
          attributes: { storage: '2TB' },
          priceOverride: 174900,
          stockQuantity: 3,
        },
      ],
    },
    {
      id: 'prod-epson',
      sku: 'ST-PRT-L6490',
      slug: 'epson-ecotank-l6490',
      categoryId: 'cat-2',
      categorySlug: 'printers',
      brandId: 'brand-2',
      brandName: 'Epson',
      name: { en: 'Epson EcoTank L6490', ta: 'எப்சன் EcoTank L6490' },
      shortDescription: { en: 'All-in-one printer', ta: 'பிரிண்டர்' },
      description: { en: 'Duplex Wi-Fi printer', ta: 'பிரிண்டர்' },
      specifications: {},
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
    getBanners: vi.fn().mockResolvedValue([
      {
        id: 'b1',
        placement: 'hero',
        title: {
          en: 'Precision Computing Hardware. Certified Repair Excellence.',
          ta: 'துல்லியமான கணினி வன்பொருள். சான்றளிக்கப்பட்ட பழுது சேவை.',
        },
        subtitle: {
          en: 'Enterprise hardware and chip-level service.',
          ta: 'நிறுவன வன்பொருள் மற்றும் பழுது சேவை.',
        },
        ctaLabel: { en: 'Explore Hardware', ta: 'பொருட்களைப் பார்க்க' },
        ctaHref: '/products',
        sortOrder: 1,
      },
    ]),
    getProductCategories: vi.fn().mockResolvedValue([
      { id: 'cat-1', slug: 'laptops', name: { en: 'Laptops', ta: 'லேப்டாப்' }, description: { en: '', ta: '' }, icon: 'laptop', sortOrder: 1 },
      { id: 'cat-2', slug: 'printers', name: { en: 'Printers', ta: 'பிரிண்டர்கள்' }, description: { en: '', ta: '' }, icon: 'printer', sortOrder: 2 },
    ]),
    getBrands: vi.fn().mockResolvedValue([
      { id: 'brand-1', slug: 'lenovo', name: 'Lenovo' },
      { id: 'brand-2', slug: 'epson', name: 'Epson' },
    ]),
    getProducts: vi.fn().mockResolvedValue(mockProducts),
    getProductBySlug: vi.fn(async (slug: string) => mockProducts.find((p) => p.slug === slug) ?? null),
    getServices: vi.fn().mockResolvedValue([
      {
        id: 'srv-1',
        slug: 'laptop-repair',
        name: { en: 'Laptop Repair', ta: 'லேப்டாப் பழுது' },
        description: { en: 'Chip-level laptop repair', ta: 'லேப்டாப் பழுது' },
        deviceType: 'laptop',
        imageUrl: 'laptop-repair',
        priceMin: 499,
        estimatedDuration: { en: '24 hrs', ta: '24 மணி' },
        warrantyDays: 90,
        isAvailable: true,
        highlights: [],
      },
      {
        id: 'srv-2',
        slug: 'motherboard-repair',
        name: { en: 'Motherboard Repair', ta: 'மதர்போர்டு பழுது' },
        description: { en: 'BGA rework', ta: 'மதர்போர்டு பழுது' },
        deviceType: 'laptop',
        imageUrl: 'motherboard',
        priceMin: 1499,
        estimatedDuration: { en: '48 hrs', ta: '48 மணி' },
        warrantyDays: 90,
        isAvailable: true,
        highlights: [],
      },
    ]),
    getTestimonials: vi.fn().mockResolvedValue([]),
    getFaqs: vi.fn().mockResolvedValue([]),
    getProductReviews: vi.fn().mockResolvedValue([]),
    createServiceBooking: vi.fn().mockResolvedValue({
      ticketNumber: 'SRV-2026-000042',
      trackingToken: '9K3M2P',
      savedOffline: false,
    }),
    trackServiceTicket: vi.fn(async (ticket: string, verif: string) =>
      ticket === 'SRV-2026-000042' && verif === '9K3M2P'
        ? {
            ticketNumber: 'SRV-2026-000042',
            trackingToken: '9K3M2P',
            device: { category: 'laptop', brand: 'Lenovo', model: 'ThinkPad X1 Carbon Gen 11' },
            status: SERVICE_WORKFLOW_STEPS[8],
            reportedIssue: 'USB-C charging failure',
            createdAt: '2026-12-10T10:00:00Z',
            updatedAt: '2026-12-10T12:00:00Z',
            history: [],
          }
        : null
    ),
    trackCustomerOrder: vi.fn(async (ord: string, last4: string) =>
      ord === 'ORD-2026-000101' && last4 === '2510'
        ? {
            orderNumber: 'ORD-2026-000101',
            status: 'confirmed',
            fulfillmentType: 'pickup',
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            totalAmount: 28900,
            paidAmount: 0,
            createdAt: '2026-12-10T10:00:00Z',
            items: [{ productName: 'Epson EcoTank L6490', sku: 'ST-PRT-L6490', quantity: 1, lineTotal: 28900 }],
            history: [{ toStatus: 'pending', createdAt: '2026-12-10T10:00:00Z' }],
          }
        : null
    ),
  },
}));

function renderAtRoute(initialRoute: string) {
  const testQueryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={testQueryClient}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <CompareProvider>
              <MemoryRouter initialEntries={[initialRoute]}>
                <AppRoutes />
              </MemoryRouter>
            </CompareProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('SMARTTECH Public Storefront & Tracking', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders homepage hero, divisions, and featured products', async () => {
    renderAtRoute('/');

    expect(
      await screen.findByText(
        /Precision Computing Hardware\. Certified Repair Excellence\./i,
        {},
        { timeout: 5000 }
      )
    ).toBeInTheDocument();
    expect(screen.getByText(/Hardware Sales Divisions/i)).toBeInTheDocument();
    expect(screen.getByText(/Certified Repair & Service Lab/i)).toBeInTheDocument();
    const thinkpadCards = await screen.findAllByText(/Lenovo ThinkPad X1 Carbon Gen 12/i);
    expect(thinkpadCards.length).toBeGreaterThan(0);
  });

  it('switches language between English and Tamil dynamically', async () => {
    const user = userEvent.setup();
    renderAtRoute('/');

    const langBtn = await screen.findByRole('button', {
      name: /Switch language between English and Tamil/i,
    });
    await user.click(langBtn);

    expect(
      await screen.findByText(/துல்லியமான கணினி வன்பொருள்\. சான்றளிக்கப்பட்ட பழுது சேவை\./i)
    ).toBeInTheDocument();

    await user.click(langBtn);
    expect(
      await screen.findByText(/Precision Computing Hardware\. Certified Repair Excellence\./i)
    ).toBeInTheDocument();
  });

  it('filters products by search query and renders product detail with variants', async () => {
    const user = userEvent.setup();
    const productsView = renderAtRoute('/products');

    const searchInput = await productsView.findByLabelText(
      /Search products by name, SKU, or brand/i
    );
    await user.type(searchInput, 'EcoTank');

    expect(await productsView.findByText(/Epson EcoTank L6490/i)).toBeInTheDocument();
    expect(productsView.queryByText(/Lenovo ThinkPad X1 Carbon Gen 12/i)).not.toBeInTheDocument();
    productsView.unmount();

    const detail = renderAtRoute('/products/lenovo-thinkpad-x1-carbon-gen12');
    expect(
      await detail.findByRole('heading', { name: /Lenovo ThinkPad X1 Carbon Gen 12/i })
    ).toBeInTheDocument();
    await user.click(detail.getByRole('button', { name: /32GB RAM \/ 2TB SSD/i }));
    expect(detail.getByText(/ST-LTP-X1C12-2TB/i)).toBeInTheDocument();
  });

  it('creates a service booking ticket and performs token-verified repair and order lookups without demo buttons', async () => {
    const user = userEvent.setup();
    const bookingView = renderAtRoute('/book-service');

    await user.type(await bookingView.findByLabelText(/Full Name/i), 'Priya Raman');
    await user.type(bookingView.getByLabelText(/Phone Number/i), '+91 98400 55432');
    await user.type(bookingView.getByLabelText(/Device Brand/i), 'HP');
    await user.type(bookingView.getByLabelText(/Model Name \/ Number/i), 'EliteBook 840 G10');
    await user.type(
      bookingView.getByLabelText(/Reported Issue/i),
      'Battery drains rapidly and USB-C port is loose.'
    );
    await user.click(bookingView.getByRole('button', { name: /Submit/i }));
    expect(
      await bookingView.findByRole('heading', { name: /Service Ticket Created Successfully/i })
    ).toBeInTheDocument();
    bookingView.unmount();

    const trackView = renderAtRoute('/track-repair');
    expect(trackView.queryByRole('button', { name: /Load Demo Ticket/i })).not.toBeInTheDocument();
    await user.type(await trackView.findByLabelText(/Service Ticket Number/i), 'SRV-2026-000042');
    await user.type(trackView.getByLabelText(/Verification Token/i), '9K3M2P');
    await user.click(trackView.getByRole('button', { name: /Track Repair Status/i }));
    await waitFor(() => {
      expect(trackView.getByText(/Lenovo ThinkPad X1 Carbon Gen 11/i)).toBeInTheDocument();
    });
    trackView.unmount();

    const orderView = renderAtRoute('/track-order');
    await user.type(await orderView.findByLabelText(/Order Number/i), 'ORD-2026-000101');
    await user.type(orderView.getByLabelText(/Last 4 Phone Digits/i), '2510');
    await user.click(orderView.getByRole('button', { name: /Track Order/i }));
    expect(await orderView.findByText(/Epson EcoTank L6490/i)).toBeInTheDocument();
  });

  it('renders Services, About, Contact, FAQ, Privacy, Terms, and Portal routes cleanly', async () => {
    const routes: Array<{ path: string; text: RegExp }> = [
      { path: '/services', text: /IT Repair & Technical Services/i },
      { path: '/about', text: /About SMARTTECH/i },
      { path: '/contact', text: /Contact Our Store & Service Lab/i },
      { path: '/faq', text: /Frequently Asked Questions/i },
      { path: '/privacy-policy', text: /Privacy Policy/i },
      { path: '/terms', text: /Terms & Conditions/i },
      { path: '/portal', text: /SMARTTECH Role-Based Portals/i },
    ];

    for (const route of routes) {
      const { unmount } = renderAtRoute(route.path);
      expect(await screen.findByRole('heading', { name: route.text })).toBeInTheDocument();
      unmount();
    }
  });
});
