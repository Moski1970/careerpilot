"use client";

import { useEffect } from "react";

export type ToastMsg = { id: number; title: string; text?: string };

export function Toast({ msg, onDone }: { msg: ToastMsg; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 4500);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-4" role="status" aria-live="polite">
      <div className="animate-pop max-w-md rounded-2xl border border-gold bg-navy px-5 py-4 text-white shadow-2xl">
        <p className="text-lg font-semibold text-gold">{msg.title}</p>
        {msg.text && <p className="mt-0.5 text-sm text-white/90">{msg.text}</p>}
      </div>
    </div>
  );
}
