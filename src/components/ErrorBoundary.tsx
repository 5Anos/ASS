import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F5F2] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E0DA] p-8 space-y-4">
            <h1 className="font-display text-2xl font-semibold text-[#17191C]">
              Interrupção Técnica Detetada
            </h1>
            <p className="text-sm text-[#4A4F57] leading-relaxed">
              O sistema detetou uma exceção durante a operação. Os seus dados locais foram preservados.
            </p>
            <pre className="text-xs font-mono-tabular bg-[#F6F5F2] border border-[#E2E0DA] p-3 overflow-auto max-h-40 text-[#991B1B]">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] transition-colors"
            >
              Retomar Sessão
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
