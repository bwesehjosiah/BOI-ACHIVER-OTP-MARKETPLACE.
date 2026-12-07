"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type ChatMessage = { role: "bot" | "user"; text: string };

const quickQuestions = [
  "How do I get started?",
  "How do payments work?",
  "Where is my OTP?",
  "I need help with an order",
];

function answerQuestion(input: string): string {
  const q = input.toLowerCase();
  if (/hello|hi\b|hey|good morning|good evening/.test(q)) {
    return "Hello! Welcome to BOI ACHIVER support. I can help with getting started, payments, orders and SMS delivery. What would you like help with?";
  }
  if (/start|register|sign.?up|login|account|google/.test(q)) {
    return "To get started, select Sign in on the website and use the available Google sign-in option. After signing in, you can access your account area. If sign-in fails, try again with the Google account you intended to use.";
  }
  if (/payment|fund|wallet|flutterwave|deposit|charge|pay/.test(q)) {
    return "Payments are not yet enabled for live transactions. BOI ACHIVER is completing payment-provider verification and webhook testing. Please do not send money to a personal account or treat a payment screenshot as confirmation.";
  }
  if (/otp|sms|message|code|delivery|receive/.test(q)) {
    return "When live service is enabled, an order's status and received SMS will appear in your order area. Live SMS delivery is not enabled yet because the official provider integration is still being completed. Never share an OTP with anyone, including support.";
  }
  if (/order|service|number|country|catalog|catalogue/.test(q)) {
    return "The service catalogue and order flow are being prepared. Only services from approved providers will be listed, with the price shown before an order is confirmed. Live orders are not available yet.";
  }
  if (/refund|cancel|failed|expired|pending|not working|problem|issue|error/.test(q)) {
    return "I can help you identify the next step. Please describe what happened and, if you already have an order, share only its order reference. Do not send passwords, card details, payment PINs or OTP codes. Live purchases are not enabled yet.";
  }
  if (/human|agent|person|support team|contact/.test(q)) {
    return "I’m the automated BOI ACHIVER help assistant. A direct human-support contact channel has not been published yet. Please avoid sharing passwords, payment details or OTP codes here.";
  }
  if (/safe|security|password|private/.test(q)) {
    return "Keep your password, OTPs, card details and payment PIN private. BOI ACHIVER support will never need your OTP or payment PIN. Use only services and verification flows you are authorized to access.";
  }
  return "I’m not certain about that yet. I can currently help with account access, payment readiness, services, orders, SMS delivery and account safety. Try one of the suggested questions, or describe the issue without sharing sensitive details.";
}

export default function SupportChat() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "bot", text: "Hi! I’m the BOI ACHIVER support assistant. How can I help you today?" },
  ]);
  const [unread, setUnread] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, open]);

  function send(text: string) {
    const value = text.trim();
    if (!value) return;
    setMessages((current) => [
      ...current,
      { role: "user", text: value },
      { role: "bot", text: answerQuestion(value) },
    ]);
    setDraft("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send(draft);
  }

  return (
    <div className="ba-support">
      {open && (
        <section className="ba-chat-panel" role="dialog" aria-label="BOI ACHIVER customer support chat" aria-modal="false">
          <header className="ba-chat-header">
            <div className="ba-chat-avatar">BA</div>
            <div className="ba-chat-heading">
              <strong>BOI ACHIVER Support</strong>
              <span><i /> Automated assistant · Available now</span>
            </div>
            <button className="ba-chat-close" type="button" onClick={() => setOpen(false)} aria-label="Close support chat">×</button>
          </header>
          <div className="ba-chat-notice">Never share your password, payment PIN or OTP in chat.</div>
          <div className="ba-chat-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div className={`ba-chat-row ${message.role === "user" ? "is-user" : "is-bot"}`} key={index}>
                <p>{message.text}</p>
              </div>
            ))}
            <div ref={endRef} />
          </div>
          {messages.length === 1 && (
            <div className="ba-chat-quick">
              {quickQuestions.map((question) => (
                <button type="button" key={question} onClick={() => send(question)}>{question}</button>
              ))}
            </div>
          )}
          <form className="ba-chat-form" onSubmit={submit}>
            <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type your message…" aria-label="Type your support message" maxLength={500} />
            <button type="submit" disabled={!draft.trim()} aria-label="Send message">➤</button>
          </form>
          <div className="ba-chat-foot">BOI ACHIVER · Customer care</div>
        </section>
      )}
      <button
        type="button"
        className={`ba-chat-launcher ${open ? "is-open" : ""}`}
        onClick={() => { setOpen((value) => !value); setUnread(false); }}
        aria-expanded={open}
        aria-label={open ? "Close customer support chat" : "Open customer support chat"}
      >
        {open ? <span className="ba-launcher-x">×</span> : <><span className="ba-launcher-icon">✳</span><span className="ba-launcher-label">Chat with us</span>{unread && <i className="ba-chat-unread" />}</>}
      </button>
    </div>
  );
}
