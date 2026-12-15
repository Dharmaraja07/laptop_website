import { AppProviders } from '@/app/AppProviders';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { AppRouter } from '@/routes/AppRouter';

export function App() {
  return (
    <ErrorBoundary>
      <AppProviders>
        <AppRouter />
      </AppProviders>
    </ErrorBoundary>
  );
}

export default App;
