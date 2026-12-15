# SMARTTECH Administrator & Operations Guide

## 1. Dynamic Website CMS & Bilingual Content
1. Sign in as **Administrator** or **Super Admin** and open `/admin`.
2. Go to **CMS & Settings**:
   - Update Business Name, Phone, WhatsApp, GSTIN, bilingual Address (`EN` / `தமிழ்`), Working Hours, and Homepage Hero Banner.
   - Add or remove FAQs and Testimonials.
   - Click **Save & Publish** — changes reflect immediately on the public storefront (`Home`, `Contact`, `FAQ`, `Footer`).

## 2. Service Center & Approval Workflow
1. Open `/admin/services` for the live dispatch queue and technician workload.
2. Click **Walk-In Intake** to create a `SRV-YYYY-NNNNNN` ticket and 6-character tracking token.
3. Inside `/services/tickets/:ticketNumber`:
   - Assign a technician.
   - Record technical diagnosis and repair notes.
   - Consume spare parts from live inventory (transactionally deducts stock).
   - Prepare an itemized Repair Estimate (`Part`, `Labor`, `Other`, `GST`, `Discount`).
   - Wait for customer approval via Customer Portal (`/customer/repairs`) before transitioning to **Repair In Progress**.
   - Issue a **Service Warranty Certificate** (`WRN-YYYY-NNNN`) upon completion/delivery.

## 3. POS Billing, A4 Invoices & 80mm Thermal Receipts
1. Open `/sales` (POS Terminal):
   - Scan barcode or enter SKU + press `Enter` to add items to cart.
   - For serialized laptops/desktops/printers, tag specific in-stock serial numbers.
   - Record single or **Split Payments** (Cash + UPI UTR + Card Manual + Bank Transfer).
   - Complete Sale to generate `SL-...` and `INV-...` and toggle **A4 Tax Invoice** vs **80mm Thermal Receipt** for browser printing.

## 4. Offline Drafts & Conflict Resolution
- If connectivity drops, service intake and POS drafts are saved locally in **IndexedDB**.
- When online connectivity resumes, queued items synchronize automatically using idempotency keys, or click the **Sync** pill in the top header -> **Sync Now**.
- If inventory changed on the server while a POS draft was offline, the sync queue flags a **Conflict** instead of silently overwriting stock. Review or discard the conflicting draft safely.
