import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initI18n } from '../i18n';
import { ErrorScreen } from '../ui/ErrorScreen';
import { App, type Diagnostics } from './App';
import { ErrorBoundary } from './ErrorBoundary';

export async function start(container: HTMLElement): Promise<void> {
  initI18n(__APP_NAME__);
  const root = createRoot(container);
  try {
    let diagnostics: Diagnostics | null = null;
    // Replaced by `false` in a normal build, which removes the import and its files.
    if (__DIAGNOSTICS__) {
      diagnostics = await import('../features/diagnostics');
      diagnostics.install();
    }
    root.render(
      <StrictMode>
        <ErrorBoundary>
          <App diagnostics={diagnostics} />
        </ErrorBoundary>
      </StrictMode>,
    );
  } catch (error) {
    console.error(error);
    root.render(<ErrorScreen onRetry={() => window.location.reload()} />);
  }
}
