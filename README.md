# SMARTTECH — Universal Computer Sales & Service Management Platform

Enterprise-grade computer sales, certified multi-brand repair lab, POS billing, serialized inventory, procurement, role-based portals, analytics, and offline-first PWA built with React, TypeScript, Tailwind CSS, TanStack Query, Recharts, and Supabase.

## Platform Modules (Phases 1–6 Complete)

- **Public Storefront & Dynamic CMS (`/`, `/products`, `/services`, `/book-service`, `/track-repair`, `/about`, `/contact`, `/faq`, `/privacy-policy`, `/terms`)**:
  - English & Tamil (`i18next`) localization, Light & Dark modes, responsive desktop/tablet/mobile layouts with dedicated mobile bottom navigation.
  - 15 hardware product categories with search, brand/price/stock filters, variant selection, quote enquiries, and side-by-side comparison.
  - 13 IT service categories, validated service booking (`SRV-YYYY-NNNNNN` + verification token), and PII-safe repair tracking.
- **Authentication, RBAC & Customer Portal (`/login`, `/register`, `/customer/*`, `/portal`)**:
  - 7 RBAC roles (`super_admin`, `admin`, `manager`, `technician`, `sales_staff`, `inventory_staff`, `customer`) enforced via PostgreSQL RLS and route guards.
  - Customer Portal for profile/GSTIN, address book, registered devices, repair estimate approvals, warranties, invoices, and support tickets.
- **Service Center Management (`/admin/services`, `/services/tickets/:ticketNumber`, `/technician`)**:
  - 13+ configurable workflow stages, technician workload & assignment, diagnosis notes, inventory-linked spare parts usage, repair estimates with approval gate, warranties, and claims.
- **POS, Inventory & Purchases (`/sales`, `/inventory`)**:
  - Barcode/SKU scan POS terminal, split payments (Cash/UPI/Card/Bank), sale returns & refunds, A4 GST Tax Invoice & 80mm Thermal Receipt printing with QR & linear barcodes.
  - Serialized & bulk stock control, warehouse transfers, suppliers, purchase orders, Goods Receipts (GRN), and supplier payments.
- **Admin Enterprise Dashboard (`/admin`)**:
  - Real-data KPIs, Recharts analytics, 15 business/GST reports with RFC-4180 CSV export, live CMS & business settings editor, configurable RBAC permission matrix, and audit logs.
- **PWA & Offline-First Sync Queue**:
  - Installable Vite PWA with Workbox caching, IndexedDB offline drafts (`service_intake`, `pos_cart`), idempotency keys, stock conflict detection, and manual Sync Center.

## Local Development & Verification

```bash
npm install
cp .env.example .env
npm run dev
```

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## Documentation

- [Database Setup Guide](docs/DATABASE_SETUP.md)
- [Cloudflare Pages + Supabase Free Deployment](docs/DEPLOYMENT_CLOUDFLARE_SUPABASE.md)
- [Administrator Operations Guide](docs/ADMIN_GUIDE.md)
- [Backup & Security Guide](docs/BACKUP_AND_SECURITY.md)
