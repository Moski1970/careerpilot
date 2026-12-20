"use client";

import { useState } from "react";
import type { CareerOption, Pathway, Profile } from "@/lib/schemas";
import { api, useStored } from "./client";
import Working from "./Working";

const DISTANCES = [
  { km: 8, label: "About 5 miles" },
  { km: 16, label: "About 10 miles" },
  { km: 32, label: "About 20 miles" },
  { km: 48, label: "About 30 miles" },
];

export default function LocationForm({
  profile,
  choice,
  onPathway,
  onBack,
  guard,
}: {
  profile: Profile;
  choice: CareerOption;
  onPathway: (p: Pathway) => void;
  onBack: () => void;
  guard: (e: unknown) => string;
}) {
  const [location, setLocation] = useStored("cp_location", "");
  const [radius, setRadius] = useStored("cp_radius", 16);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!location.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await api<{ pathway: Pathway }>("/api/pathway", { profile, option: choice, location, radiusKm: radius });
      onPathway(res.pathway);
    } catch (e) {
      setError(guard(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <section>
        <p className="text-sm font-semibold uppercase tracking-wide text-gold">Your goal</p>
        <h1 className="mt-1 text-3xl font-bold">{choice.title}</h1>
        <p className="mt-3 text-lg text-navy/80">
          Now I&apos;ll find real courses near you. Where should I look, and how far can you travel?
        </p>
      </section>

      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <label htmlFor="loc" className="font-semibold">
          Your postcode or town
        </label>
        <p className="text-sm text-navy/60">For example BL1 1AA or Bolton. Used only to find courses near you.</p>
        <input
          id="loc"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="mt-2 w-full rounded-xl border border-navy/20 px-4 py-3 text-base"
          autoComplete="postal-code"
          required
        />

        <fieldset className="mt-5">
          <legend className="font-semibold">How far can you travel?</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {DISTANCES.map((d) => (
              <label
                key={d.km}
                className={`cursor-pointer rounded-xl border px-4 py-3 text-center ${radius === d.km ? "border-gold bg-gold-soft font-semibold" : "border-navy/20"}`}
              >
                <input type="radio" name="radius" className="sr-only" checked={radius === d.km} onChange={() => setRadius(d.km)} />
                {d.label}
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm text-navy/60">Online courses are always included.</p>
        </fieldset>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {busy && (
        <Working
          steps={[
            "Finding your area…",
            "Working out the steps from where you are to your goal…",
            "Searching 83,000 courses from the National Careers Service…",
            "Checking each provider: right course, open to you, contact details…",
            "Picking the best fits and adding dates, costs and contacts…",
          ]}
        />
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="submit"
          disabled={busy || !location.trim()}
          className="flex-1 rounded-2xl bg-navy px-6 py-4 text-lg font-semibold text-white shadow-lg disabled:opacity-50"
        >
          {busy ? "Building your pathway…" : "Build my pathway"}
        </button>
        <button type="button" onClick={onBack} className="rounded-2xl border border-navy/20 px-6 py-4 font-semibold">
          Pick a different goal
        </button>
      </div>
    </form>
  );
}
