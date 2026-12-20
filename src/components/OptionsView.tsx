"use client";

import { useEffect, useRef, useState } from "react";
import type { CareerOption, Options, Profile } from "@/lib/schemas";
import { api } from "./client";
import Working from "./Working";

const DISTANCE_STYLE: Record<CareerOption["distance"], string> = {
  "ready now": "bg-green-100 text-green-800",
  "a few months": "bg-amber-100 text-amber-900",
  "a year or more": "bg-sky-100 text-sky-900",
};

export default function OptionsView({
  profile,
  options,
  setOptions,
  onChoose,
  guard,
}: {
  profile: Profile;
  options: Options | null;
  setOptions: (o: Options) => void;
  onChoose: (o: CareerOption, route: "grow" | "apply") => void;
  guard: (e: unknown) => string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [steer, setSteer] = useState("");
  const asked = useRef(false);

  async function load(more: boolean) {
    setBusy(true);
    setError("");
    try {
      const res = await api<{ options: Options }>("/api/options", {
        profile,
        exclude: more ? options?.options.map((o) => o.title) : undefined,
        steer: more ? steer : undefined,
      });
      setOptions(res.options);
      setSteer("");
    } catch (e) {
      setError(guard(e));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!options && !asked.current) {
      asked.current = true;
      void load(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!options)
    return (
      <div className="py-16 text-center">
        {busy && (
          <Working
            steps={[
              "Reading your strengths profile…",
              "Matching your strengths to jobs, apprenticeships and courses…",
              "Checking hours, travel and pay against what you need…",
              "Writing up your options…",
            ]}
          />
        )}
        {error && (
          <p className="text-red-800">
            {error}{" "}
            <button className="underline" onClick={() => void load(false)}>
              Try again
            </button>
          </p>
        )}
      </div>
    );

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-semibold uppercase tracking-wide text-gold">Career options</p>
        <h1 className="mt-1 text-3xl font-bold">Directions that fit you</h1>
        <p className="mt-3 text-lg text-navy/80">{options.intro}</p>
      </section>

      <ul className="space-y-4">
        {options.options.map((o) => (
          <li key={o.title} className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">{o.title}</h2>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${DISTANCE_STYLE[o.distance]}`}>
                {o.distance === "ready now" ? "You could start soon" : `About ${o.distance} away`}
              </span>
            </div>
            <p className="mt-2">{o.why_it_fits}</p>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-medium text-navy/80">More about this job</summary>
              <dl className="mt-2 space-y-2">
                <div>
                  <dt className="font-semibold">A typical day</dt>
                  <dd className="text-navy/80">{o.typical_day}</dd>
                </div>
                <div>
                  <dt className="font-semibold">Pay</dt>
                  <dd className="text-navy/80">{o.pay_guide}</dd>
                </div>
                <div>
                  <dt className="font-semibold">How people get in</dt>
                  <dd className="text-navy/80">{o.entry_routes}</dd>
                </div>
                {o.gaps.length > 0 && (
                  <div>
                    <dt className="font-semibold">What you&apos;d need to gain</dt>
                    <dd className="text-navy/80">{o.gaps.join(", ")}</dd>
                  </div>
                )}
                {o.watch_out && (
                  <div>
                    <dt className="font-semibold">Worth knowing</dt>
                    <dd className="text-navy/80">{o.watch_out}</dd>
                  </div>
                )}
              </dl>
              <a
                href="https://nationalcareers.service.gov.uk/explore-careers"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-navy underline"
              >
                Check pay and job details on the National Careers Service
              </a>
            </details>
            <p className="mt-4 text-sm font-semibold">This is my direction. What next?</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <button onClick={() => onChoose(o, "apply")} className={`rounded-xl px-4 py-3 text-left font-semibold ${o.distance === "ready now" ? "bg-navy text-white" : "border border-navy/30"}`}>
                Apply now
                <span className="block text-sm font-normal opacity-80">Jobs I can go for today, my CV and interview practice</span>
              </button>
              <button onClick={() => onChoose(o, "grow")} className={`rounded-xl px-4 py-3 text-left font-semibold ${o.distance === "ready now" ? "border border-navy/30" : "bg-navy text-white"}`}>
                Grow my skills
                <span className="block text-sm font-normal opacity-80">A step-by-step pathway with real courses near me</span>
              </button>
            </div>
          </li>
        ))}
      </ul>

      <section className="rounded-2xl border border-navy/10 bg-white p-5">
        <h2 className="font-semibold">None of these feel right?</h2>
        <label htmlFor="steer" className="mt-1 block text-sm text-navy/70">
          Tell me what you&apos;d like instead (optional), for example &quot;something outdoors&quot; or &quot;I&apos;ve always wondered about
          nursing&quot;.
        </label>
        <input
          id="steer"
          value={steer}
          onChange={(e) => setSteer(e.target.value)}
          className="mt-2 w-full rounded-xl border border-navy/20 px-4 py-3"
        />
        <button
          onClick={() => void load(true)}
          disabled={busy}
          className="mt-3 rounded-xl border border-navy/30 px-5 py-3 font-semibold disabled:opacity-50"
        >
          {busy ? "Thinking…" : "Show me different options"}
        </button>
        {error && <p className="mt-2 text-sm text-red-800">{error}</p>}
      </section>
    </div>
  );
}
