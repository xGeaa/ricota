import { create } from 'zustand';

import type { IconName } from '@/components/ui/Icon';

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------
export type ToastTone = 'info' | 'success' | 'warning' | 'danger' | 'turn';

export interface Toast {
  id: number;
  message: string;
  description?: string;
  tone: ToastTone;
  icon?: IconName;
  durationMs: number;
  action?: { label: string; onPress: () => void };
}

interface ToastState {
  toasts: Toast[];
  show: (
    toast: Omit<Toast, 'id' | 'durationMs' | 'tone'> & Partial<Pick<Toast, 'durationMs' | 'tone'>>,
  ) => number;
  dismiss: (id: number) => void;
}

let nextToastId = 1;

export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  show: (toast) => {
    const id = nextToastId++;
    set((s) => ({
      toasts: [...s.toasts.slice(-2), { tone: 'info', durationMs: 3200, ...toast, id }],
    }));
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = (message: string, options: Partial<Omit<Toast, 'id' | 'message'>> = {}): number =>
  useToasts.getState().show({ message, ...options });

// ---------------------------------------------------------------------------
// Confirmation dialogs (replacement for window.confirm / Alert.alert)
// ---------------------------------------------------------------------------
export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  icon?: IconName;
}

interface DialogState {
  current: (ConfirmOptions & { resolve: (ok: boolean) => void }) | null;
  open: (options: ConfirmOptions) => Promise<boolean>;
  close: (ok: boolean) => void;
}

export const useDialogs = create<DialogState>((set, get) => ({
  current: null,
  open: (options) =>
    new Promise<boolean>((resolve) => {
      get().current?.resolve(false);
      set({ current: { ...options, resolve } });
    }),
  close: (ok) => {
    const current = get().current;
    set({ current: null });
    current?.resolve(ok);
  },
}));

export const confirm = (options: ConfirmOptions): Promise<boolean> => useDialogs.getState().open(options);
