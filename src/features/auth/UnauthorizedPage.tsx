import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';
import { getDefaultRouteForRole } from '@/features/auth/rbac';

interface UnauthorizedPageProps {
  reason?: string;
}

export function UnauthorizedPage({ reason }: UnauthorizedPageProps) {
  const { user } = useAuth();
  const homeTarget = user ? getDefaultRouteForRole(user.role) : '/';

  return (
    <div className="container flex min-h-[65vh] max-w-xl items-center justify-center py-12">
      <Card className="w-full border-destructive/30 shadow-elevated">
        <CardContent className="space-y-5 p-8 sm:p-10 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 text-destructive ring-4 ring-destructive/10">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-destructive">
              403 &bull; Access Denied
            </p>
            <h1 className="font-display text-2xl font-bold text-foreground">Restricted Area</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {reason ||
                'You do not have the required role permissions to view this resource. Access attempts are enforced by RBAC and PostgreSQL Row Level Security.'}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button asChild variant="secondary">
              <Link to={homeTarget}>Go to My Portal</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/">
                <ArrowLeft className="h-4 w-4" />
                Public Home
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
