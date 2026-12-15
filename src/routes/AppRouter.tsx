import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Skeleton } from '@/components/ui/skeleton';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { CartProvider } from '@/hooks/useCart';

const HomePage = lazy(() =>
  import('@/features/cms/HomePage').then((m) => ({ default: m.HomePage }))
);
const ProductsPage = lazy(() =>
  import('@/features/products/ProductsPage').then((m) => ({ default: m.ProductsPage }))
);
const ProductDetailPage = lazy(() =>
  import('@/features/products/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const ServicesPage = lazy(() =>
  import('@/features/products/ServicesPage').then((m) => ({ default: m.ServicesPage }))
);
const BookServicePage = lazy(() =>
  import('@/features/repairs/BookServicePage').then((m) => ({ default: m.BookServicePage }))
);
const TrackRepairPage = lazy(() =>
  import('@/features/repairs/TrackRepairPage').then((m) => ({ default: m.TrackRepairPage }))
);
const TrackOrderPage = lazy(() =>
  import('@/features/orders/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage }))
);
const AboutPage = lazy(() =>
  import('@/features/cms/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('@/features/cms/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const FaqPage = lazy(() =>
  import('@/features/cms/FaqPage').then((m) => ({ default: m.FaqPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('@/features/cms/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = lazy(() =>
  import('@/features/cms/LegalPages').then((m) => ({ default: m.TermsPage }))
);
const PortalGatewayPage = lazy(() =>
  import('@/features/auth/PortalGatewayPage').then((m) => ({ default: m.PortalGatewayPage }))
);
const LoginPage = lazy(() =>
  import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('@/features/auth/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ResetPasswordPage = lazy(() =>
  import('@/features/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const CartAndCheckoutPage = lazy(() =>
  import('@/features/orders/CartAndCheckoutPage').then((m) => ({
    default: m.CartAndCheckoutPage,
  }))
);
const UnauthorizedPage = lazy(() =>
  import('@/features/auth/UnauthorizedPage').then((m) => ({ default: m.UnauthorizedPage }))
);
const ServiceCenterConsolePage = lazy(() =>
  import('@/features/repairs/ServiceCenterConsolePage').then((m) => ({
    default: m.ServiceCenterConsolePage,
  }))
);
const ServiceTicketWorkspacePage = lazy(() =>
  import('@/features/repairs/ServiceTicketWorkspacePage').then((m) => ({
    default: m.ServiceTicketWorkspacePage,
  }))
);
const TechnicianWorkbenchPage = lazy(() =>
  import('@/features/technicians/TechnicianWorkbenchPage').then((m) => ({
    default: m.TechnicianWorkbenchPage,
  }))
);
const InventoryManagementPage = lazy(() =>
  import('@/features/inventory/InventoryManagementPage').then((m) => ({
    default: m.InventoryManagementPage,
  }))
);
const PosAndSalesPage = lazy(() =>
  import('@/features/pos/PosAndSalesPage').then((m) => ({
    default: m.PosAndSalesPage,
  }))
);
const AdminDashboardPage = lazy(() =>
  import('@/features/dashboard/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);

const CustomerPortalLayout = lazy(() =>
  import('@/features/customers/CustomerPortalLayout').then((m) => ({
    default: m.CustomerPortalLayout,
  }))
);
const CustomerOverviewPage = lazy(() =>
  import('@/features/customers/CustomerOverviewPage').then((m) => ({
    default: m.CustomerOverviewPage,
  }))
);
const CustomerProfilePage = lazy(() =>
  import('@/features/customers/CustomerProfilePage').then((m) => ({
    default: m.CustomerProfilePage,
  }))
);
const CustomerDevicesPage = lazy(() =>
  import('@/features/customers/CustomerDevicesPage').then((m) => ({
    default: m.CustomerDevicesPage,
  }))
);
const CustomerRepairsPage = lazy(() =>
  import('@/features/customers/CustomerRepairsPage').then((m) => ({
    default: m.CustomerRepairsPage,
  }))
);
const CustomerOrdersPage = lazy(() =>
  import('@/features/customers/CustomerOrdersPage').then((m) => ({
    default: m.CustomerOrdersPage,
  }))
);

const NotFoundPage = lazy(() =>
  import('@/features/cms/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

function PageLoader() {
  return (
    <div className="container py-14 space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-5 w-32 rounded-full" />
        <Skeleton className="h-10 w-72" />
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <Skeleton className="h-56 w-full rounded-2xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export function AppRoutes() {
  return (
    <CartProvider>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<PublicLayout />}>
            {/* Public Routes */}
            <Route index element={<HomePage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="accessories" element={<ProductsPage initialView="accessories" />} />
            <Route path="offers" element={<ProductsPage initialView="offers" />} />
            <Route path="products/:slug" element={<ProductDetailPage />} />
            <Route path="services" element={<ServicesPage />} />
            <Route path="services/laptop" element={<ServicesPage initialFilter="laptop" />} />
            <Route path="services/desktop" element={<ServicesPage initialFilter="desktop" />} />
            <Route path="services/printer" element={<ServicesPage initialFilter="printer" />} />
            <Route path="book-service" element={<BookServicePage />} />
            <Route path="track-repair" element={<TrackRepairPage />} />
            <Route path="track-order" element={<TrackOrderPage />} />
            <Route path="cart" element={<CartAndCheckoutPage />} />
            <Route path="checkout" element={<CartAndCheckoutPage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="contact" element={<ContactPage />} />
            <Route path="faq" element={<FaqPage />} />
            <Route path="privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="terms" element={<TermsPage />} />
            <Route path="portal" element={<PortalGatewayPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="reset-password" element={<ResetPasswordPage />} />
            <Route path="unauthorized" element={<UnauthorizedPage />} />

          {/* Customer Protected Portal */}
          <Route
            path="customer"
            element={
              <ProtectedRoute
                allowedRoles={['customer']}
                requiredPermission="customer.portal"
              />
            }
          >
            <Route element={<CustomerPortalLayout />}>
              <Route index element={<CustomerOverviewPage />} />
              <Route path="profile" element={<CustomerProfilePage />} />
              <Route path="devices" element={<CustomerDevicesPage />} />
              <Route path="repairs" element={<CustomerRepairsPage />} />
              <Route path="orders" element={<CustomerOrdersPage />} />
            </Route>
          </Route>

          {/* Staff Protected Workspaces */}
          <Route
            path="technician"
            element={
              <ProtectedRoute
                allowedRoles={['technician', 'manager', 'admin', 'super_admin']}
                requiredPermission="service.view_assigned"
              >
                <TechnicianWorkbenchPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="services/tickets/:ticketNumber"
            element={
              <ProtectedRoute
                allowedRoles={['super_admin', 'admin', 'manager', 'technician', 'sales_staff']}
              >
                <ServiceTicketWorkspacePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="admin/services"
            element={
              <ProtectedRoute
                allowedRoles={['super_admin', 'admin', 'manager', 'sales_staff']}
                requiredPermission="service.view_all"
              >
                <ServiceCenterConsolePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="sales"
            element={
              <ProtectedRoute
                allowedRoles={['sales_staff', 'manager', 'admin', 'super_admin']}
                requiredPermission="pos.operate"
              >
                <PosAndSalesPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="inventory"
            element={
              <ProtectedRoute
                allowedRoles={['inventory_staff', 'manager', 'admin', 'super_admin']}
                requiredPermission="inventory.manage"
              >
                <InventoryManagementPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="admin"
            element={
              <ProtectedRoute
                allowedRoles={['super_admin', 'admin', 'manager']}
                requiredPermission="reports.financial.view"
              >
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
    </CartProvider>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
