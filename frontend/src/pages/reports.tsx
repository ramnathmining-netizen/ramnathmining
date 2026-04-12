import { useState, useRef, useEffect } from "react";
import { getTransactionsInDateRange, getTransporters, calculateDailyReportSummary, calculateTransporterReportSummary, calculatePendingReportSummary, formatTransactionForReport } from "../api/supabaseQueries";

const API = import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`;

const EXPORT_COLS = ["date","vehicle_number","transporter","owner_name","mobile","royalty_number","royalty_weight","net_weight_kg","material","material_rate","total_amount","lease","site","payment_status"];
const EXPORT_HDRS = ["Date","Vehicle No","Transporter","Owner Name","Mobile","Royalty No","Royalty Wt(tonne)","Net Wt(tonne)","Material","Rate/tonne","Amount","Lease","Site","Status"];

const downloadExcel = (rows: any[], title: string, fromDate: string, toDate: string) => {
  if (!rows.length) return;
  const now          = new Date().toLocaleString("en-IN");
  const totalAmt     = rows.reduce((s, r) => s + (parseFloat(r.total_amount) || 0), 0);
  const totalPaid    = rows.filter(r => r.payment_status === "PAID").reduce((s, r) => s + (parseFloat(r.total_amount) || 0), 0);
  const totalPending = rows.filter(r => r.payment_status === "PENDING").reduce((s, r) => s + (parseFloat(r.total_amount) || 0), 0);

  const esc = (v: any) => { const s = String(v ?? "—"); return s.includes(",") ? `"${s}"` : s; };

  const lines = [
    ["RAMNATH ENTERPRISE"],
    [`Report Generated: ${now}`],
    [`Period: ${fromDate} to ${toDate}`],
    [`Report: ${title}`],
    [],
    EXPORT_HDRS,
    ...rows.map(r => EXPORT_COLS.map(k => {
      if (k === "material_rate") return esc(r[k] ? r[k] : undefined);
      return esc(r[k]);
    })),
    [],
    ["","","","","","","","","","TOTAL AMOUNT","TOTAL PAID","","","TOTAL PENDING"],
    ["","","","","","","","","",totalAmt.toFixed(2), totalPaid.toFixed(2),"","",totalPending.toFixed(2)],
  ];

  const csv  = lines.map(row => (row as any[]).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href = url; a.download = `${title.replace(/ /g,"_")}_${fromDate}_${toDate}.csv`;
  a.click(); URL.revokeObjectURL(url);
};

const downloadPDF = (rows: any[], title: string, fromDate: string, toDate: string) => {
  if (!rows.length) return;
  const now          = new Date().toLocaleString("en-IN");
  const totalAmt     = rows.reduce((s, r) => s + (parseFloat(r.total_amount) || 0), 0);
  const totalPaid    = rows.filter(r => r.payment_status === "PAID").reduce((s, r) => s + (parseFloat(r.total_amount) || 0), 0);
  const totalPending = rows.filter(r => r.payment_status === "PENDING").reduce((s, r) => s + (parseFloat(r.total_amount) || 0), 0);
  const fmtINR = (n: number) => `Rs.${n.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

  const html = `<html><head><style>
    @page { size: A4 landscape; margin: 10mm; }
    @media print { body { margin: 0; } }
    body { font-family: Arial, sans-serif; font-size: 8px; color: #000; }
    .header { text-align: center; margin-bottom: 10px; border-bottom: 2px solid #000; padding-bottom: 8px; }
    .header h1 { font-size: 15px; font-weight: 900; margin: 0 0 3px; text-transform: uppercase; letter-spacing: 2px; }
    .header p  { font-size: 9px; margin: 2px 0; color: #333; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: #1e293b; color: #fff; padding: 5px 4px; text-align: left; font-size: 8px; text-transform: uppercase; white-space: nowrap; }
    td { padding: 4px; border-bottom: 1px solid #ddd; font-size: 8px; }
    tr:nth-child(even) td { background: #f8fafc; }
    .totals td { font-weight: 900; background: #f1f5f9 !important; border-top: 2px solid #000; font-size: 9px; }
  </style></head><body>
    <div class="header">
      <h1>RAMNATH ENTERPRISE</h1>
      <p><strong>Report: ${title}</strong></p>
      <p>Generated: ${now}</p>
      <p>Period: ${fromDate} &nbsp;—&nbsp; ${toDate}</p>
    </div>
    <table>
      <thead><tr>${EXPORT_HDRS.map(h => `<th>${h}</th>`).join("")}</tr></thead>
      <tbody>
        ${rows.map(r => `<tr>${EXPORT_COLS.map(k => {
          if (k === "material_rate") return `<td>${r[k] ? r[k] : "—"}</td>`;
          return `<td>${r[k] ?? "—"}</td>`;
        }).join("")}</tr>`).join("")}
        <tr class="totals">
          <td colspan="10" style="text-align:right;font-weight:900">TOTALS →</td>
          <td><strong>${fmtINR(totalAmt)}</strong></td>
          <td></td><td></td>
          <td><span style="color:green">Paid: ${fmtINR(totalPaid)}</span><br/><span style="color:red">Due: ${fmtINR(totalPending)}</span></td>
        </tr>
      </tbody>
    </table>
  </body></html>`;

  const win = window.open("", "_blank");
  if (win) { win.document.write(html); win.document.close(); setTimeout(() => win.print(), 500); }
};

