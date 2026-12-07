"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Ticket = { id: string; user_id: string; subject: string; status: string; created_at: string; updated_at: string; customer?: string };
type Message = { id: string; ticket_id: string; sender_id: string; body: string; created_at: string; role?: string; sender_name?: string; audio_url?: string };
const voicePrefix = "VOICE_NOTE:";
const secretPattern = /(?:BYPASS_SERVICE_API_KEY|SUPABASE_SERVICE_ROLE_KEY|sb_secret_[A-Za-z0-9_-]+|sk_(?:live|test|proj)_[A-Za-z0-9_-]{12,}|Bearer\\s+[A-Za-z0-9._-]{24,}|eyJ[A-Za-z0-9_-]{20,}\\.[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,})/i;

export default function SupportInbox() {
  const [adminId, setAdminId] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const supabase = useMemo(() => createClient(), []);

  const loadTickets = useCallback(async () => {
    const { data, error: queryError } = await supabase.from("support_tickets").select("id,user_id,subject,status,created_at,updated_at").order("updated_at", { ascending: false }).limit(200);
    if (queryError) { setError(queryError.message); return; }
    const rows = data ?? [];
    const ids = [...new Set(rows.map((ticket) => ticket.user_id))];
    const { data: profiles } = ids.length ? await supabase.from("profiles").select("id,display_name").in("id", ids) : { data: [] };
    const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.display_name || "Customer"]));
    setTickets(rows.map((ticket) => ({ ...ticket, customer: names.get(ticket.user_id) ?? "Customer" })));
    if (selected) {
      const refreshed = rows.find((ticket) => ticket.id === selected.id);
      if (refreshed) setSelected({ ...refreshed, customer: names.get(refreshed.user_id) ?? "Customer" });
    }
  }, [selected, supabase]);

  const loadMessages = useCallback(async (ticketId: string) => {
    const { data, error: queryError } = await supabase.from("support_messages").select("id,ticket_id,sender_id,body,created_at").eq("ticket_id", ticketId).order("created_at", { ascending: true }).limit(300);
    if (queryError) { setError(queryError.message); return; }
    const rows = data ?? [];
    const ids = [...new Set(rows.map((message) => message.sender_id))];
    const { data: profiles } = ids.length ? await supabase.from("profiles").select("id,display_name,role").in("id", ids) : { data: [] };
    const map = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
    const hydrated = await Promise.all(rows.map(async (message) => {
      const profile = map.get(message.sender_id);
      let audio_url: string | undefined;
      if (message.body.startsWith(voicePrefix)) {
        const path = message.body.slice(voicePrefix.length);
        const { data: signed } = await supabase.storage.from("support-voice-notes").createSignedUrl(path, 3600);
        audio_url = signed?.signedUrl;
      }
      return { ...message, role: profile?.role ?? "customer", sender_name: profile?.role === "admin" ? "BOI ACHIVER Admin" : profile?.display_name || "Customer", audio_url };
    }));
    setMessages(hydrated);
  }, [supabase]);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!active || !data.user) return;
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
      if (!active || profile?.role !== "admin") { setError("Admin access is required."); setLoading(false); return; }
      setAdminId(data.user.id);
      await loadTickets();
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [loadTickets, supabase]);

  useEffect(() => {
    if (!selected) return;
    void loadMessages(selected.id);
    const timer = window.setInterval(() => { void loadMessages(selected.id); void loadTickets(); }, 6000);
    return () => window.clearInterval(timer);
  }, [selected?.id, loadMessages, loadTickets]);

  async function reply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !adminId || !draft.trim() || sending) return;
    setSending(true); setError("");
    const body = draft.trim();
    if (secretPattern.test(body)) { setError("This reply appears to contain a private key or access token and was blocked. Share only safe customer-facing instructions."); setSending(false); return; }
    const { error: insertError } = await supabase.from("support_messages").insert({ ticket_id: selected.id, sender_id: adminId, body });
    if (insertError) setError(insertError.message);
    else {
      await supabase.from("support_tickets").update({ status: "answered", updated_at: new Date().toISOString() }).eq("id", selected.id);
      setDraft("");
      await loadMessages(selected.id);
      await loadTickets();
    }
    setSending(false);
  }

  async function setStatus(status: string) {
    if (!selected) return;
    const { error: updateError } = await supabase.from("support_tickets").update({ status, updated_at: new Date().toISOString() }).eq("id", selected.id);
    if (updateError) { setError(updateError.message); return; }
    setSelected({ ...selected, status });
    await loadTickets();
  }

  return (
    <section className="admin-panel" id="support-inbox">
      <div className="admin-panel-heading"><div><h2>Customer complaints & support</h2><p>Only authenticated admins can send human support replies. Voice notes are private and visible to authorized admins.</p></div><span>{tickets.filter((ticket) => ticket.status === "open").length} open</span></div>
      {error && <p className="service-feedback error" role="alert">{error}</p>}
      <div className="ba-admin-support">
        <div className="ba-admin-ticket-list">
          {loading ? <p className="admin-empty">Loading support tickets…</p> : tickets.length ? tickets.map((ticket) => (
            <button type="button" key={ticket.id} className={selected?.id === ticket.id ? "ba-admin-ticket selected" : "ba-admin-ticket"} onClick={() => { setSelected(ticket); setError(""); }}>
              <strong>{ticket.subject}</strong><span>{ticket.customer} · {ticket.status}</span><small>{new Date(ticket.created_at).toLocaleString("en-NG")}</small>
            </button>
          )) : <p className="admin-empty">No customer complaints yet.</p>}
        </div>
        <div className="ba-admin-conversation">
          {!selected ? <p className="admin-empty">Select a customer complaint to review and reply.</p> : <>
            <div className="ba-admin-conversation-head"><div><strong>{selected.subject}</strong><small>{selected.customer} · {selected.id.slice(0, 8)}</small></div><select aria-label="Ticket status" value={selected.status} onChange={(event) => void setStatus(event.target.value)}><option value="open">Open</option><option value="answered">Answered</option><option value="closed">Closed</option></select></div>
            <div className="ba-admin-messages">
              {messages.map((message) => <article key={message.id} className={message.role === "admin" ? "ba-admin-message is-admin" : "ba-admin-message"}><small>{message.sender_name} · {new Date(message.created_at).toLocaleString("en-NG")}</small>{message.body.startsWith(voicePrefix) ? message.audio_url ? <audio className="ba-admin-audio" controls preload="metadata" src={message.audio_url}>Audio playback is not supported.</audio> : <p>Voice note could not be loaded. Refresh the ticket to try again.</p> : <p>{message.body}</p>}</article>)}
              {!messages.length && <p className="admin-empty">No messages in this ticket yet.</p>}
            </div>
            <form className="ba-admin-reply" onSubmit={reply}><textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} rows={3} placeholder="Write an official admin response…" required /><button className="service-save-button" type="submit" disabled={!draft.trim() || sending}>{sending ? "Processing…" : "Send admin reply"}</button></form>
          </>}
        </div>
      </div>
    </section>
  );
}
