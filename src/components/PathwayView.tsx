"use client";

import { useEffect, useRef, useState } from "react";
import type { CourseCard, Email, Pathway, PathwayStep, Profile } from "@/lib/schemas";
import { api } from "./client";

const KIND_LABEL: Record<PathwayStep["kind"], string> = {
  course: "Course",
  card_or_check: "Card or check",
  experience: "Experience",
  skill: "Skill",
  cv: "CV",
  apply: "Apply",
};

const STEP_CHEERS = [
  "One step closer 👊",
  "Look at you go 👊",
  "That's real progress 👊",
  "Another one done 👊",
];

export default function PathwayView({
  profile,
  pathway,
  done,
  setDone,
  cheer,
  guard,
  onChangeGoal,
  onRebuild,
  onApply,
}: {
  profile: Profile;
  pathway: Pathway;
  done: number[];
  setDone: (d: number[]) => void;
  cheer: (title: string, text?: string) => void;
  guard: (e: unknown) => string;
  onChangeGoal: () => void;
  onRebuild: () => void;
  onApply: () => void;
}) {
  const [emailFor, setEmailFor] = useState<CourseCard | null>(null);
  const pct = Math.round((done.length / Math.max(pathway.steps.length, 1)) * 100);

  function toggle(i: number) {
    if (done.includes(i)) {
      setDone(done.filter((x) => x !== i));
      return;
    }
    const next = [...done, i];
    setDone(next);
    if (next.length === pathway.steps.length) cheer("Pathway complete 👊🎉", "You did it. Time to go for that job.");
    else cheer(STEP_CHEERS[next.length % STEP_CHEERS.length], `${pathway.steps.length - next.length} steps to go.`);
  }

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-semibold uppercase tracking-wide text-gold">Your pathway</p>
        <h1 className="mt-1 text-3xl font-bold">{pathway.goal}</h1>
        <p className="mt-3 text-lg text-navy/80">{pathway.encouragement}</p>
        <div className="mt-4">
          <div className="flex justify-between text-sm font-medium">
            <span>
              {done.length} of {pathway.steps.length} steps done
            </span>
            <span>{pct}%</span>
          </div>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-navy/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </section>

      <ol className="space-y-4">
        {pathway.steps.map((s, i) => (
          <li key={i} className={`rounded-2xl bg-white p-5 shadow-sm ${done.includes(i) ? "opacity-70" : ""}`}>
            <div className="flex items-start gap-3">
              <button
                onClick={() => toggle(i)}
                aria-label={done.includes(i) ? `Mark step ${i + 1} as not done` : `Mark step ${i + 1} as done`}
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 font-bold ${
                  done.includes(i) ? "border-gold bg-gold text-navy" : "border-navy/30 text-navy/50"
                }`}
              >
                {done.includes(i) ? "✓" : i + 1}
              </button>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className={`text-lg font-semibold ${done.includes(i) ? "line-through" : ""}`}>{s.title}</h2>
                  <span className="rounded-full bg-navy/5 px-2.5 py-0.5 text-xs font-medium">{KIND_LABEL[s.kind]}</span>
                  <span className="text-xs text-navy/50">Aim: within {s.target_weeks} weeks</span>
                </div>
                <p className="mt-1">{s.why}</p>
                <p className="mt-2 text-sm text-navy/75">
                  <span className="font-semibold">How: </span>
                  {s.how}
                </p>

                {s.courses.length > 0 && (
                  <div className="mt-4 space-y-3">
                    <p className="text-sm font-semibold">Real courses I found for you</p>
                    {s.courses.map((c) => (
                      <Course key={c.course_run_id} c={c} onEmail={() => setEmailFor(c)} />
                    ))}
                  </div>
                )}
                {s.kind === "course" && s.courses.length === 0 && s.no_match_advice && (
                  <p className="mt-3 rounded-xl bg-gold-soft p-3 text-sm">{s.no_match_advice}</p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      <p className="text-xs text-navy/60">
        Courses near {pathway.location_label}, from the National Careers Service course directory
        {pathway.data_month ? ` (${pathway.data_month})` : ""}. Dates, prices and funding can change, so always check with the provider.
      </p>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button onClick={onRebuild} className="rounded-2xl border border-navy/20 px-6 py-3 font-semibold">
          Search a different area
        </button>
        <button onClick={onApply} className="rounded-2xl bg-navy px-6 py-3 font-semibold text-white">
          Apply now: jobs, CV and interview practice
        </button>
        <button onClick={onChangeGoal} className="rounded-2xl border border-navy/20 px-6 py-3 font-semibold">
          Change my goal
        </button>
      </div>

      {emailFor && (
        <EmailModal
          course={emailFor}
          profile={profile}
          goal={pathway.goal}
          guard={guard}
          onClose={() => setEmailFor(null)}
          onSent={() => cheer("Email ready to send 👊", "You've just done what most people put off for months.")}
        />
      )}
    </div>
  );
}

function Course({ c, onEmail }: { c: CourseCard; onEmail: () => void }) {
  return (
    <div className="rounded-xl border border-navy/10 bg-cream p-4">
      <p className="font-semibold">{c.course_name}</p>
      <p className="text-sm text-navy/70">{c.provider}</p>
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <Key k="Starts" v={c.start} />
        <Key k="Ends" v={c.end ?? "Ask the provider"} />
        <Key k="Cost" v={c.cost} />
        <Key k="Length" v={c.duration} />
      </div>
      <p className="mt-2 text-sm">{c.reason}</p>
      <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm">
        <Row k="Where" v={`${c.where}${c.distance_km != null && c.where !== "Online" ? ` (${milesText(c.distance_km)})` : ""}`} />
        <Row k="How" v={`${c.delivery}${c.schedule !== "Ask the provider" ? `, ${c.schedule}` : ""}`} />
        <Row k="Enrol" v={c.enrol ?? "Contact the provider to enrol"} />
      </dl>
      {c.funding.map((f) => (
        <p key={f} className="mt-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-900">
          💷 {f}
        </p>
      ))}
      {c.entry_requirements && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-navy/70">Entry requirements</summary>
          <p className="mt-1">{c.entry_requirements}</p>
        </details>
      )}
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        {c.phone && (
          <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="rounded-lg border border-navy/20 bg-white px-3 py-2">
            📞 {c.phone}
          </a>
        )}
        {c.email && (
          <span className="rounded-lg border border-navy/20 bg-white px-3 py-2">✉️ {c.email}</span>
        )}
        {c.website && (
          <a href={c.website.startsWith("http") ? c.website : `https://${c.website}`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-navy/20 bg-white px-3 py-2">
            🌐 Course page
          </a>
        )}
      </div>
      <button onClick={onEmail} className="mt-3 rounded-xl bg-gold px-4 py-2.5 font-semibold text-navy">
        Draft an enquiry email
      </button>
    </div>
  );
}

