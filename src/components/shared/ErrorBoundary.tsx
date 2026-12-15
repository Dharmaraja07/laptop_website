import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Catches unexpected runtime errors across routes and offers a clean recovery action.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Intentionally suppressed in production UI; surface via ErrorBoundary fallback.
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container flex min-h-[60vh] items-center justify-center py-12">
          <Card className="max-w-md border-destructive/30 shadow-elevated">
            <CardContent className="space-y-4 p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h1 className="font-display text-lg font-bold text-foreground">
                  Something went wrong
                </h1>
                <p className="text-xs text-muted-foreground">{this.state.message}</p>
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => window.location.reload()}
              >
                <RotateCcw className="h-4 w-4" />
                Reload Page
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
