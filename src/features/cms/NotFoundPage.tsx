import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="container flex min-h-[65vh] flex-col items-center justify-center py-20 text-center">
      <div className="mb-3 rounded-full border border-[#00D4FF]/30 bg-[#00D4FF]/10 px-4 py-1 font-mono text-xs font-bold text-[#00D4FF]">
        404 • SIGNAL LOST
      </div>
      <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
        Page Not Found
      </h1>
      <p className="mt-2.5 max-w-md text-sm leading-relaxed text-muted-foreground">
        The requested route does not exist or may have been moved.
      </p>
      <div className="mt-7 flex gap-3">
        <Button asChild variant="secondary" className="shadow-glow">
          <Link to="/">Return Home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/products">Browse Products</Link>
        </Button>
      </div>
    </div>
  );
}
