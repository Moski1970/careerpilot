"use client";

import { useEffect, useState } from "react";

// Shows what CareerPilot is doing while people wait, one step at a time.
export default function Working({ steps }: { steps: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => Math.min(n + 1, steps.length - 1)), 7000);
    return () => clearInterval(t);
  }, [steps.length]);
  return (
    <div className="py-10 text-center" role="status" aria-live="polite">
      <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-gold/30 border-t-gold" />
      <p className="text-lg font-medium">{steps[i]}</p>
      <p className="mt-1 text-sm text-navy/60">
        Step {i + 1} of {steps.length}
      </p>
    </div>
  );
}
