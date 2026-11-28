import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Keep console error minimal without dumping sensitive user state
    console.error('[UI ErrorBoundary]', error.name, info.componentStack?.slice(0, 200));
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: null });
    window.location.reload();
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-red-200 dark:border-red-900 bg-white dark:bg-stone-900 p-6 text-center space-y-4 shadow-card">
            <div className="mx-auto h-12 w-12 rounded-full bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 flex items-center justify-center">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="font-serif text-xl font-bold text-maroon-700 dark:text-gold-300">
              Something went wrong
            </h1>
            <p className="text-sm text-charcoal-muted dark:text-stone-400">
              {this.state.errorMessage}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button type="button" onClick={this.handleReload} leftIcon={<RefreshCw className="h-4 w-4" />}>
                Reload Page
              </Button>
              <a
                href="/"
                className="inline-flex items-center rounded-xl border border-stone-300 dark:border-stone-700 px-4 py-2 text-sm font-medium"
              >
                Return Home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
