/**
 * Transactions.tsx
 * 
 * ❌ OLD: import { fetchTransactions } from "../api/transactions" — file doesn't exist, crashes app
 * ✅ FIXED: Direct fetch to /transactions, styled to match design system
 */

import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`;

export default function Transactions() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API}/transactions?limit=200`)
      .then((res) => {
        if (!res.ok) throw new Error(`Server error: ${res.status}`);
        return res.json();
      })
      .then((data) => setTransactions(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const getPlate = (t: any) => t.plate_number ?? t.vehicle_number ?? `VID-${t.vehicle_id}`;
  const getMaterial = (t: any) => t.material_name ?? t.material_type ?? "—";

  if (loading) return (
    <div className="flex items-center justify-center py-32 gap-4">
      <div className="w-10 h-10 border-4 border-blue-400 border-t-transparent rounded-full animate-spin"></div>
      <span className="text-gray-400 font-black uppercase text-xl tracking-widest">Loading transactions...</span>
    </div>
  );

  if (error) return (
    <div className="bg-red-500/10 border-2 border-red-500/30 rounded-2xl p-10 text-center">
      <p className="text-red-400 font-black uppercase text-xl">❌ {error}</p>
      <p className="text-gray-400 text-sm mt-2">Check that FastAPI is running on port 8000</p>
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-5xl font-black text-gray-800 uppercase tracking-tighter">Transactions</h1>
          <p className="text-blue-500 font-black uppercase tracking-[0.3em] text-lg mt-1">
            All Records — mining_db
          </p>
        </div>
        <span className="bg-white px-6 py-3 rounded-full text-blue-500 font-mono font-black border border-gray-200 text-lg">
          {transactions.length.toString().padStart(3, "0")} Records
        </span>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border-2 border-gray-200 shadow-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50 text-gray-400 text-sm font-black uppercase tracking-widest">
              <tr>
                <th className="px-8 py-6">Txn ID</th>
                <th className="px-8 py-6">Vehicle</th>
                <th className="px-8 py-6">Material</th>
                <th className="px-8 py-6 text-right">Entry Wt</th>
                <th className="px-8 py-6 text-right">Exit Wt</th>
                <th className="px-8 py-6 text-right">Net Wt</th>
                <th className="px-8 py-6 text-right">Amount</th>
                <th className="px-8 py-6 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {transactions.length === 0 ? (
                <tr><td colSpan={8} className="px-8 py-16 text-center text-gray-300 font-black uppercase text-xl tracking-widest">
                  No transactions recorded yet
                </td></tr>
              ) : (
                transactions.map((t) => (
                  <tr key={t.transaction_id} className="hover:bg-blue-50/40 transition-all">
                    <td className="px-8 py-6 font-mono font-black text-blue-500 text-lg">
                      #{t.transaction_id?.toString().padStart(3, "0")}
                    </td>
                    <td className="px-8 py-6">
                      <div className="font-black text-gray-800 text-2xl uppercase font-mono">{getPlate(t)}</div>
                      {t.transporter_name && (
                        <div className="text-gray-400 text-sm font-bold uppercase mt-1">{t.transporter_name}</div>
                      )}
                    </td>
                    <td className="px-8 py-6 text-blue-400 font-bold uppercase text-lg">{getMaterial(t)}</td>
                    <td className="px-8 py-6 text-right font-mono text-blue-400 text-lg">
                      {t.entry_weight ? t.entry_weight.toLocaleString() : "—"}
                    </td>
                    <td className="px-8 py-6 text-right font-mono text-purple-400 text-lg">
                      {t.exit_weight ? t.exit_weight.toLocaleString() : "—"}
                    </td>
                    <td className="px-8 py-6 text-right font-mono text-green-400 font-black text-xl">
                      {t.net_weight ? `${t.net_weight.toLocaleString()}` : "—"}
                    </td>
                    <td className="px-8 py-6 text-right font-mono text-orange-400 font-black text-xl">
                      {t.total_amount ? `₹${t.total_amount.toLocaleString("en-IN")}` : "—"}
                    </td>
                    <td className="px-8 py-6 text-center">
                      <span className={`px-4 py-2 rounded-xl text-sm font-black uppercase border ${
                        t.status === "COMPLETED"
                          ? "bg-green-500/10 text-green-500 border-green-500/20"
                          : "bg-blue-500/10 text-blue-400 border-blue-500/20"
                      }`}>
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
