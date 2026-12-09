"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type ChatMessage = { role: "bot" | "user" | "admin"; text: string; created_at?: string; audioUrl?: string };
type UserIdentity = { id: string } | null;

const greeting: ChatMessage = { role: "bot", text: "Hi! I'm the BOI ACHIVER marketplace assistant. Ask me about services, prices, payments, wallets, orders or account safety." };
const quickQuestions = ["How do I get started?", "How do payments work?", "How do I choose a country and server?", "How do OTP orders work?", "I have a complaint"];
const complaintPattern = /complaint|problem|issue|error|failed|failure|charged|refund|cancel|wrong price|not received|not working|order.*(stuck|pending|failed)|support.*(person|admin)/i;
const secretPattern = /(?:BYPASS_SERVICE_API_KEY|SUPABASE_SERVICE_ROLE_KEY|sb_secret_[A-Za-z0-9_-]+|sk_(?:live|test|proj)_[A-Za-z0-9_-]{12,}|Bearer\s+[A-Za-z0-9._-]{24,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})/i;
const voicePrefix = "VOICE_NOTE:";

function answerQuestion(input: string, ticketId: string | null, ticketStatus: string | null): string {
  const q = input.toLowerCase();
  if (/api|application programming interface|connect.*provider/.test(q)) return "Yes. The marketplace uses secure server-side connections for service catalogues and account support. The support assistant's common answers run in the chat interface. Private provider credentials are not displayed to customers. Never paste API keys, access tokens or passwords into chat.";
  if (/what.?s my support ticket|support ticket|ticket number|ticket status/.test(q)) return ticketId ? "Your support ticket is " + ticketId.slice(0, 8).toUpperCase() + " and its current status is " + (ticketStatus ?? "open") + ". Keep this reference for your records." : "You don't have a support ticket in this open chat yet. Choose “I have a complaint” or describe the issue and I'll submit it to the admin team.";
  if (/hello|hi\b|hey|good morning|good evening/.test(q)) return "Hello! Welcome to BOI ACHIVER OTP MARKETPLACE. I can explain the marketplace, account, services, prices, wallet, payments, orders and support. What would you like to know?";
  if (/start|register|sign.?up|login|account|google/.test(q)) return "Getting started: choose Sign in and use the sign-in option shown on the marketplace. After signing in, browse destinations and available services. Keep your account credentials private.";
  if (/country|destination|server|usa|united states/.test(q)) return "Choose a destination in the service catalogue, then select the provider server. The United States may have separate Server 1, Server 2 and Server 3 catalogues. Availability and prices can vary by server.";
  if (/price|cost|naira|ngn|usd|exchange|rate|markup|profit/.test(q)) return "Customer catalogue prices are displayed in Nigerian naira. All services currently returned by the live provider catalogue are displayed automatically. Customer prices include the marketplace markup and are shown in Nigerian naira. Check the displayed price before any future purchase.";
  if (/wallet|balance|fund|deposit|top.?up/.test(q)) return "Wallet funding uses Monnify. Payments are credited only after BOI ACHIVER verifies the transaction directly with Monnify. Sandbox testing is still being completed, so do not send real money yet or transfer funds to a personal account.";
  if (/payment|monnify|flutterwave|card|transfer|pay|charge|pin/.test(q)) return "Monnify is the wallet payment provider. Wallet credits are added only after server-side transaction verification; a screenshot or browser redirect is not proof of payment. Sandbox testing is still pending, so do not make a real deposit yet. Never share card PINs, banking passwords or full card details.";
  if (/otp|sms|message|verification code|receive|number/.test(q)) return "The catalogue shows services currently available from the live provider. Live number purchasing and SMS delivery are not enabled yet. Never share an OTP with support or anyone else.";
  if (/order|purchase|buy|checkout|service|catalog|catalogue/.test(q)) return "Customers can browse all services returned by the provider automatically. Paid checkout remains disabled until secure provider-order and wallet-debit safeguards are verified.";
  if (/refund|cancel|expired|failed|pending|not working|problem|issue|error|complaint|wrong|charged/.test(q)) return "I'm sorry you're having trouble. Submit a complaint here so it reaches the BOI ACHIVER admin team. Include an order reference and a short description, but never include an OTP, password, card number, CVV or payment PIN. Only an authenticated admin can send a human support reply.";
  if (/human|agent|person|admin|support team|contact/.test(q)) return "You can submit a support request through this chat. Automated answers explain marketplace information; only an authenticated BOI ACHIVER admin can send a human complaint response.";
  if (/safe|security|password|private|privacy|secret|api key|token/.test(q)) return "Never share passwords, OTPs, payment PINs, CVVs, API keys, access tokens or full card details in chat. BOI ACHIVER support will never ask for them. Use only services and accounts you are authorized to access.";
  return "I can help with registration, destinations, servers, approved prices, wallet funding, payment readiness, orders, complaints and account safety. For a complaint, describe the issue or record a voice note and send it to the admin team.";
}

