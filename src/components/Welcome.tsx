"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { NeedsPasscode, getPasscode } from "./client";

export default function Welcome({
  hasProgress,
  cvText,
  setCvText,
  onStart,
  guard,
}: {
  hasProgress: boolean;
  cvText: string;
  setCvText: (v: string) => void;
  onStart: () => void;
  guard: (e: unknown) => string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/cv", { method: "POST", body: form, headers: { "x-cp-passcode": getPasscode() } });
      if (res.status === 401) throw new NeedsPasscode("");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCvText(data.text);
    } catch (e) {
      setError(guard(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-8">
      <div className="overflow-hidden rounded-3xl">
        <Image src="/logo.png" alt="CareerPilot. Your career. Your direction." width={900} height={321} priority className="h-auto w-full" />
      </div>

      <section>
        <h1 className="text-3xl font-bold leading-tight">Your own career adviser, starting with you.</h1>
        <p className="mt-3 text-lg text-navy/80">
          We&apos;ll have a chat about what you&apos;ve done, what you enjoy and what matters to you. Then I&apos;ll show you your
          strengths, suggest careers that fit, and build a step-by-step plan with real courses near you.
        </p>
      </section>

      <ol className="grid gap-3 sm:grid-cols-2">
        {[
          ["1", "Get to know you", "Three quick questions. About 5 minutes."],
          ["2", "Your strengths", "What you're good at, with the proof."],
          ["3", "Career options", "Directions that fit you, explained simply."],
          ["4", "Your pathway", "Real courses, funding and draft emails."],
        ].map(([n, t, d]) => (
          <li key={n} className="flex gap-3 rounded-2xl bg-white p-4 shadow-sm">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold font-bold text-navy">{n}</span>
            <span>
              <span className="block font-semibold">{t}</span>
              <span className="text-sm text-navy/70">{d}</span>
            </span>
          </li>
        ))}
      </ol>

      <section className="rounded-2xl border border-navy/10 bg-white p-5">
        <h2 className="font-semibold">Got a CV? (optional)</h2>
        <p className="mt-1 text-sm text-navy/70">
          Upload it and I won&apos;t need to ask you everything. No CV? No problem, we&apos;ll build it up as we chat.
        </p>
        {cvText ? (
          <p className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <span className="rounded-full bg-green-100 px-3 py-1 font-medium text-green-800">CV read ✓</span>
            <button onClick={() => setCvText("")} className="underline">
              Remove
            </button>
          </p>
        ) : (
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed border-navy/25 px-4 py-3 text-sm font-medium hover:border-gold">
            {busy ? "Reading your CV…" : "Choose a PDF or Word file"}
            <input
              ref={input}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="sr-only"
              disabled={busy}
              onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
            />
          </label>
        )}
        {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      </section>

      <button
        onClick={onStart}
        disabled={busy}
        className="w-full rounded-2xl bg-navy px-6 py-4 text-lg font-semibold text-white shadow-lg hover:bg-navy-soft disabled:opacity-50"
      >
        {hasProgress ? "Carry on where I left off" : "Let's get started"}
      </button>

      <p className="text-xs text-navy/60">
        This is a test version. Your answers stay on this device. To create replies, what you type is sent to our AI provider
        (Anthropic), which doesn&apos;t use it to train its models. Please don&apos;t share health details, bank details or
        anything you&apos;d rather keep private.
      </p>
    </div>
  );
}
