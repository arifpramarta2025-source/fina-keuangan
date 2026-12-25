import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AppDialog, DialogRequest } from '../components/AppDialog';

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel: string;
  /** Red confirm button, for actions that cannot be undone. */
  danger?: boolean;
  /** The user must type this word before the confirm button works. */
  typedWord?: string;
}

interface Dialogs {
  /** Resolves true only when the user presses the confirm button. */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** A message with a single button. */
  notify: (message: string) => Promise<void>;
}

const DialogContext = createContext<Dialogs | null>(null);

type Pending = DialogRequest & { resolve: (confirmed: boolean) => void };

/** In-app replacement for the browser's alert, confirm and prompt boxes. */
export const DialogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [queue, setQueue] = useState<Pending[]>([]);

  const ask = useCallback(
    (request: DialogRequest) =>
      new Promise<boolean>((resolve) =>
        setQueue((current) => [...current, { ...request, resolve }])
      ),
    []
  );

  const dialogs = useMemo<Dialogs>(
    () => ({
      confirm: (options) => ask({ kind: 'confirm', ...options }),
      notify: async (message) => {
        await ask({ kind: 'notice', title: 'Pemberitahuan', message, confirmLabel: 'Mengerti' });
      },
    }),
    [ask]
  );

  const current = queue[0];
  const answer = (confirmed: boolean) => {
    current?.resolve(confirmed);
    setQueue((pending) => pending.slice(1));
  };

  return (
    <DialogContext.Provider value={dialogs}>
      {children}
      {current && <AppDialog key={queue.length} request={current} onAnswer={answer} />}
    </DialogContext.Provider>
  );
};

export function useDialogs(): Dialogs {
  const dialogs = useContext(DialogContext);
  if (!dialogs) throw new Error('useDialogs must be used inside DialogProvider');
  return dialogs;
}
