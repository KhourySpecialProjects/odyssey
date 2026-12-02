"use client";

import { useEffect, useRef } from "react";
import { ArrowLeft, List, Plus, Send, Square } from "lucide-react";
import { useMentorSlot } from "../side-panel/mentor-slot";
import { MENTOR_MESSAGE_MAX } from "@/lib/validations/mentor";
import type { ChatMsg } from "@/hooks/use-mentor-chat";
import type { MentorMsg } from "@/lib/mentor/chat-types";
import type { Citation } from "@/lib/mentor/types";
import type { MentorChatSummary } from "@/lib/requests/mentor-chats";
import { MentorMessage, StudentMessage } from "./mentor-message";
import { MentorChatList, type ChatListState } from "./mentor-chat-list";
import { MentorNotice } from "./mentor-notice";
import type { MentorFeedback } from "./mentor-rating";

export const STARTERS = [
  "Summarize this lesson",
  "Explain the example",
  "Quiz me on this",
];

type ViewProps = {
  /** Phone modal: Explain then moves focus into the panel */
  modal: boolean;
  lessonId: number;
  lessonName: string;
  messages: ChatMsg[];
  streaming: boolean;
  lock: string | null;
  accepted: boolean;
  /** Opened by Explain: a wide panel leaves focus, and the selection, in the lesson */
  openedByExplain: boolean;
  announcement: { n: number; text: string };
  draft: string;
  setDraft: (draft: string) => void;
  onAccept: () => void;
  onSend: (message: string) => void;
  onStop: () => void;
  onRetry: (id: string) => void;
  onShowSource: (citation: Citation) => void;
  onSave?: (message: MentorMsg) => Promise<boolean>;
  feedback?: MentorFeedback;
  view: "chat" | "list";
  onView: (view: "chat" | "list") => void;
  onNewChat: () => void;
  chatList: ChatListState;
  openChatId: string | null;
  onOpenChat: (id: string) => void;
  onDeleteChat: (chat: MentorChatSummary) => Promise<void>;
  onRetryChats: () => void;
};

const toolbarButton =
  "inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#287697] dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-800";

/** The student message an answer replies to, if there is one */
const questionOf = (messages: ChatMsg[], answer: MentorMsg) => {
  const q = messages.find((m) => m.id === answer.askId);
  return q?.role === "student" ? q.text : undefined;
};

