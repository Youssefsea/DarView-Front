'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface CompareState { ids: string[]; toggle: (id: string) => 'added' | 'removed' | 'full'; remove: (id: string) => void; clear: () => void; setIds: (ids: string[]) => void }
export const useCompare = create<CompareState>()(persist((set, get) => ({
  ids: [],
  toggle: (id) => {
    const ids = get().ids;
    if (ids.includes(id)) { set({ ids: ids.filter((x) => x !== id) }); return 'removed'; }
    if (ids.length >= 4) return 'full';
    set({ ids: [...ids, id] }); return 'added';
  },
  remove: (id) => set({ ids: get().ids.filter((x) => x !== id) }),
  clear: () => set({ ids: [] }),
  // Reopening a saved comparison replaces the selection rather than adding to it.
  setIds: (ids) => set({ ids: ids.slice(0, 4) }),
}), { name: 'dv-compare' }));

export interface Toast { id: number; text: string; tone: 'ok' | 'err' }
interface ToastState { toasts: Toast[]; push: (text: string, tone?: Toast['tone']) => void; dismiss: (id: number) => void }
let n = 0;
export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  // A success note can go away quickly; an error is the only thing telling the reader why nothing
  // happened, so it stays long enough to be read and is announced as an alert (see Toasts).
  push: (text, tone = 'ok') => { const id = ++n; set({ toasts: [...get().toasts, { id, text, tone }] }); setTimeout(() => get().dismiss(id), tone === 'err' ? 9000 : 4200); },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
