import React, { Component, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Terjadi kesalahan tidak terduga.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#162219] text-[#f4efe6] p-6">
          <div className="max-w-md w-full bg-[#1e2d22] border border-[#3a4f3f] rounded-2xl p-6 space-y-4">
            <h1 className="font-display text-2xl font-semibold text-amber-200">
              Terjadi Gangguan
            </h1>
            <p className="text-sm text-[#cbd5c8] break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              Muat Ulang Permainan
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
