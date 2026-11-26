import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Button } from '../ui/Button';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  componentStack?: string | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    componentStack: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const componentMatch = errorInfo.componentStack?.match(/^\s*at\s+([A-Za-z0-9_]+)/m);
    const componentName = componentMatch ? componentMatch[1] : 'UnknownComponent';
    console.error(`[ErrorBoundary] Caught error in <${componentName}>:`, error);
    console.error(`[ErrorBoundary] Component Stack:\n${errorInfo.componentStack}`);
    this.setState({ componentStack: errorInfo.componentStack });
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[400px] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-xl shadow-lg border border-red-100 p-8 text-center space-y-4">
            <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {this.props.fallbackTitle || 'Unable to Load Page'}
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                {this.props.fallbackMessage ||
                  'An unexpected error occurred while loading this section. Please try again or return to the dashboard.'}
              </p>
            </div>
            {this.state.error?.message && (
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600 font-mono break-words text-left">
                {this.state.error.message}
              </div>
            )}
            <div className="flex flex-wrap gap-3 justify-center pt-2">
              <Button
                variant="outline"
                onClick={() => window.location.reload()}
                leftIcon={<RefreshCw className="w-4 h-4" />}
              >
                Reload
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  window.location.href = '/';
                }}
                leftIcon={<Home className="w-4 h-4" />}
              >
                Back to Dashboard
              </Button>
              <Button onClick={this.handleRetry}>
                Try Again
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
