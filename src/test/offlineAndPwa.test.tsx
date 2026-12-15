import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { DEFAULT_WEBSITE_SETTINGS } from '@/data/cmsSeed';
import { AuthProvider } from '@/features/auth/AuthContext';
import { CompareProvider } from '@/hooks/useCompare';
import { ThemeProvider } from '@/hooks/useTheme';
import { ToastProvider } from '@/hooks/useToast';
import { offlineDb } from '@/lib/offlineDb';
import { syncQueueService } from '@/lib/syncQueue';
import { AppRoutes } from '@/routes/AppRouter';
import type { UserProfile } from '@/types/auth';

const { mockInventoryRepo, mockPosRepo, mockServiceCenterRepo } = vi.hoisted(() => ({
  mockInventoryRepo: {
    listInventory: vi.fn().mockResolvedValue([
      {
        id: 'inv-1',
        productId: 'prod-dock',
        sku: 'ST-ACC-DOCK',
        productName: 'USB-C 11-in-1 Dock',
        categorySlug: 'accessories',
        brandName: 'Anker',
        warehouseLocation: 'Main Store',
        quantityOnHand: 2,
        quantityReserved: 0,
        reorderLevel: 3,
        costPrice: 3000,
        sellingPrice: 4490,
        taxRate: 18,
        isSerialized: false,
        warrantyMonths: 12,
      },
    ]),
  },
  mockPosRepo: {
    completeSale: vi.fn(),
  },
  mockServiceCenterRepo: {
    createTicket: vi.fn().mockResolvedValue({
      ticketNumber: 'SRV-2026-000099',
      trackingToken: 'XYZ789',
      savedOffline: false,
    }),
  },
}));

vi.mock('@/repositories/inventoryRepository', () => ({ inventoryRepository: mockInventoryRepo }));
vi.mock('@/repositories/posRepository', () => ({ posRepository: mockPosRepo }));
vi.mock('@/repositories/serviceCenterRepository', () => ({
  serviceCenterRepository: mockServiceCenterRepo,
}));
vi.mock('@/repositories/authRepository', () => ({
  authRepository: {
    getCurrentSessionProfile: vi.fn().mockResolvedValue(null),
    onAuthChange: vi.fn(() => () => {}),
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
    getProductCategories: vi.fn().mockResolvedValue([]),
    getBrands: vi.fn().mockResolvedValue([]),
    getProducts: vi.fn().mockResolvedValue([]),
    getServices: vi.fn().mockResolvedValue([]),
    getTestimonials: vi.fn().mockResolvedValue([]),
    getFaqs: vi.fn().mockResolvedValue([]),
  },
}));

function renderApp(initialRoute: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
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

describe('Offline Drafts, IndexedDB Sync Queue, Conflict Handling & Accessibility', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    vi.clearAllMocks();
    const existing = await offlineDb.listSyncItems();
    for (const item of existing) {
      await offlineDb.deleteSyncItem(item.id);
    }
  });

  it('persists, loads, and clears sensitive user drafts on sign-out', async () => {
    const saved = await offlineDb.saveDraft('service_intake', 'user-123', {
      customerName: 'Offline Draft User',
      reportedIssue: 'No power',
    });
    expect(saved.key).toBe('service_intake:user-123');

    const loaded = await offlineDb.loadDraft<{ customerName: string }>('service_intake', 'user-123');
    expect(loaded?.payload.customerName).toBe('Offline Draft User');

    await offlineDb.clearDraftsForOwner('user-123');
    const afterClear = await offlineDb.loadDraft('service_intake', 'user-123');
    expect(afterClear).toBeNull();
  });

  it('queues offline service intake and synchronizes idempotently when online', async () => {
    await syncQueueService.enqueueServiceIntake(
      {
        customerName: 'Anandhi V',
        customerPhone: '+91 98400 77889',
        customerEmail: 'anandhi@example.com',
        deviceCategory: 'laptop',
        deviceBrand: 'Dell',
        deviceModel: 'Inspiron 16',
        reportedIssue: 'Keyboard backlight flickers intermittently.',
      },
      'guest'
    );

    const res = await syncQueueService.processQueue();
    expect(res.syncedCount).toBe(1);
    expect(res.conflictCount).toBe(0);
    expect(mockServiceCenterRepo.createTicket).toHaveBeenCalledTimes(1);

    const secondRun = await syncQueueService.processQueue();
    expect(secondRun.syncedCount).toBe(0);
    expect(mockServiceCenterRepo.createTicket).toHaveBeenCalledTimes(1);
  });

  it('detects stock conflicts on offline POS drafts without overwriting server stock', async () => {
    const salesUser: UserProfile = {
      id: 'sales-1',
      role: 'sales_staff',
      roleName: 'Sales Staff',
      fullName: 'Divya Krishnan',
      email: 'sales@smarttech.in',
      phone: '+91 98400 10005',
      preferredLocale: 'en',
      isActive: true,
    };

    const queued = await syncQueueService.enqueuePosSale(
      {
        billingName: 'Offline Conflict Buyer',
        items: [
          {
            productId: 'prod-dock',
            sku: 'ST-ACC-DOCK',
            productName: 'USB-C 11-in-1 Dock',
            unitPrice: 4490,
            taxRate: 18,
            quantity: 5,
            discountAmount: 0,
            isSerialized: false,
            selectedSerials: [],
            maxStock: 5,
          },
        ],
        payments: [{ method: 'cash', amount: 26491 }],
        cartDiscount: 0,
      },
      salesUser
    );

    const res = await syncQueueService.processQueue(salesUser);
    expect(res.conflictCount).toBe(1);
    expect(res.syncedCount).toBe(0);
    expect(mockPosRepo.completeSale).not.toHaveBeenCalled();

    const queueItems = await offlineDb.listSyncItems();
    const conflictItem = queueItems.find((q) => q.id === queued.id);
    expect(conflictItem?.status).toBe('conflict');
    expect(conflictItem?.conflictDetails).toMatch(/Inventory changed while offline/i);

    await syncQueueService.resolveConflictByDiscarding(queued.id);
    expect((await offlineDb.listSyncItems()).some((q) => q.id === queued.id)).toBe(false);
  });

  it('renders accessibility skip link and Offline Sync Center modal', async () => {
    const user = userEvent.setup();
    renderApp('/');

    expect(
      await screen.findByText(/Skip to main content/i, {}, { timeout: 5000 })
    ).toBeInTheDocument();

    const syncBtn = screen.getByRole('button', { name: /Open Offline Sync Center/i });
    await user.click(syncBtn);

    expect(
      await screen.findByText(/Offline Sync Queue & Conflict Center/i)
    ).toBeInTheDocument();
  });
});
