"use client";

import { useState } from "react";
import { Wallet, Smartphone, PlusCircle, History, ArrowUpRight, RefreshCw, LogOut, CheckCircle } from "lucide-react";

export default function Dashboard() {
  const [balance, setBalance] = useState(1500.00);
  const [selectedService, setSelectedService] = useState("whatsapp");
  const [activeOrder, setActiveOrder] = useState<any>(null);

  const services = [
    { id: "whatsapp", name: "WhatsApp", price: 350, icon: "💬" },
    { id: "telegram", name: "Telegram", price: 250, icon: "✈️" },
    { id: "google", name: "Google / Gmail", price: 300, icon: "🌐" },
    { id: "facebook", name: "Facebook", price: 200, icon: "👥" },
    { id: "twitter", name: "Twitter / X", price: 280, icon: "🕩" },
  ];

  const handleOrderNumber = () => {
    setActiveOrder({
      id: "ord_" + Math.random().toString(36).substring(2, 9),
      service: selectedService,
      number: "+234 912 " + Math.floor(1000 + Math.random() * 9000) + " " + Math.floor(100 + Math.random() * 900),
      code: "Waiting for SMS...",
      status: "active"
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-slate-800 bg-slate-900/50 hidden md:flex flex-col justify-between p-6">
        <div>
          <div className="flex items-center space-x-2 mb-10">
            <div className="bg-emerald-500 text-slate-950 p-2 rounded-xl font-black tracking-wider text-sm">
              BA
            </div>
            <span className="font-bold text-lg bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
              Boi Achiver
            </span>
          </div>
          <nav className="space-y-2">
            <a href="#" className="flex items-center gap-3 px-4 py-3 rounded-xl bg-emerald-500/10 text-emerald-400 font-medium text-sm">
              <Smartphone className="w-4 h-4" /> Marketplace
            </a>
            <a href="#" className="flex items-center gap-3 px-4 py-3 rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white transition font-medium text-sm">
              <Wallet className="w-4 h-4" /> Wallet & Funding
            </a>
            <a href="#" className="flex items-center gap-3 px-4 py-3 rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white transition font-medium text-sm">
              <History className="w-4 h-4" /> Order History
            </a>
          </nav>
        </div>
        <div className="border-t border-slate-800 pt-4">
          <button className="flex items-center gap-3 text-red-400 hover:text-red-300 text-sm font-medium w-full px-4 py-2 transition">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-10 overflow-y-auto">
        <header className="flex justify-between items-center mb-8 pb-6 border-b border-slate-800">
          <div>
            <h1 className="text-2xl font-bold">Dashboard</h1>
            <p className="text-sm text-slate-400">Order instant numbers and monitor verification codes.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="bg-slate-900 border border-slate-800 px-4 py-2 rounded-xl flex items-center gap-3">
              <Wallet className="w-5 h-5 text-emerald-400" />
              <div>
                <p className="text-xs text-slate-400">Wallet Balance</p>
                <p className="font-bold text-emerald-400">₦{balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
              </div>
            </div>
            <button className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 transition">
              <PlusCircle className="w-4 h-4" /> Top Up NGN
            </button>
          </div>
        </header>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Services selector */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-slate-900/60 border border-slate-800 p-6 rounded-2xl">
              <h2 className="text-lg font-semibold mb-4">Select Service</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                {services.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedService(s.id)}
                    className={`p-4 rounded-xl border text-left transition flex flex-col justify-between ${
                      selectedService === s.id
                        ? "bg-emerald-500/10 border-emerald-500 text-emerald-300"
                        : "bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-300"
                    }`}
                  >
                    <span className="text-2xl mb-2">{s.icon}</span>
                    <div>
                      <p className="font-semibold">{s.name}</p>
                      <p className="text-xs text-emerald-400 font-mono mt-1">₦{s.price}</p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="mt-8 pt-6 border-t border-slate-800 flex justify-between items-center">
                <div>
                  <p className="text-sm text-slate-400">Selected: <span className="font-bold text-white capitalize">{selectedService}</span></p>
                  <p className="text-xs text-slate-500">Instant activation & automatic refund on timeout</p>
                </div>
                <button
                  onClick={handleOrderNumber}
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-6 py-3 rounded-xl text-sm transition shadow-lg shadow-emerald-500/20"
                >
                  Get Number Now
                </button>
              </div>
            </div>

            {/* Active Order Box */}
            {activeOrder && (
              <div className="bg-slate-900/80 border border-emerald-500/50 p-6 rounded-2xl shadow-xl">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-semibold text-emerald-400 flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin" /> Active Number Order
                  </h3>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-300 font-mono">
                    {activeOrder.id}
                  </span>
                </div>
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-4">
                  <div>
                    <p className="text-xs text-slate-400">Assigned Phone Number</p>
                    <p className="text-xl font-mono font-bold text-white tracking-wider">{activeOrder.number}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">Verification Code</p>
                    <p className="text-xl font-mono font-bold text-emerald-400">{activeOrder.code}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Activity / Quick stats */}
          <div className="space-y-6">
            <div className="bg-slate-900/60 border border-slate-800 p-6 rounded-2xl">
              <h3 className="font-semibold mb-4">Quick Stats</h3>
              <div className="space-y-4 text-sm">
                <div className="flex justify-between py-2 border-b border-slate-800">
                  <span className="text-slate-400">Total Orders</span>
                  <span className="font-bold">12</span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-800">
                  <span className="text-slate-400">Successful Verifications</span>
                  <span className="font-bold text-emerald-400">11</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-400">Success Rate</span>
                  <span className="font-bold">91.6%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
