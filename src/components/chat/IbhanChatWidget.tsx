"use client";

import type { PublicListingCard } from "@/lib/ai/ibhanTools";
import { MessageSquare, Send, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  listings?: PublicListingCard[];
}

const PRIVATE_PREFIXES = [
  "/admin",
  "/agent",
  "/owner",
  "/tenant-support",
  "/agreements",
  "/payments",
  "/appointments",
];

const QUICK_PROMPTS = [
  "Show verified 2 BHK rentals in Joka",
  "NRI / vacant flat management",
  "Check available visit slots",
  "Talk to a Joka coordinator",
];

export function IbhanChatWidget() {
  const pathname = usePathname() || "/";
  const isPrivateRoute = PRIVATE_PREFIXES.some((p) => pathname.startsWith(p));

  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string>("");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hello! I'm Ibhan's 24/7 AI Concierge for Joka, Kolkata. Ask me about verified rental flats, NRI property care, or visit slots (English, Bengali, or Hindi).",
    },
  ]);

  const listRef = useRef<HTMLDivElement>(null);
  const msgCounterRef = useRef(1);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);

  if (isPrivateRoute) return null;

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${msgCounterRef.current++}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: sessionId || undefined, message: trimmed }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        sessionId?: string;
        reply?: string;
        listings?: PublicListingCard[];
        error?: string;
      };

      if (data.sessionId) setSessionId(data.sessionId);

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${msgCounterRef.current++}`,
          role: "assistant",
          text:
            data.reply ||
            data.error ||
            "Sorry, I couldn't process that right now. Please try again or use our Contact page.",
          listings: data.listings,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${msgCounterRef.current++}`,
          role: "assistant",
          text: "Connection issue. Please try again or submit your request on the Contact page.",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <section
          aria-label="Ibhan AI Property Assistant"
          className="flex h-[500px] w-[min(92vw,370px)] flex-col overflow-hidden rounded-xl border border-[#DDD9D0] bg-[#FFFFFF] shadow-xl"
        >
          <header className="flex items-center justify-between bg-[#262924] px-4 py-3 text-[#F5F3EE]">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#D4943A]" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold leading-tight">Ibhan AI Concierge</p>
                <p className="text-[11px] text-[#B8BDB3]">24/7 Joka Rentals &amp; Owner Care</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close AI assistant"
              className="rounded-md p-1.5 text-[#B8BDB3] transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div
            ref={listRef}
            className="flex-1 space-y-3 overflow-y-auto bg-[#F5F3EE] p-3 text-sm"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[88%] whitespace-pre-line rounded-xl px-3.5 py-2.5 leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#262924] text-[#F5F3EE]"
                      : "border border-[#DDD9D0] bg-white text-[#1E211D]"
                  }`}
                >
                  {m.text}
                </div>
                {m.listings && m.listings.length > 0 && (
                  <div className="mt-2 w-[88%] space-y-1.5">
                    {m.listings.map((item) => (
                      <Link
                        key={item.slug}
                        href={item.url}
                        className="block rounded-lg border border-[#DDD9D0] bg-white px-3 py-2 text-xs transition hover:border-[#5B7186]"
                      >
                        <p className="font-semibold text-[#1E211D]">{item.title}</p>
                        <p className="text-[#5C635A]">
                          {item.society} · ₹{item.monthlyRent.toLocaleString("en-IN")}/mo
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <p className="text-xs text-[#5C635A]">Checking verified Ibhan records…</p>
            )}
          </div>

          {messages.length <= 2 && (
            <div className="flex flex-wrap gap-1.5 border-t border-[#DDD9D0] bg-[#FAF8F4] px-3 py-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className="rounded-full border border-[#DDD9D0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1E211D] transition hover:border-[#5B7186]"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-[#DDD9D0] bg-white p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about Joka rentals, visits, NRI care…"
              aria-label="Message Ibhan AI Concierge"
              className="flex-1 rounded-lg border border-[#DDD9D0] px-3 py-2 text-sm text-[#1E211D] focus:border-[#5B7186] focus:outline-none"
              disabled={sending}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#D4943A] text-[#1E211D] transition hover:bg-[#C0822D] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Ibhan AI Concierge"
          className="inline-flex items-center gap-2 rounded-full bg-[#262924] px-4 py-3 text-sm font-semibold text-[#F5F3EE] shadow-lg transition hover:bg-[#3D5266]"
        >
          <MessageSquare className="h-4 w-4 text-[#D4943A]" aria-hidden="true" />
          <span>Ask Ibhan AI</span>
        </button>
      )}
    </div>
  );
}