/** Mentor's tab body: toolbar, conversation, composer. State lives in MentorPanel. */
export function MentorView(p: ViewProps) {
  const composer = useRef<HTMLTextAreaElement>(null);
  const gotIt = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const { bridge } = useMentorSlot();
  const stick = useRef(true);
  const locked = !p.accepted || p.lock !== null;

  useEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [p.messages]);

  // "Got it" enables the composer; it can't take focus while disabled
  const wasAccepted = useRef(p.accepted);
  useEffect(() => {
    if (p.accepted && !wasAccepted.current) composer.current?.focus();
    wasAccepted.current = p.accepted;
  }, [p.accepted]);

  useEffect(() => {
    const box = composer.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight + 2, 140)}px`;
  }, [p.draft]);

  // The shell calls this when it opens loud on Mentor; Explain on a wide screen keeps focus in the lesson
  const latest = useRef(p);
  latest.current = p;
  useEffect(() => {
    const b = bridge.current;
    b.focusView = () => {
      const c = latest.current;
      if (!c.modal && c.openedByExplain && c.accepted && !c.lock) return;
      const target = !c.accepted
        ? gotIt.current
        : c.lock
          ? null
          : composer.current;
      if (target) target.focus();
      else b.focusClose?.();
    };
    if (b.pending) {
      b.pending = false;
      b.focusView();
    }
    return () => {
      b.focusView = null;
    };
  }, [bridge]);

  const listHeading = useRef<HTMLHeadingElement>(null);
  const inList = p.view === "list";
  const focusSoon = (el: () => HTMLElement | null) =>
    setTimeout(() => el()?.focus());

  // Switching views moves focus to where the student is now
  const lastView = useRef(p.view);
  useEffect(() => {
    if (lastView.current === p.view) return;
    lastView.current = p.view;
    if (p.view === "list") listHeading.current?.focus();
    else composer.current?.focus();
  }, [p.view]);

  const newChat = () => {
    p.onNewChat();
    p.onView("chat");
    focusSoon(() => composer.current);
  };

  const send = () => {
    if (p.streaming || locked || !p.draft.trim()) return;
    p.onSend(p.draft);
    p.setDraft("");
  };

  return (
    <>
      <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2 dark:border-slate-500">
        {inList ? (
          <button
            type="button"
            onClick={() => p.onView("chat")}
            className={toolbarButton}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to chat
          </button>
        ) : (
          <button
            type="button"
            onClick={() => p.onView("list")}
            className={toolbarButton}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            Chats
          </button>
        )}
        <button
          type="button"
          disabled={p.streaming}
          onClick={newChat}
          className={`${toolbarButton} disabled:opacity-60`}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New chat
        </button>
      </div>

      {/* aria-live, not role="status": the footer counts [role=status] as answered quizzes */}
      <div aria-live="polite" className="sr-only">
        <span key={p.announcement.n}>{p.announcement.text}</span>
      </div>

      <div
        className="min-h-0 flex-1 overflow-y-auto p-4"
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
        }}
        ref={scroller}
      >
        {inList && (
          <section aria-labelledby="mentor-chats-heading">
            <h2
              id="mentor-chats-heading"
              ref={listHeading}
              tabIndex={-1}
              className="mb-2 text-sm font-bold text-slate-900 focus:outline-none dark:text-slate-50"
            >
              Your chats
            </h2>
            <MentorChatList
              state={p.chatList}
              openId={p.openChatId}
              busy={p.streaming}
              onOpen={p.onOpenChat}
              onDelete={p.onDeleteChat}
              onFocusHeading={() => listHeading.current?.focus()}
              onRetry={p.onRetryChats}
            />
          </section>
        )}
        {!inList &&
          p.messages.length === 0 &&
          (p.accepted ? (
            <div className="flex flex-wrap gap-2">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => p.onSend(s)}
                  className="border-mentor-line text-mentor-text text-meta rounded-full border px-3 py-1 leading-[18px]"
                >
                  {s}
                </button>
              ))}
            </div>
          ) : (
            <MentorNotice onAccept={p.onAccept} buttonRef={gotIt} />
          ))}
        {!inList && (
          <ol aria-label="Conversation" className="space-y-3">
            {p.messages.map((m) =>
              m.role === "student" ? (
                <StudentMessage key={m.id} message={m} />
              ) : (
                <MentorMessage
                  key={m.id}
                  message={m}
                  lessonName={p.lessonName}
                  stale={m.lessonId !== undefined && m.lessonId !== p.lessonId}
                  onShowSource={p.onShowSource}
                  onSave={p.onSave && (() => p.onSave!(m))}
                  feedback={p.feedback}
                  questionText={questionOf(p.messages, m)}
                  onRetry={
                    m.error?.retry && !p.lock
                      ? () => p.onRetry(m.id)
                      : undefined
                  }
                />
              ),
            )}
          </ol>
        )}
      </div>

      {!inList && (
        <div className="border-t border-slate-200 p-4 dark:border-slate-500">
          {p.lock && (
            <p
              role="alert"
              className="mb-2 rounded-md bg-red-50 p-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
            >
              {p.lock}
            </p>
          )}
          <div className="flex items-end gap-2">
            <textarea
              ref={composer}
              rows={1}
              aria-label="Ask about this lesson"
              aria-describedby="mentor-fine-print"
              placeholder="Ask about this lesson..."
              maxLength={MENTOR_MESSAGE_MAX}
              disabled={locked}
              value={p.draft}
              onChange={(e) => p.setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  // Safari's IME-commit Enter reports isComposing false
                  e.nativeEvent.keyCode !== 229
                ) {
                  e.preventDefault();
                  send();
                }
              }}
              className="min-h-10 flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:opacity-60 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100"
            />
            {/* One button, so focus stays on it as Send turns into Stop */}
            <button
              type="button"
              aria-disabled={!p.streaming && (locked || !p.draft.trim())}
              onClick={p.streaming ? p.onStop : send}
              className={`inline-flex h-10 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-white ${
                p.streaming
                  ? "bg-slate-800"
                  : "bg-[#287697] aria-disabled:opacity-60"
              }`}
            >
              {p.streaming ? (
                <Square className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Send className="h-3 w-3" aria-hidden="true" />
              )}
              {p.streaming ? "Stop" : "Send"}
            </button>
          </div>
          <p
            id="mentor-fine-print"
            className="mt-2 text-xs leading-[17px] text-slate-600 dark:text-slate-300"
          >
            Answers come from Odyssey&apos;s lessons, with sources. In check-ins
            Mentor gives hints, not answers.
          </p>
        </div>
      )}
    </>
  );
}
