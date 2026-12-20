"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatTurn } from "@/lib/conversation";
import type { CareerOption, Cv, Profile, Roles } from "@/lib/schemas";
import RichText from "./RichText";
import Working from "./Working";
import { api, streamChat, useStored } from "./client";

type Tab = "jobs" | "cv" | "interview";

export default function ApplyView({
  profile,
  choice,
  cvText,
  guard,
  cheer,
  onGrow,
  onChangeGoal,
}: {
  profile: Profile;
  choice: CareerOption;
  cvText: string;
  guard: (e: unknown) => string;
  cheer: (title: string, text?: string) => void;
  onGrow: () => void;
  onChangeGoal: () => void;
}) {
  const [tab, setTab, l1] = useStored<Tab>("cp_apply_tab", "jobs");
  // Saved per chosen direction, so switching direction starts fresh.
  const [roles, setRoles, l2] = useStored<{ for: string; data: Roles } | null>("cp_roles", null);
  const [cv, setCv, l3] = useStored<{ for: string; data: Cv } | null>("cp_cv_out", null);
  const [practice, setPractice, l4] = useStored<{ role: string; turns: ChatTurn[] } | null>("cp_interview", null);
  const [where, setWhere, l5] = useStored<string>("cp_where", "");
  if (!(l1 && l2 && l3 && l4 && l5)) return null;

  const myRoles = roles?.for === choice.title ? roles.data : null;
  const myCv = cv?.for === choice.title ? cv.data : null;

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "jobs", label: "1. Jobs to go for" },
    { id: "cv", label: "2. Your CV" },
    { id: "interview", label: "3. Interview practice" },
  ];

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-semibold uppercase tracking-wide text-gold">Apply now</p>
        <h1 className="mt-1 text-3xl font-bold">Let&apos;s get you applying</h1>
        <p className="mt-3 text-lg text-navy/80">
          You chose <strong>{choice.title}</strong>. Here are jobs you already have most of the skills for, a CV to match, and
          a practice interview when you&apos;re ready.
        </p>
      </section>

      <div role="tablist" className="grid grid-cols-3 gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-2 py-3 text-sm font-semibold sm:text-base ${
              tab === t.id ? "bg-navy text-white" : "bg-white text-navy shadow-sm"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "jobs" && (
        <JobsTab
          profile={profile}
          choice={choice}
          roles={myRoles}
          setRoles={(d) => setRoles({ for: choice.title, data: d })}
          where={where}
          setWhere={setWhere}
          guard={guard}
          onNext={() => setTab("cv")}
        />
      )}
      {tab === "cv" && (
        <CvTab
          profile={profile}
          cvText={cvText}
          targets={myRoles ? myRoles.roles.map((r) => r.title) : [choice.title]}
          cv={myCv}
          setCv={(d) => {
            setCv({ for: choice.title, data: d });
            cheer("Your CV is ready 👊", "Read it through and fill in anything in [brackets].");
          }}
          guard={guard}
          onNext={() => setTab("interview")}
        />
      )}
      {tab === "interview" && (
        <InterviewTab
          profile={profile}
          roleOptions={myRoles ? myRoles.roles.map((r) => r.title) : [choice.title]}
          practice={practice}
          setPractice={setPractice}
          guard={guard}
        />
      )}

      <div className="flex flex-col gap-3 border-t border-navy/10 pt-6 sm:flex-row">
        <button onClick={onGrow} className="rounded-2xl border border-navy/20 px-6 py-3 font-semibold">
          Show me courses to grow instead
        </button>
        <button onClick={onChangeGoal} className="rounded-2xl border border-navy/20 px-6 py-3 font-semibold">
          Change my direction
        </button>
      </div>
    </div>
  );
}

