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
import { AppRoutes } from '@/routes/AppRouter';
import type { UserProfile } from '@/types/auth';

const { authState, mockAuthRepo, mockCustomerRepo } = vi.hoisted(() => {
  const state: { currentUser: UserProfile | null } = { currentUser: null };
  return {
    authState: state,
    mockAuthRepo: {
      getCurrentSessionProfile: vi.fn(async () => state.currentUser),
      onAuthChange: vi.fn(() => () => {}),
      signIn: vi.fn(async () => state.currentUser!),
      registerCustomer: vi.fn(async (input: { fullName: string; email: string; phone: string }) => {
        const profile: UserProfile = {
          id: 'cust-user-new',
          role: 'customer',
          roleName: 'Customer',
          fullName: input.fullName,
          email: input.email,
          phone: input.phone,
          preferredLocale: 'en',
          isActive: true,
          customerId: 'cust-new',
          customerCode: 'CUST-2026-000100',
        };
        state.currentUser = profile;
        return { profile, requiresEmailConfirmation: false };
      }),
      requestPasswordReset: vi.fn(),
      updatePassword: vi.fn(),
      signOut: vi.fn(async () => {
        state.currentUser = null;
      }),
    },
    mockCustomerRepo: {
      getCustomerProfile: vi.fn(async (u: UserProfile) => ({
        id: u.customerId || 'cust-1',
        profileId: u.id,
        customerCode: u.customerCode || 'CUST-2026-000100',
        fullName: u.fullName,
        email: u.email,
        phone: u.phone || '',
      })),
      getAddresses: vi.fn().mockResolvedValue([]),
      getDevices: vi.fn().mockResolvedValue([]),
      getServiceHistory: vi.fn().mockResolvedValue([]),
      getInvoices: vi.fn().mockResolvedValue([]),
      getSupportRequests: vi.fn().mockResolvedValue([]),
      getWishlistIds: vi.fn().mockResolvedValue([]),
      registerDevice: vi.fn(async (_u: UserProfile, input: { deviceCategory: string; brand: string; model: string; serialNumber?: string }) => ({
        id: 'dev-1',
        customerId: 'cust-1',
        deviceCategory: input.deviceCategory,
        brand: input.brand,
        model: input.model,
        serialNumber: input.serialNumber,
        createdAt: new Date().toISOString(),
      })),
    },
  };
});

