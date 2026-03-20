import { useEffect, useState, useCallback } from "react";
const API = import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`;
export default function Logs() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const fetchLogs = useCallback(async () => { try { const res = await fetch(`${API}/transactions?limit=200`); if (res.ok) { const d = await res.json(); setTransactions(d); setFilteredLogs(d); } } catch {} finally { setIsLoading(false); } }, []);
  useEffect(() => { fetchLogs(); }, [fetchLogs]);
  useEffect(() => {
    let r = [...transactions];
    if (searchTerm) { const q = searchTerm.toLowerCase(); r = r.filter(t => (t.plate_number ?? t.vehicle_number ?? "").toLowerCase().includes(q) || (t.transporter_name ?? "").toLowerCase().includes(q) || (t.material_type ?? t.material_name ?? "").toLowerCase().includes(q)); }
    if (statusFilter !== "ALL") r = r.filter(t => t.status === statusFilter);
    if (startDate || endDate) r = r.filter(t => { const raw = t.entry_time; if (!raw) return false; const d = new Date(raw).toISOString().split("T")[0]; return (!startDate || d >= startDate) && (!endDate || d <= endDate); });
    setFilteredLogs(r);
  }, [searchTerm, startDate, endDate, statusFilter, transactions]);
  const downloadCSV = () => {
    const h = "Date,Vehicle,Transporter,Material,Net_KG,Net_T,Amount,Payment,Status\n";
    const rows = filteredLogs.map(t => [t.entry_time ? new Date(t.entry_time).toLocaleString() : "", t.plate_number ?? t.vehicle_number ?? "", t.transporter_name ?? "", t.material_type ?? t.material_name ?? "", t.net_weight ?? 0, ((t.net_weight ?? 0)/1000).toFixed(3), t.total_amount ?? 0, t.payment_status ?? "", t.status].join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([h+rows],{type:"text/csv"})); a.download = `Mining_Log_${new Date().toISOString().split("T")[0]}.csv`; a.click();
  };
  const completed = transactions.filter(t => t.status === "COMPLETED");
  const totalRevenue = completed.reduce((a,t) => a + (t.total_amount ?? 0), 0);
  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="grid grid-cols-3 gap-6">
        <div className="bg-white border-t-8 border-blue-500 p-8 rounded-2xl shadow-xl border border-gray-200"><p className="text-gray-400 text-xs font-black uppercase tracking-[0.4em] mb-2">Total Logged</p><p className="text-6xl font-mono font-black text-gray-800">{transactions.length.toString().padStart(3,"0")}</p></div>
        <div className="bg-white border-t-8 border-green-500 p-8 rounded-2xl shadow-xl border border-gray-200"><p className="text-gray-400 text-xs font-black uppercase tracking-[0.4em] mb-2">Completed</p><p className="text-6xl font-mono font-black text-gray-800">{completed.length.toString().padStart(3,"0")}</p></div>
        <div className="bg-white border-t-8 border-orange-500 p-8 rounded-2xl shadow-xl border border-gray-200"><p className="text-gray-400 text-xs font-black uppercase tracking-[0.4em] mb-2">Total Revenue</p><p className="text-4xl font-mono font-black text-orange-400">₹{totalRevenue.toLocaleString("en-IN")}</p></div>
      </div>
      <div className="bg-white p-8 rounded-3xl border-2 border-gray-200 shadow-xl">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <div className="space-y-2"><label className="text-xs text-gray-400 font-black uppercase tracking-widest">Search</label><input type="text" placeholder="Plate / Transporter / Material..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full bg-gray-50 border-2 border-gray-200 rounded-xl px-5 py-3 text-gray-800 text-lg font-bold outline-none focus:border-blue-400 transition-all" /></div>
          <div className="space-y-2"><label className="text-xs text-gray-400 font-black uppercase tracking-widest">From Date</label><input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full bg-gray-50 border-2 border-gray-200 rounded-xl px-5 py-3 text-gray-800 text-lg outline-none focus:border-blue-400 [color-scheme:dark]" /></div>
          <div className="space-y-2"><label className="text-xs text-gray-400 font-black uppercase tracking-widest">To Date</label><input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full bg-gray-50 border-2 border-gray-200 rounded-xl px-5 py-3 text-gray-800 text-lg outline-none focus:border-blue-400 [color-scheme:dark]" /></div>
          <div className="space-y-2"><label className="text-xs text-gray-400 font-black uppercase tracking-widest">Status</label><select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="w-full bg-gray-50 border-2 border-gray-200 rounded-xl px-5 py-3 text-gray-800 text-lg font-bold outline-none focus:border-blue-400 appearance-none"><option value="ALL">All</option><option value="IN">In Yard</option><option value="COMPLETED">Completed</option></select></div>
        </div>
        <div className="flex justify-between items-center border-t-2 border-gray-200 pt-6">
          <span className="text-gray-400 font-black uppercase text-sm tracking-widest">Showing {filteredLogs.length} of {transactions.length}</span>
          <div className="flex gap-4">
            <button onClick={() => { setSearchTerm(""); setStartDate(""); setEndDate(""); setStatusFilter("ALL"); }} className="text-gray-400 hover:text-gray-800 text-sm font-black uppercase transition-colors tracking-widest">Reset</button>
            <button onClick={downloadCSV} className="bg-blue-500 text-slate-900 px-6 py-3 rounded-xl font-black text-sm uppercase shadow-lg active:scale-95 transition-all">📥 Export CSV</button>
            <button onClick={() => window.print()} className="bg-gray-100 hover:bg-gray-100 text-gray-800 px-6 py-3 rounded-xl font-black text-sm uppercase border-2 border-gray-300 transition-all">🖨️ Print</button>
          </div>
        </div>
      </div>
      <div className="bg-white rounded-3xl border-2 border-gray-200 shadow-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50 text-gray-400 text-sm font-black uppercase tracking-widest"><tr><th className="px-8 py-6">Txn ID</th><th className="px-8 py-6">Entry Time</th><th className="px-8 py-6">Plate</th><th className="px-8 py-6">Transporter</th><th className="px-8 py-6">Material</th><th className="px-8 py-6 text-right">Net (T)</th><th className="px-8 py-6 text-right">Amount</th><th className="px-8 py-6 text-center">Payment</th><th className="px-8 py-6 text-center">Status</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? <tr><td colSpan={9} className="px-8 py-16 text-center"><div className="flex items-center justify-center gap-4"><div className="w-8 h-8 border-4 border-blue-400 border-t-transparent rounded-full animate-spin"></div><span className="text-gray-400 font-black uppercase text-lg">Loading logs...</span></div></td></tr>
              : filteredLogs.length === 0 ? <tr><td colSpan={9} className="px-8 py-16 text-center text-gray-300 font-black uppercase text-xl tracking-widest">No records match your filters</td></tr>
              : filteredLogs.map(t => (
                <tr key={t.transaction_id} className="hover:bg-blue-50/40 transition-all">
                  <td className="px-8 py-6 font-mono text-blue-500 font-black text-lg">#{t.transaction_id?.toString().padStart(3,"0")}</td>
                  <td className="px-8 py-6 font-mono text-gray-400 text-sm">{t.entry_time ? new Date(t.entry_time).toLocaleString() : "—"}</td>
                  <td className="px-8 py-6 font-mono font-black text-gray-800 text-xl uppercase">{t.plate_number ?? t.vehicle_number ?? "—"}</td>
                  <td className="px-8 py-6 text-gray-400 font-bold uppercase text-sm">{t.transporter_name ?? "—"}</td>
                  <td className="px-8 py-6"><span className="text-blue-500 font-bold text-base uppercase">{t.material_type ?? t.material_name ?? "Scanning..."}</span></td>
                  <td className="px-8 py-6 text-right font-mono text-green-400 font-bold text-lg">{t.net_weight ? (t.net_weight/1000).toFixed(3) : "—"}</td>
                  <td className="px-8 py-6 text-right font-mono text-lg">{t.total_amount ? <span className="text-orange-400 font-black">₹{t.total_amount.toLocaleString("en-IN")}</span> : <span className="text-gray-300">—</span>}</td>
                  <td className="px-8 py-6 text-center">{t.payment_status ? <span className={`px-4 py-1 rounded-lg text-sm font-black uppercase ${t.payment_status === "PAID" ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"}`}>{t.payment_status}</span> : <span className="text-gray-300">—</span>}</td>
                  <td className="px-8 py-6 text-center"><span className={`px-4 py-2 rounded-xl text-sm font-black uppercase border ${t.status === "COMPLETED" ? "bg-green-500/10 text-green-500 border-green-500/20" : "bg-blue-500/10 text-blue-400 border-blue-500/20"}`}>{t.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