export default function Reports({ transporterFilter, setSlipData }: { transporterFilter?: string, setSlipData?: (data: any) => void } = {}) {
  const [reportView,       setReportView]       = useState(typeof transporterFilter === "string" && transporterFilter ? "transporter" : "daily");
  const [fromDate,         setFromDate]         = useState(new Date().toISOString().split('T')[0]);
  const [toDate,           setToDate]           = useState(new Date().toISOString().split('T')[0]);
  const [data,             setData]             = useState<any>(null);
  const [isLoading,        setIsLoading]        = useState(false);
  const [transporters,     setTransporters]     = useState<string[]>([]);
  const [selectedTransporter, setSelectedTransporter] = useState(typeof transporterFilter === "string" ? transporterFilter : "");

  const fromRef = useRef<HTMLInputElement>(null);
  const toRef   = useRef<HTMLInputElement>(null);

  // Check if running on local hardware (backend) or web (Supabase)
  const isHardwareEnabled = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  // Change password state (client only)
  const [showPwForm,  setShowPwForm]  = useState(false);
  const [oldPw,       setOldPw]       = useState("");
  const [newPw,       setNewPw]       = useState("");
  const [confirmPw,   setConfirmPw]   = useState("");
  const [pwMsg,       setPwMsg]       = useState("");
  const [pwError,     setPwError]     = useState("");

  const handleChangePassword = async () => {
    setPwMsg(""); setPwError("");
    if (!oldPw || !newPw || !confirmPw) return setPwError("All fields required.");
    if (newPw.length < 4)              return setPwError("New password min 4 characters.");
    if (newPw !== confirmPw)           return setPwError("Passwords do not match.");
    try {
      const session = JSON.parse(localStorage.getItem("mining_session") || "{}");
      const r = await fetch(`${API}/auth/change-password`, {
        method: "POST",
        headers: { "ngrok-skip-browser-warning": "69420", "Content-Type": "application/json" },
        body: JSON.stringify({ username: session.username, old_password: oldPw, new_password: newPw })
      });
      const d = await r.json();
      if (!r.ok) return setPwError(d.detail || "Failed.");
      setPwMsg("✅ Password changed successfully.");
      setOldPw(""); setNewPw(""); setConfirmPw("");
      setTimeout(() => setShowPwForm(false), 1500);
    } catch { setPwError("Server error."); }
  };

  // Fetch transporter names when tab is selected
  useEffect(() => {
    // CLIENT: locked to their own transporter only
    if (transporterFilter) {
      setTransporters([transporterFilter]);
      setSelectedTransporter(transporterFilter);
      return;
    }
    if (reportView === "transporter") {
      if (!isHardwareEnabled) {
        // ── SUPABASE MODE ──
        getTransporters()
          .then(d => {
            setTransporters(Array.isArray(d) ? d : []);
            if (d?.length > 0) setSelectedTransporter(d[0]);
          })
          .catch(console.error);
      } else {
        // ── BACKEND API MODE ──
        fetch(`${API}/reports/transporters`)
          .then(r => r.json())
          .then(d => {
            setTransporters(d.transporters || []);
            if (d.transporters?.length > 0) setSelectedTransporter(d.transporters[0]);
          })
          .catch(console.error);
      }
    }
  }, [reportView, transporterFilter, isHardwareEnabled]);

  // CLIENT: auto-default to transporter tab and lock daily/pending to their data
  useEffect(() => {
    if (transporterFilter) setReportView("transporter");
  }, [transporterFilter]);

  const handleRunQuery = async () => {
    if (reportView === "transporter" && !selectedTransporter) return;
    setIsLoading(true); 
    setData(null);
    try {
      if (!isHardwareEnabled) {
        // ── SUPABASE MODE ──
        const transactions = await getTransactionsInDateRange(
          fromDate, 
          toDate, 
          reportView === "transporter" ? selectedTransporter : (reportView === "daily" || reportView === "pending" ? transporterFilter : undefined)
        );

        let summary: any, rows: any[];

        if (reportView === "daily") {
          summary = calculateDailyReportSummary(transactions);
          rows = transactions.map((t) => formatTransactionForReport(t));
        } else if (reportView === "transporter") {
          summary = calculateTransporterReportSummary(transactions, selectedTransporter);
          rows = transactions.map((t) => formatTransactionForReport(t));
        } else if (reportView === "pending") {
          // For pending, filter only PENDING transactions
          const pendingTxns = transactions.filter(t => t.payment_status === "PENDING");
          summary = calculatePendingReportSummary(pendingTxns);
          rows = pendingTxns.map((t) => formatTransactionForReport(t));
        }

        setData({ summary, rows });
      } else {
        // ── BACKEND API MODE ──
        let url = "";
        if (reportView === "daily") {
          url = `${API}/reports/daily?from_date=${fromDate}&to_date=${toDate}${transporterFilter ? "&transporter_name=" + encodeURIComponent(transporterFilter) : ""}`;
        } else if (reportView === "transporter") {
          url = `${API}/reports/transporter?transporter_name=${encodeURIComponent(selectedTransporter)}&from_date=${fromDate}&to_date=${toDate}`;
        } else if (reportView === "pending") {
          url = `${API}/reports/pending?from_date=${fromDate}&to_date=${toDate}${transporterFilter ? "&transporter_name=" + encodeURIComponent(transporterFilter) : ""}`;
        }
        const res  = await fetch(url);
        if (!res.ok) throw new Error(`API Error: ${res.status} ${res.statusText}`);
        const json = await res.json();
        setData(json);
      }
    } catch (e) {
      console.error("Report error:", e);
    } finally {
      setIsLoading(false);
    }
  };

  const fmt = (n: number) => Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });

  // ── Summary cards ─────────────────────────────────────────────────────────
  const renderSummary = () => {
    if (!data?.summary) return null;
    const s = data.summary;
    const cards =
      reportView === "daily"       ? [["Total Trips", s.total_trips], ["Total Weight", `${fmt(s.total_weight_kg)} tonne`], ["Total Revenue", `₹${fmt(s.total_revenue)}`]] :
      reportView === "transporter" ? [["Transporter", s.transporter], ["Total Trips", s.total_trips], ["Total Weight", `${fmt(s.total_weight_kg)} tonne`], ["Total Revenue", `₹${fmt(s.total_revenue)}`], ["Pending Amount", `₹${fmt(s.total_pending)}`]] :
                                     [["Pending Trips", s.total_pending], ["Total Pending", `₹${fmt(s.total_pending_amount)}`]];
    return (
      <div className="flex gap-6 mb-8 flex-wrap">
        {cards.map(([label, val]) => (
          <div key={label as string} className="bg-gray-50 border-2 border-gray-200 rounded-2xl px-8 py-5">
            <div className="text-gray-400 text-sm font-black uppercase tracking-widest">{label}</div>
            <div className="text-gray-800 text-3xl font-black font-mono mt-1">{val}</div>
          </div>
        ))}
      </div>
    );
  };

  // ── Table — same 13 columns for all 3 report types ───────────────────────
  const HEADERS = ["Date","Vehicle No","Transporter","Owner Name","Mobile","Royalty No","Royalty Wt (tonne)","Net Wt (tonne)","Material","Rate/tonne","Amount","Lease","Site","Status"];

  const renderTable = () => {
    if (!data?.rows?.length) return (
      <div className="bg-gray-100/50 rounded-[30px] border-4 border-dashed border-gray-200 p-24 text-center">
        <p className="text-5xl font-black uppercase mb-6 text-slate-700">No Records Found</p>
        <p className="text-2xl font-bold uppercase tracking-[0.2em] text-gray-400">Try a different date range</p>
      </div>
    );

    const totalAmt     = data.rows.reduce((s: number, r: any) => s + (parseFloat(r.total_amount) || 0), 0);
    const totalPaid    = data.rows.filter((r: any) => r.payment_status === "PAID").reduce((s: number, r: any) => s + (parseFloat(r.total_amount) || 0), 0);
    const totalPending = data.rows.filter((r: any) => r.payment_status === "PENDING").reduce((s: number, r: any) => s + (parseFloat(r.total_amount) || 0), 0);

    return (
      <div className="rounded-2xl sm:rounded-[30px] border-2 sm:border-4 border-gray-200">
        <div className="hidden lg:block overflow-x-auto w-full">
          <table className="w-full text-left">
          <thead>
            <tr className="bg-gray-100 text-red-700 text-xl font-black uppercase">
              {HEADERS.map(h => <th key={h} className="p-5 border-b-4 border-gray-200 whitespace-nowrap">{h}</th>)}
              {setSlipData && <th className="p-5 border-b-4 border-gray-200 whitespace-nowrap text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="text-gray-800 text-lg font-bold">
            {data.rows.map((r: any) => (
              <tr key={r.transaction_id} className="border-b-2 border-gray-200 hover:bg-gray-50/50">
                <td className="p-5 text-gray-600 font-mono whitespace-nowrap">{r.date}</td>
                <td className="p-5 font-mono uppercase text-red-600">{r.vehicle_number}</td>
                <td className="p-5 uppercase">{r.transporter}</td>
                <td className="p-5">{r.owner_name}</td>
                <td className="p-5 font-mono text-red-600">{r.mobile}</td>
                <td className="p-5 font-mono">{r.royalty_number}</td>
                <td className="p-5 font-mono text-right">{r.royalty_weight}</td>
                <td className="p-5 font-mono text-red-300 text-right">{fmt(r.net_weight_kg)}</td>
                <td className="p-5 uppercase">{r.material}</td>
                <td className="p-5 font-mono text-right">{r.material_rate ? `₹${fmt(r.material_rate)}` : "—"}</td>
                <td className="p-5 font-mono font-black text-green-400 text-right">₹{fmt(r.total_amount)}</td>
                <td className="p-5">{r.lease}</td>
                <td className="p-5">{r.site}</td>
                <td className="p-5">
                  <span className={`px-3 py-1 rounded-xl text-base font-black ${r.payment_status === "PAID" ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}>
                    {r.payment_status}
                  </span>
                </td>
                {setSlipData && (
                  <td className="p-5 text-right">
                    <button
                      onClick={() => setSlipData(r)}
                      className="bg-yellow-500 hover:bg-yellow-400 text-slate-950 text-base font-black py-2 px-4 rounded-xl uppercase transition-all shadow-md active:scale-95 border-b-4 border-yellow-700 whitespace-nowrap"
                    >
                      🖨️ View Slip
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          {/* Totals row */}
          <tfoot>
            <tr className="bg-gray-100 border-t-4 border-red-600">
              <td colSpan={10} className="p-5 text-right text-red-700 font-black uppercase text-lg tracking-widest">Totals →</td>
              <td className="p-5 font-black text-xl text-gray-800 font-mono text-right">₹{fmt(totalAmt)}</td>
              <td colSpan={2} className="p-5"></td>
              <td className="p-5 text-sm font-black">
                <div className="text-green-400">Paid: ₹{fmt(totalPaid)}</div>
                <div className="text-red-400 mt-1">Due: ₹{fmt(totalPending)}</div>
              </td>
              {setSlipData && <td className="p-5"></td>}
            </tr>
          </tfoot>
        </table>
        </div>

        {/* MOBILE CARDS VIEW */}
        <div className="lg:hidden flex flex-col divide-y divide-gray-200">
          {data.rows.map((r: any) => (
            <div key={r.transaction_id} className="p-4 flex flex-col gap-3">
              <div className="flex justify-between items-start">
                <div>
                  <div className="text-lg font-bold uppercase text-red-600">{r.vehicle_number}</div>
                  <div className="text-sm font-bold uppercase text-gray-500 mt-1">{r.transporter}</div>
                </div>
                <div className="text-right">
                  <span className={`px-2 py-1 rounded-lg text-xs font-black ${r.payment_status === "PAID" ? "bg-green-500/20 text-green-600" : "bg-red-500/20 text-red-600"}`}>
                    {r.payment_status}
                  </span>
                  <div className="font-mono text-gray-500 text-xs font-bold mt-2">{r.date}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 bg-gray-50 p-3 rounded-xl border border-gray-100">
                <div>
                  <p className="text-xs text-gray-400 font-bold uppercase">Net Wt</p>
                  <p className="text-sm font-bold text-red-600">{fmt(r.net_weight_kg)} t</p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 font-bold uppercase text-right">Amount</p>
                  <p className="text-sm font-bold text-green-600 text-right">₹{fmt(r.total_amount)}</p>
                </div>
              </div>
              <div className="text-xs text-gray-500 font-bold bg-gray-100 p-2 rounded-lg">
                Material: {r.material} @ ₹{fmt(r.material_rate)}/t
              </div>
              {setSlipData && (
                <button
                  onClick={() => setSlipData(r)}
                  className="w-full bg-yellow-500 hover:bg-yellow-400 text-slate-950 text-xs font-black py-2 rounded-xl uppercase transition-all mt-1"
                >
                  🖨️ View Slip
                </button>
              )}
            </div>
          ))}
          {/* Mobile Totals Footer */}
          <div className="p-4 bg-gray-100 border-t-4 border-red-600 flex flex-col gap-2">
            <div className="flex justify-between items-center text-sm font-black text-gray-800 uppercase">
              <span>Total Revenue:</span>
              <span className="font-mono text-lg">₹{fmt(totalAmt)}</span>
            </div>
            <div className="flex justify-between text-xs font-bold">
              <span className="text-green-600">Paid: ₹{fmt(totalPaid)}</span>
              <span className="text-red-600">Due: ₹{fmt(totalPending)}</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4 sm:p-8 space-y-6 sm:space-y-10 animate-in fade-in duration-700 pb-20">

      {/* CLIENT banner — shows whose reports they are viewing */}
      {transporterFilter && (
        <div className="space-y-4">
          <div className="bg-green-500/10 border-2 border-green-500/40 rounded-2xl sm:rounded-3xl p-4 sm:px-10 sm:py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 sm:gap-6">
              <span className="text-3xl sm:text-4xl">🏢</span>
              <div>
                <p className="text-green-400 font-black uppercase tracking-widest text-xs sm:text-sm">Viewing Reports For</p>
                <p className="text-gray-800 font-black text-xl sm:text-2xl uppercase">{transporterFilter}</p>
              </div>
            </div>
            <button
              onClick={() => { setShowPwForm(v => !v); setPwMsg(""); setPwError(""); }}
              className="w-full sm:w-auto flex items-center justify-center gap-3 px-6 sm:px-8 py-3 sm:py-4 rounded-xl sm:rounded-2xl bg-gray-100 hover:bg-gray-100 text-gray-800 font-black uppercase text-xs sm:text-sm transition-all border-2 border-gray-300"
            >
              <span>🔑</span> Change Password
            </button>
          </div>

          {showPwForm && (
            <div className="bg-white border-2 border-gray-200 rounded-3xl p-10 space-y-6">
              <p className="text-red-700 font-black uppercase tracking-widest text-lg">Change Password</p>
              {pwError && <p className="text-red-400 font-bold">{pwError}</p>}
              {pwMsg   && <p className="text-green-400 font-bold">{pwMsg}</p>}
              <div className="grid grid-cols-3 gap-6">
                <div>
                  <p className="text-gray-400 text-sm font-black uppercase mb-2">Current Password</p>
                  <input type="password" value={oldPw} onChange={e => setOldPw(e.target.value)}
                    className="w-full bg-gray-100 border-2 border-gray-300 rounded-2xl px-6 py-4 text-gray-800 font-bold outline-none focus:border-red-600" />
                </div>
                <div>
                  <p className="text-gray-400 text-sm font-black uppercase mb-2">New Password</p>
                  <input type="password" value={newPw} onChange={e => setNewPw(e.target.value)}
                    className="w-full bg-gray-100 border-2 border-gray-300 rounded-2xl px-6 py-4 text-gray-800 font-bold outline-none focus:border-red-600" />
                </div>
                <div>
                  <p className="text-gray-400 text-sm font-black uppercase mb-2">Confirm Password</p>
                  <input type="password" value={confirmPw} onChange={e => setConfirmPw(e.target.value)}
                    className="w-full bg-gray-100 border-2 border-gray-300 rounded-2xl px-6 py-4 text-gray-800 font-bold outline-none focus:border-red-600" />
                </div>
              </div>
              <button onClick={handleChangePassword}
                className="px-12 py-5 rounded-2xl bg-red-700 text-white font-black uppercase text-lg hover:bg-red-600 transition-all">
                Update Password
              </button>
            </div>
          )}
        </div>
      )}

      {/* MENU — admin sees all 3, client sees only their 2 tabs */}
      <div className={`grid gap-4 sm:gap-6 grid-cols-1 ${transporterFilter ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
        {[
          ...(transporterFilter ? [] : [{ id: "daily", label: "Daily Transactions", icon: "📅" }]),
          { id: "transporter", label: "My Trips",        icon: "🚛" },
          { id: "pending",     label: "Pending Payments", icon: "💳" },
        ].map(item => (
          <button key={item.id}
            onClick={() => { setReportView(item.id); setData(null); }}
            className={`p-8 rounded-[30px] border-4 transition-all flex flex-col items-center gap-4 ${
              reportView === item.id
              ? "bg-red-700 border-yellow-400 text-white scale-105 shadow-[0_20px_50px_rgba(234,179,8,0.3)]"
              : "bg-white border-gray-200 text-gray-400 hover:bg-gray-100"
            }`}>
            <span className="text-5xl">{item.icon}</span>
            <span className="text-2xl font-black uppercase tracking-tighter">{item.label}</span>
          </button>
        ))}
      </div>

      {/* FILTER PANEL — your original style */}
      <div className="bg-white p-6 sm:p-12 rounded-3xl sm:rounded-[40px] border-4 border-gray-200 shadow-2xl">
        {/* TRANSPORTER DROPDOWN — shown above dates when transporter tab active */}
        {reportView === "transporter" && (
          <div className="mb-10">
            <label className="text-xl font-black text-red-700 uppercase tracking-widest ml-2 block mb-4">
              Select Transporter
            </label>
            {transporters.length === 0 ? (
              <p className="text-gray-400 text-lg font-bold">No transporters found in vehicles table.</p>
            ) : (
              <select
                value={selectedTransporter}
                onChange={e => setSelectedTransporter(e.target.value)}
                className="w-full bg-gray-100 border-4 border-red-600 rounded-3xl px-8 py-6 text-3xl font-black text-gray-800 outline-none cursor-pointer"
              >
                {transporters.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">

          {/* FROM DATE */}
          <div className="space-y-4">
            <label className="text-xl font-black text-green-500 uppercase tracking-widest ml-2">Start Range</label>
            <div className="relative" onClick={() => fromRef.current?.showPicker()}>
              <input ref={fromRef} type="date" value={fromDate} onChange={e => setFromDate(e.target.value)}
                className="w-full bg-gray-100 border-4 border-gray-200 rounded-3xl px-8 py-6 text-3xl font-black text-gray-800 outline-none focus:border-green-500 cursor-pointer appearance-none" />
              <span className="absolute right-8 top-1/2 -translate-y-1/2 text-4xl pointer-events-none">📅</span>
            </div>
          </div>

          {/* TO DATE */}
          <div className="space-y-4">
            <label className="text-xl font-black text-red-500 uppercase tracking-widest ml-2">End Range</label>
            <div className="relative" onClick={() => toRef.current?.showPicker()}>
              <input ref={toRef} type="date" value={toDate} onChange={e => setToDate(e.target.value)}
                className="w-full bg-gray-100 border-4 border-gray-200 rounded-3xl px-8 py-6 text-3xl font-black text-gray-800 outline-none focus:border-red-500 cursor-pointer appearance-none" />
              <span className="absolute right-8 top-1/2 -translate-y-1/2 text-4xl pointer-events-none">📅</span>
            </div>
          </div>

          {/* RUN QUERY */}
          <div className="flex items-end">
            <button onClick={handleRunQuery}
              className="w-full bg-red-800 hover:bg-red-700 text-gray-800 text-3xl font-black py-7 rounded-3xl uppercase shadow-2xl transition-all active:scale-95 border-b-8 border-red-800">
              {isLoading ? "Fetching..." : "Run Query"}
            </button>
          </div>
        </div>
      </div>

      {/* RESULTS */}
      <div className="bg-white rounded-3xl sm:rounded-[50px] border-4 border-gray-200 shadow-2xl overflow-hidden">
        <div className="bg-gray-50 p-6 sm:px-12 sm:py-10 border-b-4 border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 sm:gap-6">
            <span className="text-4xl sm:text-6xl">📋</span>
            <div>
              <h2 className="text-xl sm:text-4xl font-black text-gray-800 uppercase tracking-tight">
                {reportView === "daily" ? "Daily Transactions" : reportView === "transporter" ? `Transporter: ${selectedTransporter}` : "Pending Payments"}
              </h2>
              <p className="text-red-700 text-sm sm:text-xl font-bold uppercase tracking-widest">{fromDate} ➔ {toDate}</p>
            </div>
          </div>
          {data?.rows?.length > 0 && (
            <div className="flex gap-2 sm:gap-4 w-full sm:w-auto">
              <button
                onClick={() => {
                  const title = reportView === "daily" ? "Daily Transactions" : reportView === "transporter" ? `Transporter - ${selectedTransporter}` : "Pending Payments";
                  downloadExcel(data.rows, title, fromDate, toDate);
                }}
                className="flex-1 sm:flex-none flex justify-center items-center gap-2 bg-green-700 hover:bg-green-600 text-white px-4 sm:px-8 py-3 sm:py-4 rounded-xl sm:rounded-2xl font-black uppercase text-sm sm:text-lg border-2 border-green-600 transition-colors">
                <span className="text-lg sm:text-2xl">📊</span> Excel
              </button>
              <button
                onClick={() => {
                  const title = reportView === "daily" ? "Daily Transactions" : reportView === "transporter" ? `Transporter - ${selectedTransporter}` : "Pending Payments";
                  downloadPDF(data.rows, title, fromDate, toDate);
                }}
                className="flex-1 sm:flex-none flex justify-center items-center gap-2 bg-red-700 hover:bg-red-600 text-white px-4 sm:px-8 py-3 sm:py-4 rounded-xl sm:rounded-2xl font-black uppercase text-sm sm:text-lg border-2 border-red-600 transition-colors">
                <span className="text-lg sm:text-2xl">📄</span> PDF
              </button>
            </div>
          )}
        </div>

        <div className="p-4 sm:p-12">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-6">
              <div className="w-20 h-20 border-8 border-red-800 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-3xl font-black text-gray-400 uppercase animate-pulse">Fetching from mining_db...</p>
            </div>
          ) : data ? (
            <>
              {renderSummary()}
              {renderTable()}
            </>
          ) : (
            <div className="bg-gray-100/50 rounded-[30px] border-4 border-dashed border-gray-200 p-24 text-center">
              <p className="text-5xl font-black uppercase mb-6 text-slate-700">Awaiting Query</p>
              <p className="text-2xl font-bold uppercase tracking-[0.2em] text-gray-400">Pick your date range and execute to load records</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
