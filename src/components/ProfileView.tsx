"use client";

import { useState } from "react";
import type { Profile } from "@/lib/schemas";

export default function ProfileView({
  profile,
  setProfile,
  onConfirm,
  onBack,
}: {
  profile: Profile;
  setProfile: (p: Profile) => void;
  onConfirm: () => void;
  onBack: () => void;
}) {
  const [editing, setEditing] = useState<number | null>(null);

  function updateStrength(i: number, field: "name" | "evidence", value: string) {
    const strengths = profile.strengths.map((s, j) => (j === i ? { ...s, [field]: value } : s));
    setProfile({ ...profile, strengths });
  }
  function removeStrength(i: number) {
    setProfile({ ...profile, strengths: profile.strengths.filter((_, j) => j !== i) });
  }
  function removeFrom(key: "motivators" | "enjoyed" | "drained_by" | "deal_breakers" | "qualifications", i: number) {
    setProfile({ ...profile, [key]: profile[key].filter((_, j) => j !== i) });
  }

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-semibold uppercase tracking-wide text-gold">Your strengths profile</p>
        <h1 className="mt-1 text-3xl font-bold">{profile.first_name ? `${profile.first_name}, here's what I heard` : "Here's what I heard"}</h1>
        <p className="mt-3 text-lg text-navy/80">{profile.summary}</p>
        <p className="mt-3 rounded-xl bg-gold-soft px-4 py-3 font-medium">👊 {profile.fist_bump}</p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Your strengths</h2>
        <p className="text-sm text-navy/70">Each one comes with the proof. Change anything that isn&apos;t right.</p>
        <ul className="mt-3 space-y-3">
          {profile.strengths.map((s, i) => (
            <li key={i} className="rounded-2xl bg-white p-4 shadow-sm">
              {editing === i ? (
                <div className="space-y-2">
                  <input
                    value={s.name}
                    onChange={(e) => updateStrength(i, "name", e.target.value)}
                    className="w-full rounded-lg border border-navy/20 px-3 py-2 font-semibold"
                    aria-label="Strength"
                  />
                  <textarea
                    value={s.evidence}
                    onChange={(e) => updateStrength(i, "evidence", e.target.value)}
                    rows={3}
                    className="w-full rounded-lg border border-navy/20 px-3 py-2 text-sm"
                    aria-label="Evidence"
                  />
                  <button onClick={() => setEditing(null)} className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white">
                    Done
                  </button>
                </div>
              ) : (
                <>
                  <p className="font-semibold">⭐ {s.name}</p>
                  <p className="mt-1 text-sm text-navy/75">{s.evidence}</p>
                  <div className="mt-2 flex gap-4 text-sm">
                    <button onClick={() => setEditing(i)} className="underline">
                      Change
                    </button>
                    <button onClick={() => removeStrength(i)} className="text-navy/60 underline">
                      That&apos;s not me
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <ListCard title="What motivates you" items={profile.motivators} onRemove={(i) => removeFrom("motivators", i)} />
        <ListCard title="What you enjoy" items={profile.enjoyed} onRemove={(i) => removeFrom("enjoyed", i)} />
        <ListCard title="What drains you" items={profile.drained_by} onRemove={(i) => removeFrom("drained_by", i)} />
        <ListCard title="Definitely not for you" items={profile.deal_breakers} onRemove={(i) => removeFrom("deal_breakers", i)} />
      </div>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="font-semibold">What works for you</h2>
        <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
          {(
            [
              ["Hours", profile.practical.hours],
              ["Travel", profile.practical.travel],
              ["Environment", profile.practical.environment],
              ["Other", profile.practical.other],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-navy/60">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {(profile.experience.length > 0 || profile.qualifications.length > 0) && (
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-semibold">Experience and qualifications</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {profile.experience.map((x, i) => (
              <li key={`e${i}`}>
                {x.role}
                {x.where ? `, ${x.where}` : ""}
                {x.when ? ` (${x.when})` : ""}
              </li>
            ))}
            {profile.qualifications.map((q, i) => (
              <li key={`q${i}`} className="flex items-center justify-between gap-2">
                <span>🎓 {q}</span>
                <button onClick={() => removeFrom("qualifications", i)} className="text-xs text-navy/50 underline">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button onClick={onConfirm} className="flex-1 rounded-2xl bg-navy px-6 py-4 text-lg font-semibold text-white shadow-lg">
          Yes, that&apos;s me. Show me career options
        </button>
        <button onClick={onBack} className="rounded-2xl border border-navy/20 px-6 py-4 font-semibold">
          Back to the chat
        </button>
      </div>
    </div>
  );
}

function ListCard({ title, items, onRemove }: { title: string; items: string[]; onRemove: (i: number) => void }) {
  if (items.length === 0) return null;
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-2 space-y-1.5 text-sm">
        {items.map((x, i) => (
          <li key={i} className="flex items-start justify-between gap-2">
            <span>{x}</span>
            <button onClick={() => onRemove(i)} aria-label={`Remove ${x}`} className="text-navy/40 hover:text-navy">
              ✕
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
