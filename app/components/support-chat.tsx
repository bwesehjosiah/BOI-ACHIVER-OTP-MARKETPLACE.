"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type ChatMessage = { role: "bot" | "user" | "admin"; text: string; created_at?: string };
type UserIdentity = { id: string } | null;

const quickQuestions = [
  "How do I get started?",
  "How do payments work?",
  "How do I choose a country and server?",
  "How do OTP orders work?",
  "I have a complaint",
];

function answerQuestion(input: string): string {
  const q = input.toLowerCase();
  if (/hello|hi\b|hey|good morning|good evening/.test(q)) return "Hello! Welcome to BOI ACHIVER OTP MARKETPLACE. I can explain the marketplace, account, services, prices, wallet, payments, orders and support. What would you like to know?";
  if (/start|register|sign.?up|login|account|google/.test(q)) return "Getting started: open the marketplace and choose Sign in. Use the Google sign-in option shown on the login page. After signing in, you can browse the available destinations and services. Keep your account credentials private.";
  if (/country|destination|server|usa|united states/.test(q)) return "Choose a destination in the service catalogue, then select the provider server. The United States has separate Server 1, Server 2 and Server 3 catalogues. Other destinations are loaded from the provider's global catalogue. Availability and supplier prices can vary by server.";
  if (/price|cost|naira|ngn|usd|exchange|rate|markup|profit/.test(q)) return "Prices are calculated from the provider's current USD service price and the marketplace's latest USD-to-NGN exchange rate. BOI ACHIVER admins approve services and set the customer price using a markup or fixed NGN amount. The price shown on an approved service is the customer price; check it before confirming any future order.";
  if (/wallet|balance|fund|deposit|top.?up/.test(q)) return "The wallet is intended to hold your NGN marketplace balance and record credits, debits and refunds. Do not transfer money to a personal account. Wallet funding is not available for live use until Flutterwave completes merchant verification and the payment webhook is fully verified.";
  if (/payment|flutterwave|card|transfer|pay|charge/.test(q)) return "Flutterwave is the planned payment provider. The merchant account still needs validation before it can process live transactions. A screenshot or browser redirect is not proof of payment: only a verified payment confirmation can credit a wallet. Never share card PINs or banking passwords in chat.";
  if (/otp|sms|message|verification code|receive|number/.test(q)) return "The marketplace catalogue can show approved verification services and their customer prices. An OTP is delivered only after a successful order and provider fulfilment. Never share an OTP with support or anyone else. Live purchase and SMS fulfilment are still being gated behind payment verification and provider-wallet readiness.";
  if (/order|purchase|buy|checkout|service|catalog|catalogue/.test(q)) return "Customers should only be able to order services that an admin has approved and priced. At present, browsing and price approval are available, but live checkout is not yet enabled. The order flow must first verify customer payment, check the approved price, and safely submit the purchase to the provider.";
  if (/refund|cancel|expired|failed|pending|not working|problem|issue|error|complaint|wrong|charged/.test(q)) return "I'm sorry you're having trouble. Please submit the complaint here so it reaches the BOI ACHIVER admin team. Include your order reference and a short description, but never include an OTP, password, card number, CVV or payment PIN. Only an authenticated admin can send a human support reply.";
  if (/human|agent|person|admin|support team|contact/.test(q)) return "You can submit a support request through this chat. The automated assistant can explain marketplace information, but only an authenticated BOI ACHIVER admin can respond to a customer complaint. Your support conversation is private to you and the admin team.";
  if (/safe|security|password|private|privacy/.test(q)) return "Security reminders: never share your password, OTP, payment PIN, CVV or full card details in chat. BOI ACHIVER support will never ask for those secrets. Only use services for accounts and verification flows you are authorized to access.";
  if (/refund policy|refund time|refund status/.test(q)) return "Refund eligibility depends on the verified payment and provider order status. The system must confirm the transaction and provider result before a refund is approved. If you need a refund review, submit a complaint with your order reference; an admin will review it.";
  return "I can help with registration, sign-in, countries and servers, service availability, approved prices, USD-to-NGN conversion, wallet funding, Flutterwave readiness, OTP delivery, orders, cancellations, refunds and account safety. If this is a complaint or order problem, submit it to the admin team below.";
}

const complaintPattern = /complaint|problem|issue|error|failed|failure|charged|refund|cancel|wrong price|not received|not working|order.*(stuck|pending|failed)|support.*(person|admin)/i;

