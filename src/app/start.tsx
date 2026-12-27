import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initI18n } from '../i18n';
import { createSessionStore } from '../platform/storage/createSessionStore';
import { ErrorScreen } from '../ui/ErrorScreen';
import { App, type Diagnostics } from './App';
import { ErrorBoundary } from './ErrorBoundary';
import { StoreGate } from './StoreGate';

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
    const store = await createSessionStore();
    root.render(
      <StrictMode>
        <ErrorBoundary>
          <StoreGate store={store}>
            <App store={store} diagnostics={diagnostics} />
          </StoreGate>
        </ErrorBoundary>
      </StrictMode>,
    );
  } catch (error) {
    console.error(error);
    root.render(<ErrorScreen onRetry={() => window.location.reload()} />);
  }
}
