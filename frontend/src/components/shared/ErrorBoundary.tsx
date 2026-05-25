'use client';

import { AlertTriangle } from 'lucide-react';
import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div className="flex min-h-[16rem] flex-col items-center justify-center rounded-[1.5rem] border border-dashed border-slate-200 bg-white/80 text-surface-subtle">
            <AlertTriangle className="mb-3 h-10 w-10 text-amber-500" />
            <p className="text-sm">
              Something went wrong.{' '}
              <button className="font-semibold text-brand-600" onClick={() => window.location.reload()}>
                Reload
              </button>
            </p>
          </div>
        )
      );
    }

    return this.props.children;
  }
}
