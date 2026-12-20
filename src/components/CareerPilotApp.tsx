"use client";

import Image from "next/image";
import { useCallback, useState } from "react";
import type { ChatTurn } from "@/lib/conversation";
import type { CareerOption, Options, Pathway, Profile } from "@/lib/schemas";
import { NeedsPasscode, getPasscode, setPasscode, useStored } from "./client";
import Welcome from "./Welcome";
import Chat from "./Chat";
import ProfileView from "./ProfileView";
import OptionsView from "./OptionsView";
import LocationForm from "./LocationForm";
import PathwayView from "./PathwayView";
import ApplyView from "./ApplyView";
import { Toast, type ToastMsg } from "./Toast";

export type Stage = "welcome" | "chat" | "profile" | "options" | "location" | "pathway" | "apply";

const STAGES: Array<{ id: Stage; label: string }> = [
  { id: "chat", label: "Get to know you" },
  { id: "profile", label: "Your strengths" },
  { id: "options", label: "Career options" },
  { id: "pathway", label: "Your next steps" },
];

export default function CareerPilotApp() {
  const [stage, setStage, loaded] = useStored<Stage>("cp_stage", "welcome");
  const [cvText, setCvText] = useStored<string>("cp_cv", "");
  const [turns, setTurns] = useStored<ChatTurn[]>("cp_turns", []);
  const [profile, setProfile] = useStored<Profile | null>("cp_profile", null);
  const [options, setOptions] = useStored<Options | null>("cp_options", null);
  const [choice, setChoice] = useStored<CareerOption | null>("cp_choice", null);
  const [pathway, setPathway] = useStored<Pathway | null>("cp_pathway", null);
  const [done, setDone] = useStored<number[]>("cp_done", []);
  const [lastRoute, setLastRoute] = useStored<"grow" | "apply">("cp_route", "grow");
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const [askPass, setAskPass] = useState(false);

  const cheer = useCallback((title: string, text?: string) => setToast({ id: Date.now(), title, text }), []);

  // Any API error that means "no passcode" opens the passcode box.
  const guard = useCallback((e: unknown): string => {
    if (e instanceof NeedsPasscode) {
      setAskPass(true);
      return "Please enter the tester passcode, then try again.";
    }
    return e instanceof Error ? e.message : "Something went wrong. Please try again.";
  }, []);

  function startAgain() {
    if (!confirm("Start again from the beginning? This clears everything saved on this device.")) return;
    setCvText("");
    setTurns([]);
    setProfile(null);
    setOptions(null);
    setChoice(null);
    setPathway(null);
    setDone([]);
    setLastRoute("grow");
    for (const k of ["cp_roles", "cp_cv_out", "cp_interview", "cp_apply_tab"]) localStorage.removeItem(k);
    setStage("welcome");
  }

  if (!loaded) return null;

  const stageIndex = STAGES.findIndex((s) => s.id === (stage === "location" || stage === "apply" ? "pathway" : stage));

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-gold/30 bg-white/80 backdrop-blur sticky top-0 z-20">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <button onClick={() => setStage("welcome")} className="flex items-center gap-2" aria-label="CareerPilot home">
            <Image src="/compass.png" alt="" width={36} height={38} priority />
            <span className="text-lg font-bold tracking-tight">
              CAREER<span className="text-gold">PILOT</span>
            </span>
          </button>
          {stage !== "welcome" && (
            <button onClick={startAgain} className="text-sm text-navy/60 underline underline-offset-2 hover:text-navy">
              Start again
            </button>
          )}
        </div>
        {stage !== "welcome" && (
          <nav aria-label="Progress" className="mx-auto max-w-3xl px-4 pb-3">
            <ol className="flex gap-1.5">
              {STAGES.map((s, i) => (
                <li key={s.id} className="flex-1">
                  <div className={`h-1.5 rounded-full ${i <= stageIndex ? "bg-gold" : "bg-navy/10"}`} />
                  <span className={`mt-1 hidden text-xs sm:block ${i === stageIndex ? "font-semibold" : "text-navy/50"}`}>
                    {s.label}
                  </span>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        {stage === "welcome" && (
          <Welcome
            hasProgress={turns.length > 0}
            cvText={cvText}
            setCvText={setCvText}
            guard={guard}
            onStart={() =>
              setStage(profile ? (lastRoute === "apply" && choice ? "apply" : pathway ? "pathway" : options ? "options" : "profile") : "chat")
            }
          />
        )}
        {stage === "chat" && (
          <Chat
            turns={turns}
            setTurns={setTurns}
            cvText={cvText}
            guard={guard}
            onProfile={(p) => {
              setProfile(p);
              setOptions(null);
              setStage("profile");
              cheer("That took real honesty 👊", "Now I know what makes you tick. Have a look at your strengths.");
            }}
          />
        )}
        {stage === "profile" && profile && (
          <ProfileView
            profile={profile}
            setProfile={setProfile}
            onBack={() => setStage("chat")}
            onConfirm={() => {
              setStage("options");
              cheer("Strengths confirmed 👊", "Most people undersell themselves. You just stopped.");
            }}
          />
        )}
        {stage === "options" && profile && (
          <OptionsView
            profile={profile}
            options={options}
            setOptions={setOptions}
            guard={guard}
            onChoose={(o, route) => {
              if (choice?.title !== o.title) {
                setPathway(null);
                setDone([]);
              }
              setChoice(o);
              setLastRoute(route);
              setStage(route === "apply" ? "apply" : "location");
              cheer("You've got a direction 👊", "That's the hardest part done.");
            }}
          />
        )}
        {stage === "location" && profile && choice && (
          <LocationForm
            profile={profile}
            choice={choice}
            guard={guard}
            onBack={() => setStage("options")}
            onPathway={(p) => {
              setPathway(p);
              setStage("pathway");
            }}
          />
        )}
        {stage === "pathway" && profile && pathway && (
          <PathwayView
            profile={profile}
            pathway={pathway}
            done={done}
            setDone={setDone}
            cheer={cheer}
            guard={guard}
            onChangeGoal={() => setStage("options")}
            onRebuild={() => setStage("location")}
            onApply={() => {
              setLastRoute("apply");
              setStage("apply");
            }}
          />
        )}
        {stage === "apply" && profile && choice && (
          <ApplyView
            profile={profile}
            choice={choice}
            cvText={cvText}
            guard={guard}
            cheer={cheer}
            onGrow={() => {
              setLastRoute("grow");
              setStage(pathway ? "pathway" : "location");
            }}
            onChangeGoal={() => setStage("options")}
          />
        )}
      </main>

      <footer className="border-t border-navy/10 py-4 text-center text-xs text-navy/50">
        CareerPilot test version. Your answers are saved on this device only. Course data: National Careers Service
        (Open Government Licence).
      </footer>

      {toast && <Toast key={toast.id} msg={toast} onDone={() => setToast(null)} />}
      {askPass && (
        <PasscodeBox
          onSave={(v) => {
            setPasscode(v);
            setAskPass(false);
          }}
        />
      )}
    </div>
  );
}

function PasscodeBox({ onSave }: { onSave: (v: string) => void }) {
  const [value, setValue] = useState(getPasscode());
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-navy/50 p-4" role="dialog" aria-modal="true" aria-labelledby="pass-title">
      <form
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(value.trim());
        }}
      >
        <h2 id="pass-title" className="text-lg font-semibold">
          Tester passcode
        </h2>
        <p className="mt-1 text-sm text-navy/70">CareerPilot is in testing. Enter the passcode you were given.</p>
        <input
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="mt-4 w-full rounded-xl border border-navy/20 px-4 py-3 text-base"
          aria-label="Passcode"
        />
        <button className="mt-4 w-full rounded-xl bg-navy px-4 py-3 font-semibold text-white">Save</button>
      </form>
    </div>
  );
}
