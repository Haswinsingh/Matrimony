import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PwaManager: React.FC = () => {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [dismissInstall, setDismissInstall] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          if (reg.waiting) {
            setWaitingWorker(reg.waiting);
          }
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                setWaitingWorker(installing);
              }
            });
          });
        })
        .catch(() => {
          // Non-fatal in unsupported / private contexts
        });
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      }
    };
  }, []);

  const handleInstall = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  };

  const handleApplyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  };

  return (
    <>
      {waitingWorker && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-50 max-w-sm rounded-xl border border-gold-400 bg-maroon-800 text-white p-3.5 shadow-lg flex items-center gap-3 text-xs"
        >
          <RefreshCw className="h-4 w-4 text-gold-300 shrink-0" />
          <span className="flex-1">New application version is ready.</span>
          <Button size="sm" variant="secondary" onClick={handleApplyUpdate}>
            Update
          </Button>
        </div>
      )}

      {!waitingWorker && installEvent && !dismissInstall && (
        <div className="fixed bottom-4 left-4 z-50 max-w-sm rounded-xl border border-gold-300 bg-white dark:bg-stone-900 p-3.5 shadow-lg flex items-center gap-3 text-xs">
          <Download className="h-4 w-4 text-maroon-700 dark:text-gold-400 shrink-0" />
          <span className="flex-1">Install Thirumana Sangamam app for faster access.</span>
          <Button size="sm" onClick={() => void handleInstall()}>
            Install
          </Button>
          <button
            type="button"
            aria-label="Dismiss install banner"
            onClick={() => setDismissInstall(true)}
            className="p-1 text-charcoal-light hover:text-charcoal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
};