vi.mock('@/repositories/authRepository', () => ({ authRepository: mockAuthRepo }));
vi.mock('@/repositories/customerRepository', () => ({ customerRepository: mockCustomerRepo }));
vi.mock('@/repositories/adminRepository', () => ({
  adminRepository: {
    getRolePermissionsOverridesSync: vi.fn(() => ({})),
    fetchRolePermissionsMatrix: vi.fn().mockResolvedValue({}),
    listAuditLogs: vi.fn().mockResolvedValue([]),
    listExpenses: vi.fn().mockResolvedValue([]),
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
vi.mock('@/repositories/serviceCenterRepository', () => ({
  serviceCenterRepository: {
    listTickets: vi.fn().mockResolvedValue([]),
    getStatuses: vi.fn().mockResolvedValue([]),
    getTechnicians: vi.fn().mockResolvedValue([]),
    getSparePartsCatalog: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock('@/repositories/inventoryRepository', () => ({
  inventoryRepository: {
    listInventory: vi.fn().mockResolvedValue([]),
    listMovements: vi.fn().mockResolvedValue([]),
    listPurchaseOrders: vi.fn().mockResolvedValue([]),
    listSuppliers: vi.fn().mockResolvedValue([]),
    listSerialNumbers: vi.fn().mockResolvedValue([]),
    listSupplierPayments: vi.fn().mockResolvedValue([]),
    listPurchaseReturns: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock('@/repositories/posRepository', () => ({
  posRepository: {
    listSales: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock('@/repositories/orderRepository', () => ({
  orderRepository: {
    loadCart: vi.fn().mockResolvedValue([]),
    saveCart: vi.fn().mockResolvedValue(undefined),
    listOrders: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock('@/repositories/staffRepository', () => ({
  staffRepository: {
    listUsers: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock('@/repositories/enquiryRepository', () => ({
  enquiryRepository: {
    listEnquiries: vi.fn().mockResolvedValue([]),
    listContactMessages: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock('@/repositories/notificationRepository', () => ({
  notificationRepository: {
    listForUser: vi.fn().mockResolvedValue([]),
    subscribeToUserNotifications: vi.fn(() => () => {}),
  },
}));

function renderWithAuth(initialRoute: string) {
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

describe('Authentication, Protected Routes & Customer Portal', () => {
  beforeEach(() => {
    window.localStorage.clear();
    authState.currentUser = null;
  });

  it('redirects unauthenticated visitors from protected routes to /login and renders no demo login buttons', async () => {
    renderWithAuth('/customer');
    expect(
      await screen.findByRole('heading', { name: /Sign In to SMARTTECH/i })
    ).toBeInTheDocument();
    expect(screen.queryByText(/Local Demo Auth/i)).not.toBeInTheDocument();

    const adminRender = renderWithAuth('/admin');
    expect(
      (await adminRender.findAllByRole('heading', { name: /Sign In to SMARTTECH/i })).length
    ).toBeGreaterThan(0);
  });

  it('registers a new customer with customer role and loads Customer Portal', async () => {
    const user = userEvent.setup();
    renderWithAuth('/register');

    await user.type(await screen.findByLabelText(/Full Name/i), 'Kavitha Rajan');
    await user.type(screen.getByLabelText(/Phone Number/i), '+91 98400 88776');
    await user.type(screen.getByLabelText(/Email Address/i), 'kavitha@example.com');
    await user.type(screen.getByLabelText(/^Password$/i), 'SecurePass123');
    await user.type(screen.getByLabelText(/Confirm Password/i), 'SecurePass123');

    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    expect(
      await screen.findByRole('heading', { name: /Welcome, Kavitha Rajan/i })
    ).toBeInTheDocument();
  });

  it('blocks customer role from /admin, /technician, /sales, and /inventory routes', async () => {
    authState.currentUser = {
      id: 'u-cust',
      role: 'customer',
      roleName: 'Customer',
      fullName: 'Customer User',
      email: 'customer@example.com',
      phone: '+91 98400 11111',
      preferredLocale: 'en',
      isActive: true,
      customerId: 'cust-1',
    };

    for (const restrictedPath of ['/admin', '/technician', '/sales', '/inventory']) {
      const { unmount } = renderWithAuth(restrictedPath);
      expect(await screen.findByRole('heading', { name: /Restricted Area/i })).toBeInTheDocument();
      unmount();
    }
  });

  it('grants technician access to /technician while blocking /admin and /sales', async () => {
    authState.currentUser = {
      id: 'u-tech',
      role: 'technician',
      roleName: 'Technician',
      fullName: 'Technician User',
      email: 'tech@smarttech.in',
      phone: '+91 98400 22222',
      preferredLocale: 'en',
      isActive: true,
    };

    const techView = renderWithAuth('/technician');
    expect(await techView.findByRole('heading', { name: /Assigned Jobs/i })).toBeInTheDocument();
    techView.unmount();

    const adminView = renderWithAuth('/admin');
    expect(await adminView.findByRole('heading', { name: /Restricted Area/i })).toBeInTheDocument();
    adminView.unmount();

    const salesView = renderWithAuth('/sales');
    expect(await salesView.findByRole('heading', { name: /Restricted Area/i })).toBeInTheDocument();
    salesView.unmount();
  });

  it('grants admin access to /admin and staff workspaces', async () => {
    authState.currentUser = {
      id: 'u-admin',
      role: 'admin',
      roleName: 'Administrator',
      fullName: 'Admin User',
      email: 'admin@smarttech.in',
      phone: '+91 98400 33333',
      preferredLocale: 'en',
      isActive: true,
    };

    const adminView = renderWithAuth('/admin');
    expect(
      await adminView.findByRole(
        'heading',
        { name: /Enterprise Admin & Analytics Dashboard/i },
        { timeout: 5000 }
      )
    ).toBeInTheDocument();
    adminView.unmount();

    const salesView = renderWithAuth('/sales');
    expect(
      await salesView.findByRole(
        'heading',
        { name: /POS Terminal & Sales History/i },
        { timeout: 5000 }
      )
    ).toBeInTheDocument();
    salesView.unmount();
  });

  it('allows authenticated customer to register a device in Customer Portal', async () => {
    const user = userEvent.setup();
    authState.currentUser = {
      id: 'u-cust',
      role: 'customer',
      roleName: 'Customer',
      fullName: 'Customer User',
      email: 'customer@example.com',
      phone: '+91 98400 11111',
      preferredLocale: 'en',
      isActive: true,
      customerId: 'cust-1',
    };

    renderWithAuth('/customer/devices');

    await user.click(await screen.findByRole('button', { name: /Register Device/i }));
    await user.type(screen.getByLabelText(/Brand/i), 'Apple');
    await user.type(screen.getByLabelText(/Model/i), 'MacBook Air M3');
    await user.type(screen.getByLabelText(/Serial Number/i), 'MBA-M3-9901');
    await user.click(screen.getByRole('button', { name: /Save Device/i }));

    expect(mockCustomerRepo.registerDevice).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'u-cust' }),
      expect.objectContaining({ brand: 'Apple', model: 'MacBook Air M3', serialNumber: 'MBA-M3-9901' })
    );
  });
});
