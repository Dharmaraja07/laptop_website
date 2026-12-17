import { PageHeader } from '@/components/shared/TechMotion';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { useWebsiteSettings } from '@/hooks/usePublicData';

export function PrivacyPolicyPage() {
  const { data: settings } = useWebsiteSettings();

  return (
    <div className="container max-w-3xl space-y-8 py-10 sm:py-14">
      <PageHeader
        badge={<Badge variant="outline">Legal &amp; Compliance</Badge>}
        title="Privacy Policy"
        subtitle={`Effective Date: December 2026 • ${settings?.businessName ?? 'SMARTTECH'}`}
      />

      <Card>
        <CardContent className="space-y-6 p-6 sm:p-8 text-sm leading-relaxed text-muted-foreground">
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">
              1. Information We Collect
            </h2>
            <p>
              We collect only the contact, billing, and hardware diagnostic details needed to
              fulfill hardware purchases, issue GST invoices, register warranties, and complete
              service requests.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">
              2. Device Data &amp; Confidentiality
            </h2>
            <p>
              Technicians are prohibited from browsing personal customer files. Data backup and
              recovery bays operate on isolated air-gapped storage, and customers are advised to
              maintain independent backups prior to repair intake.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">
              3. Public Ticket Lookup Isolation
            </h2>
            <p>
              Public repair tracking requires both a unique ticket number and a private verification
              token (or registered phone verification). Personal phone numbers, email addresses, and
              home addresses are never exposed on public lookup screens.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">
              4. Contact Privacy Officer
            </h2>
            <p>
              For data access or deletion requests, email{' '}
              <span className="font-medium text-foreground">{settings?.email}</span>.
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}

export function TermsPage() {
  const { data: settings } = useWebsiteSettings();

  return (
    <div className="container max-w-3xl space-y-8 py-10 sm:py-14">
      <PageHeader
        badge={<Badge variant="outline">Legal &amp; Compliance</Badge>}
        title="Terms & Conditions"
        subtitle={`${settings?.businessName ?? 'SMARTTECH'} • Hardware Sales & Service Center Terms`}
      />

      <Card>
        <CardContent className="space-y-6 p-6 sm:p-8 text-sm leading-relaxed text-muted-foreground">
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">
              1. Repair Estimates &amp; Approval
            </h2>
            <p>
              Paid repairs commence only after the customer approves the itemized parts and labor
              estimate. If an estimate is declined, only the disclosed inspection fee (if any)
              applies.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">
              2. Service Warranty Coverage
            </h2>
            <p>
              Service warranties (30–90 days as printed on your warranty certificate) cover the exact
              replaced component and repair labor. Physical impact, liquid ingress, or unauthorized
              third-party tampering voids warranty coverage.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">
              3. Hardware Sales &amp; Returns
            </h2>
            <p>
              Sealed hardware returns are governed by manufacturer DOA policies and GST credit note
              rules within 7 days of invoice. Serialized items must match original invoice serial
              numbers.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">
              4. Unclaimed Devices
            </h2>
            <p>
              Devices ready for delivery must be collected within 45 days of notification. Storage
              or disposal policies apply after repeated written reminders.
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