export default function SupportChat() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([greeting]);
  const [user, setUser] = useState<UserIdentity>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [ticketStatus, setTicketStatus] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [unread, setUnread] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null);
  const [voicePreviewUrl, setVoicePreviewUrl] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active) setUser(data.user ? { id: data.user.id } : null);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, open, thinking, processing, recording]);

  useEffect(() => {
    if (!open || !ticketId || !user) return;
    const supabase = createClient();
    const timer = window.setInterval(async () => {
      const { data: rows } = await supabase.from("support_messages").select("sender_id,body,created_at").eq("ticket_id", ticketId).order("created_at", { ascending: true }).limit(100);
      if (rows) setMessages((current) => {
        const known = new Set(current.filter((item) => item.created_at).map((item) => item.created_at));
        const additions = rows.filter((row) => !known.has(row.created_at)).map((row) => ({
          role: row.sender_id === user.id ? "user" as const : "admin" as const,
          text: row.body.startsWith(voicePrefix) ? "🎤 Voice note sent to BOI ACHIVER admin." : row.body,
          created_at: row.created_at,
        }));
        if (additions.some((item) => item.role === "admin")) setUnread(true);
        return additions.length ? [...current, ...additions] : current;
      });
      const { data: ticket } = await supabase.from("support_tickets").select("status").eq("id", ticketId).maybeSingle();
      if (ticket) setTicketStatus(ticket.status);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [open, ticketId, user]);

  function clearVoice() {
    if (voicePreviewUrl) URL.revokeObjectURL(voicePreviewUrl);
    setVoicePreviewUrl("");
    setVoiceBlob(null);
  }

  function stopTracks() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  function closeChat() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.ondataavailable = null;
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    stopTracks();
    recorderRef.current = null;
    setRecording(false);
    clearVoice();
    setDraft("");
    setMessages([greeting]);
    setTicketId(null);
    setTicketStatus(null);
    setError("");
    setThinking(false);
    setProcessing(false);
    setOpen(false);
  }

  async function startRecording() {
    setError("");
    clearVoice();
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("Voice recording is not supported by this browser. Please send a written complaint instead.");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const preferred = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = preferred ? new MediaRecorder(stream, { mimeType: preferred }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onerror = () => { setError("The recording stopped unexpectedly. Please try again."); setRecording(false); stopTracks(); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size > 10 * 1024 * 1024) setError("This voice note is too large. Please record a shorter note (maximum 10 MB).");
        else if (blob.size) {
          setVoiceBlob(blob);
          setVoicePreviewUrl(URL.createObjectURL(blob));
        }
        setRecording(false);
        stopTracks();
      };
      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
    } catch (reason) {
      stopTracks();
      setError(reason instanceof Error ? reason.message : "Microphone permission was not granted.");
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
  }

  async function getOrCreateTicket(subject: string) {
    if (!user) throw new Error("Please sign in before sending a complaint.");
    const supabase = createClient();
    if (ticketId && ticketStatus === "open") return ticketId;
    const { data: ticket, error: ticketError } = await supabase.from("support_tickets").insert({ user_id: user.id, subject: subject.replace(/\s+/g, " ").slice(0, 116) || "Customer support request", status: "open" }).select("id,status").single();
    if (ticketError || !ticket) throw ticketError ?? new Error("Could not open a support request.");
    setTicketId(ticket.id);
    setTicketStatus(ticket.status);
    return ticket.id;
  }

  async function send(text: string) {
    const value = text.trim();
    if (!value || thinking || processing) return;
    if (secretPattern.test(value)) {
      setError("For your protection, this message was not sent because it appears to contain a private key or access token. Revoke any exposed credential immediately and never paste it into support chat.");
      return;
    }
    setError("");
    setDraft("");
    setMessages((current) => [...current, { role: "user", text: value }]);
    setThinking(true);
    await new Promise((resolve) => window.setTimeout(resolve, 450));
    if (!complaintPattern.test(value)) {
      setMessages((current) => [...current, { role: "bot", text: answerQuestion(value, ticketId, ticketStatus) }]);
      setThinking(false);
      return;
    }
    if (!user) {
      setMessages((current) => [...current, { role: "bot", text: "Please sign in before submitting a complaint so the admin team can securely identify your account." }]);
      setThinking(false);
      return;
    }
    setThinking(false);
    setProcessing(true);
    try {
      const activeTicketId = await getOrCreateTicket(value);
      const supabase = createClient();
      const { error: messageError } = await supabase.from("support_messages").insert({ ticket_id: activeTicketId, sender_id: user.id, body: value });
      if (messageError) throw messageError;
      setMessages((current) => [...current, { role: "bot", text: "Your complaint has been sent to the BOI ACHIVER admin team. Only an authenticated admin can reply. Your ticket remains available to the admin even if you close this chat." }]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your complaint could not be sent. Please try again.");
      setMessages((current) => [...current, { role: "bot", text: "I couldn't submit that complaint just now. Please try again, or sign in again if your session has expired." }]);
    } finally {
      setProcessing(false);
    }
  }

  async function sendVoiceNote() {
    if (!voiceBlob || processing || recording) return;
    if (!user) { setError("Please sign in before sending a voice complaint."); return; }
    setProcessing(true);
    setError("");
    try {
      const supabase = createClient();
      const activeTicketId = await getOrCreateTicket("Voice note complaint");
      const contentType = (voiceBlob.type || "audio/webm").split(";")[0];
      const ext = contentType === "audio/mp4" ? "m4a" : contentType === "audio/ogg" ? "ogg" : "webm";
      const path = user.id + "/" + activeTicketId + "/" + crypto.randomUUID() + "." + ext;
      const { error: uploadError } = await supabase.storage.from("support-voice-notes").upload(path, voiceBlob, { contentType, upsert: false });
      if (uploadError) throw uploadError;
      const { error: messageError } = await supabase.from("support_messages").insert({ ticket_id: activeTicketId, sender_id: user.id, body: voicePrefix + path });
      if (messageError) throw messageError;
      setMessages((current) => [...current, { role: "user", text: "🎤 Voice note", audioUrl: voicePreviewUrl }, { role: "bot", text: "Your voice complaint has been sent securely to the BOI ACHIVER admin team. Only an authenticated admin can access and reply to it." }]);
      setVoiceBlob(null);
      setVoicePreviewUrl("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your voice note could not be sent. Please try again.");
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
            <button className="ba-chat-close" type="button" onClick={closeChat} aria-label="Close support chat">×</button>
          </header>
          <div className="ba-chat-notice">Never share your password, payment PIN, card details, API keys or OTP.</div>
          <div className="ba-chat-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div className={"ba-chat-row " + (message.role === "user" ? "is-user" : message.role === "admin" ? "is-admin" : "is-bot")} key={index}>
                {message.role === "admin" && <small>BOI ACHIVER ADMIN</small>}
                <p>{message.text}</p>
                {message.audioUrl && <audio className="ba-chat-audio" controls preload="metadata" src={message.audioUrl}>Audio playback is not supported.</audio>}
              </div>
            ))}
            {thinking && <div className="ba-chat-row is-bot ba-chat-status"><p><span className="ba-thinking-dots" /> Thinking…</p></div>}
            {processing && <div className="ba-chat-row is-bot ba-chat-status"><p><span className="ba-thinking-dots" /> Processing your support request…</p></div>}
            <div ref={endRef} />
          </div>
          {error && <p className="ba-chat-error" role="alert">{error}</p>}
          {ticketId && <div className="ba-chat-ticket-status">Support ticket · {ticketStatus ?? "open"} · {ticketId.slice(0, 8).toUpperCase()}</div>}
          {messages.length === 1 && <div className="ba-chat-quick">{quickQuestions.map((question) => <button type="button" key={question} onClick={() => void send(question)}>{question}</button>)}</div>}
          {voicePreviewUrl && <div className="ba-chat-voice-preview"><audio controls preload="metadata" src={voicePreviewUrl}>Audio playback is not supported.</audio><button type="button" onClick={clearVoice} disabled={processing}>Discard</button><button type="button" onClick={() => void sendVoiceNote()} disabled={processing}>{processing ? "Sending…" : "Send voice complaint"}</button></div>}
          <div className="ba-chat-record-controls">
            {!recording ? <button type="button" onClick={() => void startRecording()} disabled={processing || !!voiceBlob}>🎙 Record voice complaint</button> : <button type="button" onClick={stopRecording}>■ Stop recording</button>}
            {recording && <span>Recording… Keep it under 10 MB</span>}
          </div>
          <form className="ba-chat-form" onSubmit={submit}>
            <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask or describe your complaint…" aria-label="Type your support message" maxLength={2000} disabled={thinking || processing} />
            <button type="submit" disabled={!draft.trim() || thinking || processing} aria-label="Send message">➤</button>
          </form>
          <div className="ba-chat-foot">Automated answers · Private voice notes · Human replies by admin only</div>
        </section>
      )}
      <button type="button" className={"ba-chat-launcher " + (open ? "is-open" : "")} onClick={() => { if (open) closeChat(); else { setOpen(true); setUnread(false); } }} aria-expanded={open} aria-label={open ? "Close customer support chat" : "Open customer support chat"}>
        {open ? <span className="ba-launcher-x">×</span> : <><span className="ba-launcher-icon">✳</span><span className="ba-launcher-label">Chat with us</span>{unread && <i className="ba-chat-unread" />}</>}
      </button>
    </div>
  );
}
