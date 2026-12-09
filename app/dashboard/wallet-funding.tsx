"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Transaction = { type: string; amount_kobo: number; status: string; reference: string; created_at: string };

export default function WalletFunding() {
  const [balance, setBalance] = useState(0);
  const [amount, setAmount] = useState("1000");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const [notice, setNotice] = useState("");
  const [history, setHistory] = useState<Transaction[]>([]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    const supabase = createClient();
    const { data, error } = await supabase.from("wallet_transactions")
      .select("type, amount_kobo, status, reference, created_at")
      .eq("status", "completed").order("created_at", { ascending: false }).limit(100);
    if (!error && data) {
      const rows = data as Transaction[];
      setHistory(rows.slice(0, 5));
      setBalance(rows.reduce((sum, row) => sum + (["credit", "refund", "adjustment"].includes(row.type) ? Number(row.amount_kobo) : -Number(row.amount_kobo)), 0));
    }
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void refresh();
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);

  async function startFunding(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const naira = Number(amount);
    if (!Number.isFinite(naira) || !Number.isInteger(naira) || naira < 100 || naira > 500000) {
      setNotice("Enter a whole-naira amount from ₦100 to ₦500,000.");
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) throw new Error("Your session expired. Sign in again.");
      const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (!baseUrl || !publicKey) throw new Error("Marketplace payment configuration is missing.");
      const response = await fetch(`${baseUrl}/functions/v1/monnify-create-payment`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, apikey: publicKey, "Content-Type": "application/json" },
        body: JSON.stringify({ amount_kobo: naira * 100 })
      });
      const result = await response.json();
      if (!response.ok || typeof result.checkout_url !== "string") throw new Error(result.error ?? "Unable to start Monnify checkout.");
      window.location.assign(result.checkout_url);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to start Monnify checkout.");
      setLoading(false);
    }
  }

  return (
    <section className="container marketplace-wallet" aria-labelledby="wallet-title">
      <div className="wallet-funding-main">
        <span className="section-kicker">ACCOUNT BALANCE</span>
        <h2 id="wallet-title">Wallet</h2>
        <div className="wallet-balance">{refreshing ? "Loading…" : `₦${(balance / 100).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}</div>
        <p>Wallet credits are added only after BOI ACHIVER verifies your payment directly with Monnify.</p>
        <form className="wallet-funding-form" onSubmit={startFunding}>
          <label htmlFor="wallet-fund-amount">Amount (NGN)</label>
          <div className="wallet-funding-controls">
            <input id="wallet-fund-amount" type="number" min="100" max="500000" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} required />
            <button type="submit" disabled={loading}>{loading ? "Preparing…" : "Fund wallet"}</button>
          </div>
          <small>Minimum ₦100 · Maximum ₦500,000 per checkout · Secure Monnify checkout</small>
        </form>
        {notice && <p className="wallet-notice" role="alert">{notice}</p>}
        <button className="wallet-refresh" type="button" onClick={() => void refresh()} disabled={refreshing}>Refresh balance</button>
      </div>
      <div className="wallet-history">
        <strong>Recent wallet activity</strong>
        {history.length ? history.map((item) => <div className="wallet-history-row" key={item.reference}><span>{item.type === "debit" ? "Wallet debit" : "Wallet credit"}<small>{new Date(item.created_at).toLocaleString()}</small></span><b>{item.type === "debit" ? "−" : "+"}₦{(Number(item.amount_kobo) / 100).toLocaleString("en-NG", { minimumFractionDigits: 2 })}</b></div>) : <p>No completed wallet transactions yet.</p>}
      </div>
    </section>
  );
}
