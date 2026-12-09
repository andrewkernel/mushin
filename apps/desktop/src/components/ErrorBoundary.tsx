import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  scope?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Production fault-isolation boundary so a malformed note, artifact, or view
 * never white-screens the Mushin workspace.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[Mushin ErrorBoundary:${this.props.scope || 'app'}]`, error, info.componentStack);
  }

  private handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="h-full w-full flex items-center justify-center p-6 bg-[var(--bg)] text-[var(--fg)]">
        <div className="shell-outer max-w-[420px] w-full">
          <div className="shell-inner p-5 space-y-3 text-center">
            <div className="w-9 h-9 rounded-full bg-rose-500/12 text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="space-y-1">
              <h3 className="text-[14px] fw-510 text-[var(--fg)]">
                {this.props.scope ? `${this.props.scope} encountered an issue` : 'Something went wrong'}
              </h3>
              <p className="text-[12px] text-[var(--muted)] leading-relaxed">
                Your notes are safely preserved on disk. You can recover this view without losing work.
              </p>
            </div>
            {this.state.errorMessage && (
              <div className="px-2.5 py-1.5 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)] mono text-[10.5px] text-[var(--muted)] truncate">
                {this.state.errorMessage}
              </div>
            )}
            <button
              type="button"
              onClick={this.handleRecover}
              className="btn-tactile inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[7px] text-[12px] fw-510 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Recover View</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
