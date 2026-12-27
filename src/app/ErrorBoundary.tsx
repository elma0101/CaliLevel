import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorScreen } from '../ui/ErrorScreen';

/** Shows a readable screen instead of a white page. "Try again" draws the app anew. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  override render() {
    return this.state.failed ? <ErrorScreen onRetry={() => this.setState({ failed: false })} /> : this.props.children;
  }
}