function Key({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-lg bg-white px-3 py-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-navy/50">{k}</p>
      <p className="font-medium">{v}</p>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-2">
      <dt className="w-14 shrink-0 text-navy/60">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function EmailModal({
  course,
  profile,
  goal,
  guard,
  onClose,
  onSent,
}: {
  course: CourseCard;
  profile: Profile;
  goal: string;
  guard: (e: unknown) => string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [email, setEmail] = useState<Email | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function draft() {
    setBusy(true);
    setError("");
    try {
      const res = await api<{ email: Email }>("/api/email", { profile, goal, course });
      setEmail(res.email);
    } catch (e) {
      setError(guard(e));
    } finally {
      setBusy(false);
    }
  }

  const asked = useRef(false);
  useEffect(() => {
    if (!asked.current) {
      asked.current = true;
      void draft();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mailto = email
    ? `mailto:${course.email ?? ""}?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`
    : "#";

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-navy/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="email-title">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <h2 id="email-title" className="text-xl font-semibold">
            Enquiry to {course.provider}
          </h2>
          <button onClick={onClose} aria-label="Close" className="text-2xl leading-none text-navy/50">
            ×
          </button>
        </div>
        {busy && <p className="mt-4">Writing your email…</p>}
        {error && <p className="mt-4 text-sm text-red-800">{error}</p>}
        {email && (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-navy/70">Check it and change anything you like. It sends from your own email, not from CareerPilot.</p>
            <label className="block text-sm font-semibold">
              To
              <input readOnly value={course.email ?? "No email listed: use the phone number or course page"} className="mt-1 w-full rounded-lg border border-navy/20 bg-cream px-3 py-2 font-normal" />
            </label>
            <label className="block text-sm font-semibold">
              Subject
              <input
                value={email.subject}
                onChange={(e) => setEmail({ ...email, subject: e.target.value })}
                className="mt-1 w-full rounded-lg border border-navy/20 px-3 py-2 font-normal"
              />
            </label>
            <label className="block text-sm font-semibold">
              Message
              <textarea
                value={email.body}
                onChange={(e) => setEmail({ ...email, body: e.target.value })}
                rows={10}
                className="mt-1 w-full rounded-lg border border-navy/20 px-3 py-2 font-normal"
              />
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              {course.email && (
                <a href={mailto} onClick={onSent} className="flex-1 rounded-xl bg-navy px-4 py-3 text-center font-semibold text-white">
                  Open in my email app
                </a>
              )}
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(`Subject: ${email.subject}\n\n${email.body}`);
                  setCopied(true);
                  onSent();
                }}
                className="flex-1 rounded-xl border border-navy/20 px-4 py-3 font-semibold"
              >
                {copied ? "Copied ✓" : "Copy the email"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function milesText(km: number): string {
  const m = Math.round(km * 0.621);
  return m < 1 ? "under a mile" : m === 1 ? "about 1 mile" : `about ${m} miles`;
}