export default function SupportChat() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "bot", text: "Hi! I'm the BOI ACHIVER marketplace assistant. Ask me about services, prices, payments, wallets, orders or account safety." },
  ]);
  const [user, setUser] = useState<UserIdentity>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [ticketStatus, setTicketStatus] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [unread, setUnread] = useState(true);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!active) return;
      const current = data.user ? { id: data.user.id } : null;
      setUser(current);
      if (!current) return;
      const { data: ticket } = await supabase.from("support_tickets").select("id,status").eq("user_id", current.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!active || !ticket) return;
      setTicketId(ticket.id);
      setTicketStatus(ticket.status);
      const { data: rows } = await supabase.from("support_messages").select("sender_id,body,created_at").eq("ticket_id", ticket.id).order("created_at", { ascending: true }).limit(100);
      if (!active || !rows?.length) return;
      setMessages((currentMessages) => [
        currentMessages[0],
        ...rows.map((row) => ({ role: row.sender_id === current.id ? "user" as const : "admin" as const, text: row.body, created_at: row.created_at })),
      ]);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, open, thinking, processing]);

  useEffect(() => {
    if (!open || !ticketId || !user) return;
    const supabase = createClient();
    const timer = window.setInterval(async () => {
      const { data: rows } = await supabase.from("support_messages").select("sender_id,body,created_at").eq("ticket_id", ticketId).order("created_at", { ascending: true }).limit(100);
      if (rows) setMessages((current) => {
        const known = new Set(current.filter((item) => item.created_at).map((item) => item.created_at));
        const additions = rows.filter((row) => !known.has(row.created_at)).map((row) => ({
          role: row.sender_id === user.id ? "user" as const : "admin" as const, text: row.body, created_at: row.created_at,
        }));
        return additions.length ? [...current, ...additions] : current;
      });
      const { data: ticket } = await supabase.from("support_tickets").select("status").eq("id", ticketId).maybeSingle();
      if (ticket) setTicketStatus(ticket.status);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [open, ticketId, user]);

  async function send(text: string) {
    const value = text.trim();
    if (!value || thinking || processing) return;
    setError("");
    setDraft("");
    setMessages((current) => [...current, { role: "user", text: value }]);
    setThinking(true);
    await new Promise((resolve) => window.setTimeout(resolve, 550));
    const isComplaint = complaintPattern.test(value);
    if (!isComplaint) {
      setMessages((current) => [...current, { role: "bot", text: answerQuestion(value) }]);
      setThinking(false);
      return;
    }
    if (!user) {
      setMessages((current) => [...current, { role: "bot", text: "Please sign in before submitting a complaint so the admin team can securely identify your account. After signing in, reopen this chat and send your complaint." }]);
      setThinking(false);
      return;
    }
    setThinking(false);
    setProcessing(true);
    try {
      const supabase = createClient();
      let activeTicketId = ticketId;
      if (!activeTicketId || ticketStatus === "closed") {
        const subject = value.replace(/\s+/g, " ").slice(0, 116) || "Customer support request";
        const { data: ticket, error: ticketError } = await supabase.from("support_tickets").insert({ user_id: user.id, subject, status: "open" }).select("id,status").single();
        if (ticketError || !ticket) throw ticketError ?? new Error("Could not open a support request.");
        activeTicketId = ticket.id;
        setTicketId(ticket.id);
        setTicketStatus(ticket.status);
      }
      const { error: messageError } = await supabase.from("support_messages").insert({ ticket_id: activeTicketId, sender_id: user.id, body: value });
      if (messageError) throw messageError;
      setMessages((current) => [...current, { role: "bot", text: "Your complaint has been sent to the BOI ACHIVER admin team. Only an authenticated admin can reply. You can keep this chat open to receive the response. Please do not send passwords, payment PINs or OTP codes." }]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your complaint could not be sent. Please try again.");
      setMessages((current) => [...current, { role: "bot", text: "I couldn't submit that complaint just now. Please try again, or sign in again if your session has expired." }]);
    } finally {
      setProcessing(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(draft);
  }

  return (
    <div className="ba-support">
      {open && (
        <section className="ba-chat-panel" role="dialog" aria-label="BOI ACHIVER customer support chat" aria-modal="false">
          <header className="ba-chat-header">
            <div className="ba-chat-avatar">BA</div>
            <div className="ba-chat-heading">
              <strong>BOI ACHIVER Support</strong>
              <span><i /> Marketplace assistant · Admin escalation</span>
            </div>
            <button className="ba-chat-close" type="button" onClick={() => setOpen(false)} aria-label="Close support chat">×</button>
          </header>
          <div className="ba-chat-notice">Never share your password, payment PIN, card details or OTP.</div>
          <div className="ba-chat-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div className={`ba-chat-row ${message.role === "user" ? "is-user" : message.role === "admin" ? "is-admin" : "is-bot"}`} key={index}>
                {message.role === "admin" && <small>BOI ACHIVER ADMIN</small>}
                <p>{message.text}</p>
              </div>
            ))}
            {thinking && <div className="ba-chat-row is-bot ba-chat-status"><p><span className="ba-thinking-dots" /> Thinking…</p></div>}
            {processing && <div className="ba-chat-row is-bot ba-chat-status"><p><span className="ba-thinking-dots" /> Processing your support request…</p></div>}
            <div ref={endRef} />
          </div>
          {error && <p className="ba-chat-error" role="alert">{error}</p>}
          {ticketId && <div className="ba-chat-ticket-status">Support ticket · {ticketStatus ?? "open"}</div>}
          {messages.length === 1 && (
            <div className="ba-chat-quick">
              {quickQuestions.map((question) => (
                <button type="button" key={question} onClick={() => void send(question)}>{question}</button>
              ))}
            </div>
          )}
          <form className="ba-chat-form" onSubmit={submit}>
            <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask or describe your complaint…" aria-label="Type your support message" maxLength={2000} disabled={thinking || processing} />
            <button type="submit" disabled={!draft.trim() || thinking || processing} aria-label="Send message">➤</button>
          </form>
          <div className="ba-chat-foot">Automated answers · Human replies by admin only</div>
        </section>
      )}
      <button type="button" className={`ba-chat-launcher ${open ? "is-open" : ""}`} onClick={() => { setOpen((value) => !value); setUnread(false); }} aria-expanded={open} aria-label={open ? "Close customer support chat" : "Open customer support chat"}>
        {open ? <span className="ba-launcher-x">×</span> : <><span className="ba-launcher-icon">✳</span><span className="ba-launcher-label">Chat with us</span>{unread && <i className="ba-chat-unread" />}</>}
      </button>
    </div>
  );
}
