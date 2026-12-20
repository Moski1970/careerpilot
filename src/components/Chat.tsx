"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatTurn } from "@/lib/conversation";
import type { Profile } from "@/lib/schemas";
import RichText from "./RichText";
import { api, streamChat } from "./client";

const READY = "[[READY]]";

export default function Chat({
  turns,
  setTurns,
  cvText,
  onProfile,
  guard,
}: {
  turns: ChatTurn[];
  setTurns: (v: ChatTurn[] | ((p: ChatTurn[]) => ChatTurn[])) => void;
  cvText: string;
  onProfile: (p: Profile) => void;
  guard: (e: unknown) => string;
}) {
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const ready = turns.some((t) => t.role === "assistant" && t.text.includes(READY));
  const userCount = turns.filter((t) => t.role === "user").length;

  async function send(history: ChatTurn[]) {
    setError("");
    setStreaming("");
    try {
      const full = await streamChat("/api/chat", { turns: history, cvText }, (t) => setStreaming(t));
      setTurns([...history, { role: "assistant", text: full }]);
    } catch (e) {
      setError(guard(e));
      setTurns(history);
    } finally {
      setStreaming(null);
    }
  }

  // The coach speaks first.
  useEffect(() => {
    if (!started.current && turns.length === 0) {
      started.current = true;
      void send([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, streaming]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || streaming !== null) return;
    setDraft("");
    const history = [...turns, { role: "user" as const, text }];
    setTurns(history);
    void send(history);
  }

  async function buildProfile() {
    setBuilding(true);
    setError("");
    try {
      const { profile } = await api<{ profile: Profile }>("/api/profile", { turns, cvText });
      onProfile(profile);
    } catch (e) {
      setError(guard(e));
    } finally {
      setBuilding(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-3" aria-live="polite">
        {turns.map((t, i) => (
          <Bubble key={i} role={t.role} text={t.text} />
        ))}
        {streaming !== null && (streaming ? <Bubble role="assistant" text={streaming} /> : <Typing />)}
        {turns.length === 0 && streaming === null && !error && <Typing />}
        <div ref={bottom} />
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {error}{" "}
          {turns.length === 0 && (
            <button className="underline" onClick={() => void send([])}>
              Try again
            </button>
          )}
        </p>
      )}

      {(ready || userCount >= 3) && (
        <div className="rounded-2xl border border-gold bg-gold-soft p-4">
          <p className="font-semibold">{ready ? "I've got a good picture of you." : "Ready when you are."}</p>
          <p className="text-sm text-navy/75">
            {ready
              ? "Shall I build your strengths profile? You'll be able to check and change it."
              : "You can keep chatting, or I can build your strengths profile from what you've told me so far."}
          </p>
          <button
            onClick={buildProfile}
            disabled={building || streaming !== null}
            className="mt-3 rounded-xl bg-navy px-5 py-3 font-semibold text-white disabled:opacity-50"
          >
            {building ? "Building your profile…" : "Build my strengths profile"}
          </button>
        </div>
      )}

      <form onSubmit={submit} className="sticky bottom-0 -mx-4 border-t border-navy/10 bg-cream/95 px-4 py-3 backdrop-blur">
        <label htmlFor="msg" className="sr-only">
          Your reply
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id="msg"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit(e);
              }
            }}
            rows={2}
            placeholder="Type your answer…"
            className="min-h-[3.25rem] flex-1 resize-none rounded-2xl border border-navy/20 bg-white px-4 py-3 text-base focus:border-gold focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim() || streaming !== null}
            className="h-[3.25rem] rounded-2xl bg-gold px-5 font-semibold text-navy disabled:opacity-40"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}

function Bubble({ role, text }: { role: "user" | "assistant"; text: string }) {
  const clean = text.replace(READY, "").trim();
  if (!clean) return null;
  const mine = role === "user";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-base leading-relaxed shadow-sm ${
          mine ? "rounded-br-md bg-navy text-white" : "rounded-bl-md bg-white"
        }`}
      >
        <RichText text={clean} />
      </div>
    </div>
  );
}

function Typing() {
  return (
    <div className="flex justify-start" aria-label="CareerPilot is typing">
      <div className="rounded-2xl rounded-bl-md bg-white px-4 py-3 text-xl shadow-sm">
        <span className="dot">•</span>
        <span className="dot">•</span>
        <span className="dot">•</span>
      </div>
    </div>
  );
}