// ---------- 1. Jobs ----------
function JobsTab({
  profile,
  choice,
  roles,
  setRoles,
  where,
  setWhere,
  guard,
  onNext,
}: {
  profile: Profile;
  choice: CareerOption;
  roles: Roles | null;
  setRoles: (r: Roles) => void;
  where: string;
  setWhere: (w: string) => void;
  guard: (e: unknown) => string;
  onNext: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [miles, setMiles] = useState(10);
  const asked = useRef(false);

  async function load() {
    setBusy(true);
    setError("");
    try {
      const res = await api<{ roles: Roles }>("/api/roles", { profile, option: choice });
      setRoles(res.roles);
    } catch (e) {
      setError(guard(e));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!roles && !asked.current) {
      asked.current = true;
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!roles)
    return (
      <div className="py-12 text-center">
        {busy && (
          <Working
            steps={[
              "Looking at what you can already do…",
              "Finding jobs, apprenticeships and internships that fit…",
              "Matching your skills to what employers want…",
            ]}
          />
        )}
        {error && (
          <p className="text-red-800">
            {error}{" "}
            <button className="underline" onClick={() => void load()}>
              Try again
            </button>
          </p>
        )}
      </div>
    );

  const place = where.trim();
  return (
    <div className="space-y-4">
      <p className="text-lg">{roles.intro}</p>
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <label htmlFor="where" className="font-semibold">
          Where should the job searches look?
        </label>
        <input
          id="where"
          value={where}
          onChange={(e) => setWhere(e.target.value)}
          placeholder="Postcode or town, for example Bolton"
          className="mt-2 w-full rounded-xl border border-navy/20 px-4 py-3"
        />
        <label htmlFor="miles" className="mt-3 block font-semibold">
          How far?
        </label>
        <select id="miles" value={miles} onChange={(e) => setMiles(Number(e.target.value))} className="mt-2 rounded-xl border border-navy/20 px-4 py-3">
          {[5, 10, 20, 40].map((m) => (
            <option key={m} value={m}>
              Up to {m} miles
            </option>
          ))}
        </select>
      </div>
      <p className="text-sm text-navy/70">
        Job searches only show adverts posted in the last 14 days, so employers are still reading applications.
        Apprenticeships show the newest first.
      </p>
      <ul className="space-y-4">
        {roles.roles.map((r) => (
          <li key={r.title} className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">{r.title}</h2>
              <span className="rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold">{TYPE_LABEL[r.type ?? "job"]}</span>
            </div>
            <p className="mt-2">{r.why_you_fit}</p>
            <h3 className="mt-3 font-semibold">Skills you bring</h3>
            <ul className="mt-1 space-y-1">
              {r.transferable.map((t) => (
                <li key={t.skill}>
                  ⭐ <strong>{t.skill}:</strong> <span className="text-navy/80">{t.proof}</span>
                </li>
              ))}
            </ul>
            {r.honest_gap && (
              <p className="mt-3 rounded-xl bg-gold-soft p-3 text-sm">
                <strong>Worth knowing:</strong> {r.honest_gap}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {searchLinks(r.type ?? "job", r.search_terms, place, miles).map((l, i) => (
                <a
                  key={l.href}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={i === 0 ? "rounded-xl bg-navy px-4 py-2 font-semibold text-white" : "rounded-xl border border-navy/30 px-4 py-2 font-semibold"}
                >
                  {l.label}
                </a>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <button onClick={onNext} className="w-full rounded-2xl bg-gold px-6 py-3 font-semibold text-navy sm:w-auto">
        Next: write my CV for these jobs
      </button>
    </div>
  );
}

const TYPE_LABEL: Record<Roles["roles"][number]["type"], string> = {
  job: "Job",
  apprenticeship: "Apprenticeship",
  internship: "Internship",
};

// Searches that only show recent adverts (14 days), so the job is very likely still open.
function searchLinks(type: Roles["roles"][number]["type"], terms: string, place: string, miles: number) {
  const q = encodeURIComponent(terms);
  const l = encodeURIComponent(place);
  const workHub = `https://www.jobs.service.gov.uk/jobs/search?keywords=${q}&postingDateRange=14${place ? `&location=${l}&milesFromPostcode=${miles}` : ""}`;
  const indeed = `https://uk.indeed.com/jobs?q=${q}&fromage=14${place ? `&l=${l}&radius=${miles}` : ""}`;
  const appr = `https://www.findapprenticeship.service.gov.uk/apprenticeships?searchTerm=${q}&sort=AgeAsc${place ? `&location=${l}&distance=${Math.min(miles, 40)}` : ""}`;
  if (type === "apprenticeship")
    return [
      { label: "Search Find an apprenticeship", href: appr },
      { label: "Search gov.uk Find a job", href: workHub },
    ];
  return [
    { label: "Search gov.uk Find a job", href: workHub },
    { label: "Search Indeed", href: indeed },
    ...(type === "internship" ? [] : [{ label: "Apprenticeships like this", href: appr }]),
  ];
}

// ---------- 2. CV ----------
function cvAsText(name: string, cv: Cv): string {
  const lines = [name.toUpperCase(), cv.headline, "", "PROFILE", cv.profile, "", "KEY SKILLS", ...cv.key_skills.map((s) => `• ${s}`), "", "EXPERIENCE"];
  for (const e of cv.experience) {
    lines.push(`${e.role}, ${e.where} (${e.when})`, ...e.bullets.map((b) => `• ${b}`), "");
  }
  if (cv.qualifications.length) lines.push("QUALIFICATIONS", ...cv.qualifications.map((q) => `• ${q}`), "");
  if (cv.extras.length) lines.push("ADDITIONAL INFORMATION", ...cv.extras.map((x) => `• ${x}`), "");
  return lines.join("\n").trim();
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function downloadWord(name: string, cv: Cv) {
  const li = (xs: string[]) => `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const html = `<html><head><meta charset="utf-8"><title>CV</title><style>
body{font-family:Calibri,Arial,sans-serif;font-size:11pt}h1{font-size:20pt;margin:0}h2{font-size:13pt;color:#0f1f3d;border-bottom:1px solid #c9a227;margin-top:14pt}p{margin:4pt 0}
</style></head><body>
<h1>${esc(name)}</h1><p><b>${esc(cv.headline)}</b></p><p>[Phone] · [Email] · [Town]</p>
<h2>Profile</h2><p>${esc(cv.profile)}</p>
<h2>Key skills</h2>${li(cv.key_skills)}
<h2>Experience</h2>${cv.experience.map((e) => `<p><b>${esc(e.role)}</b>, ${esc(e.where)} <i>(${esc(e.when)})</i></p>${li(e.bullets)}`).join("")}
${cv.qualifications.length ? `<h2>Qualifications</h2>${li(cv.qualifications)}` : ""}
${cv.extras.length ? `<h2>Additional information</h2>${li(cv.extras)}` : ""}
</body></html>`;
  const url = URL.createObjectURL(new Blob(["\ufeff", html], { type: "application/msword" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name.replace(/[^a-z0-9]+/gi, "-") || "My"}-CV.doc`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function CvTab({
  profile,
  cvText,
  targets,
  cv,
  setCv,
  guard,
  onNext,
}: {
  profile: Profile;
  cvText: string;
  targets: string[];
  cv: Cv | null;
  setCv: (c: Cv) => void;
  guard: (e: unknown) => string;
  onNext: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const name = profile.first_name ? `${profile.first_name} [Surname]` : "[Your name]";

  async function write() {
    setBusy(true);
    setError("");
    try {
      const res = await api<{ cv: Cv }>("/api/cv-write", { profile, cvText, targets });
      setCv(res.cv);
    } catch (e) {
      setError(guard(e));
    } finally {
      setBusy(false);
    }
  }

  if (!cv)
    return (
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-xl font-semibold">A CV for these jobs</h2>
        <p className="mt-2 text-navy/80">
          I&apos;ll write a CV aimed at {targets.slice(0, 3).join(", ")}
          {cvText ? ", using your uploaded CV and" : " using"} what you&apos;ve told me. I won&apos;t make anything up. Where I
          don&apos;t know something, like dates, I&apos;ll leave a [gap] for you to fill in.
        </p>
        <button onClick={write} disabled={busy} className="mt-4 rounded-xl bg-navy px-5 py-3 font-semibold text-white disabled:opacity-50">
          {busy ? "Writing your CV… about 30 seconds" : "Write my CV"}
        </button>
        {error && <p className="mt-2 text-sm text-red-800">{error}</p>}
      </div>
    );

  return (
    <div className="space-y-4">
      <article className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-2xl font-bold">{name}</h2>
        <p className="font-semibold text-navy/80">{cv.headline}</p>
        <h3 className="mt-4 border-b border-gold pb-1 font-semibold">Profile</h3>
        <p className="mt-2">{cv.profile}</p>
        <h3 className="mt-4 border-b border-gold pb-1 font-semibold">Key skills</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {cv.key_skills.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <h3 className="mt-4 border-b border-gold pb-1 font-semibold">Experience</h3>
        {cv.experience.map((e, i) => (
          <div key={i} className="mt-3">
            <p>
              <strong>{e.role}</strong>, {e.where} <span className="text-navy/60">({e.when})</span>
            </p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {e.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        ))}
        {cv.qualifications.length > 0 && (
          <>
            <h3 className="mt-4 border-b border-gold pb-1 font-semibold">Qualifications</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {cv.qualifications.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          </>
        )}
        {cv.extras.length > 0 && (
          <>
            <h3 className="mt-4 border-b border-gold pb-1 font-semibold">Additional information</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {cv.extras.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </>
        )}
      </article>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => downloadWord(name, cv)} className="rounded-xl bg-navy px-5 py-3 font-semibold text-white">
          Download as Word
        </button>
        <button
          onClick={async () => {
            await navigator.clipboard.writeText(cvAsText(name, cv));
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="rounded-xl border border-navy/30 px-5 py-3 font-semibold"
        >
          {copied ? "Copied ✓" : "Copy the text"}
        </button>
        <button onClick={write} disabled={busy} className="rounded-xl border border-navy/30 px-5 py-3 font-semibold disabled:opacity-50">
          {busy ? "Rewriting…" : "Write it again"}
        </button>
      </div>
      {error && <p className="text-sm text-red-800">{error}</p>}

      <section className="rounded-2xl border border-gold bg-gold-soft p-5">
        <h3 className="font-semibold">Before you send it</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Fill in anything in [square brackets], like your surname, phone, email and dates.</li>
          {cv.tips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <button onClick={onNext} className="w-full rounded-2xl bg-gold px-6 py-3 font-semibold text-navy sm:w-auto">
        Next: practise for an interview
      </button>
    </div>
  );
}

// ---------- 3. Interview practice ----------
function InterviewTab({
  profile,
  roleOptions,
  practice,
  setPractice,
  guard,
}: {
  profile: Profile;
  roleOptions: string[];
  practice: { role: string; turns: ChatTurn[] } | null;
  setPractice: (p: { role: string; turns: ChatTurn[] } | null) => void;
  guard: (e: unknown) => string;
}) {
  const [role, setRole] = useState(practice?.role ?? roleOptions[0] ?? "");
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState<string | null>(null);
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (practice) bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [practice, streaming]);

  async function send(forRole: string, history: ChatTurn[]) {
    setError("");
    setStreaming("");
    try {
      const full = await streamChat("/api/interview", { turns: history, profile, role: forRole }, (t) => setStreaming(t));
      setPractice({ role: forRole, turns: [...history, { role: "assistant", text: full }] });
    } catch (e) {
      setError(guard(e));
      setPractice({ role: forRole, turns: history });
    } finally {
      setStreaming(null);
    }
  }

  if (!practice || practice.turns.length === 0)
    return (
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-xl font-semibold">Practise an interview</h2>
        <p className="mt-2 text-navy/80">
          I&apos;ll ask you 5 real interview questions, one at a time. After each answer I&apos;ll tell you what was good and
          how to make it even stronger. Nobody else sees this.
        </p>
        <label htmlFor="role" className="mt-4 block font-semibold">
          Which job?
        </label>
        <input
          id="role"
          list="role-options"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="mt-2 w-full rounded-xl border border-navy/20 px-4 py-3"
        />
        <datalist id="role-options">
          {roleOptions.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
        <button
          onClick={() => role.trim() && void send(role.trim(), [])}
          disabled={!role.trim() || streaming !== null}
          className="mt-4 rounded-xl bg-navy px-5 py-3 font-semibold text-white disabled:opacity-50"
        >
          {streaming !== null ? "Starting…" : "Start my practice interview"}
        </button>
        {error && <p className="mt-2 text-sm text-red-800">{error}</p>}
      </div>
    );

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || streaming !== null || !practice) return;
    setDraft("");
    const history = [...practice.turns, { role: "user" as const, text }];
    setPractice({ role: practice.role, turns: history });
    void send(practice.role, history);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">Practice interview: {practice.role}</p>
        <button onClick={() => setPractice(null)} className="text-sm underline">
          Start a new one
        </button>
      </div>
      <div className="space-y-3" aria-live="polite">
        {practice.turns.map((t, i) => (
          <Bubble key={i} mine={t.role === "user"} text={t.text} />
        ))}
        {streaming !== null && (streaming ? <Bubble mine={false} text={streaming} /> : <p className="text-navy/60">Thinking…</p>)}
        <div ref={bottom} />
      </div>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <form onSubmit={submit} className="sticky bottom-0 -mx-4 border-t border-navy/10 bg-cream/95 px-4 py-3 backdrop-blur">
        <label htmlFor="answer" className="sr-only">
          Your answer
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id="answer"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit(e);
              }
            }}
            rows={3}
            placeholder="Answer as you would in the interview…"
            className="flex-1 resize-none rounded-2xl border border-navy/20 bg-white px-4 py-3 text-base focus:border-gold focus:outline-none"
          />
          <button type="submit" disabled={!draft.trim() || streaming !== null} className="h-[3.25rem] rounded-2xl bg-gold px-5 font-semibold text-navy disabled:opacity-40">
            Send
          </button>
        </div>
      </form>
    </div>
  );
}

function Bubble({ mine, text }: { mine: boolean; text: string }) {
  if (!text.trim()) return null;
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 leading-relaxed shadow-sm ${
          mine ? "rounded-br-md bg-navy text-white" : "rounded-bl-md bg-white"
        }`}
      >
        <RichText text={text} />
      </div>
    </div>
  );
}
