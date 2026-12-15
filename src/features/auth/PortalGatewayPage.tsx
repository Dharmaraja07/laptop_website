import {
  ArrowRight,
  BarChart3,
  Lock,
  LogIn,
  Package,
  Shield,
  ShoppingBag,
  UserCheck,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';
import { getDefaultRouteForRole } from '@/features/auth/rbac';
import { isSupabaseConfigured } from '@/lib/supabase';

export function PortalGatewayPage() {
  const { user, isAuthenticated } = useAuth();

  const portals = [
    {
      icon: UserCheck,
      role: 'Customer Portal',
      href: '/customer',
      status: 'Customer Self-Service',
      desc: 'Manage registered devices, addresses, service requests, GST invoices, and support tickets.',
    },
    {
      icon: BarChart3,
      role: 'Admin & Manager Dashboard',
      href: '/admin',
      status: 'RBAC Guarded',
      desc: 'Role-gated administrative console with PostgreSQL RLS enforcement across financials and users.',
    },
    {
      icon: Wrench,
      role: 'Technician Mobile Bench',
      href: '/technician',
      status: 'RBAC Guarded',
      desc: 'Assigned repair tickets, diagnosis logging, spare parts usage, and status updates.',
    },
    {
      icon: ShoppingBag,
      role: 'Sales & POS Terminal',
      href: '/sales',
      status: 'RBAC Guarded',
      desc: 'Fast POS checkout, customer registration, GST invoicing, and split payment recording.',
    },
    {
      icon: Package,
      role: 'Inventory Workspace',
      href: '/inventory',
      status: 'RBAC Guarded',
      desc: 'Serialized stock control, purchase orders, supplier receipts, and movement history.',
    },
  ];

  return (
    <div className="container max-w-4xl space-y-8 py-10 sm:py-14">
      <div className="space-y-2 border-b border-border/70 pb-6">
        <Badge variant="outline" className="gap-1.5">
          <Lock className="h-3.5 w-3.5 text-secondary" />
          Supabase Auth &amp; PostgreSQL RLS Active
        </Badge>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-4xl">
          SMARTTECH Role-Based Portals
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          Protected routes enforced by RBAC permissions and PostgreSQL Row Level Security across all
          7 system roles.
        </p>
      </div>

      <Card className="border-secondary/30 bg-gradient-to-br from-secondary/5 via-card to-card">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
              <Shield className="h-5 w-5" />
            </div>
            <div className="text-sm">
              <p className="font-semibold text-foreground">
                Auth Backend:{' '}
                {isSupabaseConfigured ? 'Supabase Auth Connected' : 'Configuration Required'}
              </p>
              <p className="text-xs text-muted-foreground">
                {isAuthenticated && user
                  ? `Signed in as ${user.fullName} (${user.roleName}).`
                  : 'Sign in or register a customer account to access your protected portal.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {isAuthenticated && user ? (
              <Button asChild variant="secondary" size="sm">
                <Link to={getDefaultRouteForRole(user.role)}>
                  Open My Portal
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="secondary" size="sm">
                  <Link to="/login">
                    <LogIn className="h-4 w-4" />
                    Sign In
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/register">
                    <UserPlus className="h-4 w-4" />
                    Register
                  </Link>
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 sm:grid-cols-2">
        {portals.map((portal) => {
          const Icon = portal.icon;
          return (
            <Link key={portal.role} to={portal.href} className="group">
              <Card className="h-full transition-all duration-200 hover:-translate-y-0.5 hover:border-secondary/40 hover:shadow-elevated">
                <CardContent className="space-y-3 p-6">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10 text-secondary ring-1 ring-secondary/15">
                      <Icon className="h-5 w-5" />
                    </div>
                    <Badge variant="outline">{portal.status}</Badge>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-foreground transition-colors group-hover:text-secondary">
                    {portal.role}
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{portal.desc}</p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
