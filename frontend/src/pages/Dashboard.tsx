import { useEffect, useState, useCallback } from "react";
import EntryForm from "../components/EntryForm";
import { supabase } from "../api/supabaseClient";
import { fetchTransactions as apiFetchTransactions } from "../api/transactions";

interface DashboardProps {
  setSlipData: (data: any) => void;
  onRegisterPlate?: (plate: string) => void;
  onViewPending?: () => void;
  userRole?: string;
}

export default function Dashboard({ setSlipData, onRegisterPlate, onViewPending, userRole }: DashboardProps) {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [unregPopup,   setUnregPopup]   = useState<{plate:string}|null>(null);
  const [pendingCount, setPendingCount] = useState<number>(0);
  
  const isHardwareEnabled = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  const fetchPendingCount = useCallback(async () => {
    try {
      if (!isHardwareEnabled) {
          const { count } = await supabase.from('transactions').select('*', { count: 'exact', head: true }).eq('payment_status', 'PENDING');
          setPendingCount(count || 0);
          return;
      }
      const res = await fetch(`${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}/reports/pending`, { headers: { "ngrok-skip-browser-warning": "69420" } });
      if (res.ok) {
        const data = await res.json();
        setPendingCount(data.summary?.total_pending || 0);
      }
    } catch (e) {}
  }, [isHardwareEnabled]);

  useEffect(() => {
    fetchPendingCount();
    const interval = setInterval(fetchPendingCount, 15000);
    return () => clearInterval(interval);
  }, [fetchPendingCount]);

  const fetchTransactions = useCallback(async () => {
    try {
      const data = await apiFetchTransactions();
      setTransactions(data);
    } catch (error) {
      console.error("Error fetching transactions:", error);
    }
  }, []);

  useEffect(() => {
    fetchTransactions();
    const interval = setInterval(fetchTransactions, 5000);
    return () => clearInterval(interval);
  }, [fetchTransactions]);

  useEffect(() => {
    // Admins and Operators do not get the live vehicle entry popup
    if (userRole === "admin" || userRole === "operator" || !isHardwareEnabled) return;

    const checkInitial = async () => {
      try {
        const res  = await fetch(`${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}/anpr/unregistered/latest`, { headers: { "ngrok-skip-browser-warning": "69420" } });
        const data = await res.json();
        if (data.status === "UNREGISTERED" && data.plate_number) {
          setUnregPopup({ plate: data.plate_number });
        }
      } catch {}
    };
    checkInitial();

    const subscription = supabase
      .channel('vehicle_entries_changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'vehicle_entries' },
        (payload: any) => {
          console.log("Supabase Realtime Payload: ", payload);
          if (payload.new.status === 'UNREGISTERED' && payload.new.plate_number) {
            setUnregPopup({ plate: payload.new.plate_number });
          }
        }
      )
      .subscribe((status) => {
        console.log("Supabase Realtime Status:", status);
      });

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [userRole, isHardwareEnabled]);

  const handleSkip = async (plate: string) => {
    if (!isHardwareEnabled) return;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}/anpr/entry-skip`, {
        method:  "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "69420" },
        body:    JSON.stringify({ plate_number: plate }),
      });
      if (res.ok) {
        const data = await res.json();
      }
      fetchTransactions();
    } catch (e) {
      console.error("Skip error:", e);
    }
    setUnregPopup(null);
  };

  return (
    <div className="space-y-12 animate-in fade-in duration-700">

      {/* ── NEW VEHICLE POPUP ── */}
      {unregPopup && (
        <div className="p-4" style={{position:"fixed",inset:0,zIndex:9999,background:"rgba(0,0,0,0.82)",display:"flex",alignItems:"center",justifyContent:"center"}}>
          <div className="w-full sm:w-[90%] max-w-[420px]" style={{background:"#ffffff",border:"1px solid #e9ecef",borderRadius:20,padding:30,boxShadow:"0 15px 35px rgba(50,50,93,.1),0 5px 15px rgba(0,0,0,.07)",textAlign:"center"}}>
            <div style={{fontSize:52,marginBottom:12}}>🚨</div>
            <div style={{color:"#af2830",fontSize:20,fontWeight:900,textTransform:"uppercase",letterSpacing:2,marginBottom:8}}>New Vehicle Arrived</div>
            <div style={{color:"#32325d",fontSize:28,fontWeight:900,fontFamily:"monospace",letterSpacing:4,marginBottom:10}}>{unregPopup.plate}</div>
            <div style={{color:"#8898aa",fontSize:15,fontWeight:600,marginBottom:28}}>This vehicle is not registered in the fleet.<br/>Do you want to register it or allow entry?</div>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={() => { onRegisterPlate?.(unregPopup.plate); setUnregPopup(null); }}
                className="w-full sm:w-auto"
                style={{padding:"14px 28px",borderRadius:12,background:"#af2830",border:"none",color:"#ffffff",fontSize:16,fontWeight:900,cursor:"pointer",textTransform:"uppercase"}}>
                ✅ Register
              </button>
              <button
                onClick={() => handleSkip(unregPopup.plate)}
                className="w-full sm:w-auto"
                style={{padding:"14px 28px",borderRadius:12,background:"transparent",border:"1px solid #dee2e6",color:"#8898aa",fontSize:16,fontWeight:900,cursor:"pointer",textTransform:"uppercase"}}>
                ❌ Weight Only
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* --- KPI SECTION: Jumbo Numbers --- */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-white border-0 p-6 sm:p-10 rounded-2xl border border-gray-100" style={{boxShadow:"0 15px 35px rgba(50,50,93,.1),0 5px 15px rgba(0,0,0,.07)"}}>
          <h4 className="text-gray-400 text-xs font-bold uppercase tracking-widest mb-4">Live Yard Count</h4>
          <p className="text-5xl sm:text-7xl font-mono font-black text-gray-800 leading-none">
             {transactions.filter(t => t.status !== "COMPLETED").length.toString().padStart(2, '0')}
          </p>
        </div>
        
        <div className="bg-white border-0 p-6 sm:p-10 rounded-2xl border border-gray-100" style={{boxShadow:"0 15px 35px rgba(50,50,93,.1),0 5px 15px rgba(0,0,0,.07)"}}>
          <h4 className="text-gray-400 text-xs font-bold uppercase tracking-widest mb-4">Total Tonnage</h4>
          <div className="flex items-baseline gap-4">
            <p className="text-5xl sm:text-7xl font-mono font-black text-gray-800 leading-none">
              {(transactions.reduce((acc, t) => acc + (t.net_weight || 0), 0)).toFixed(1)}
            </p>
            <span className="text-green-500 text-xl sm:text-3xl font-black uppercase">Tons</span>
          </div>
        </div>

        <div 
           className="bg-white border-t-8 border-red-500 p-6 sm:p-10 rounded-2xl shadow-md border border-gray-200 cursor-pointer hover:bg-red-50 transition-colors"
           onClick={() => onViewPending && onViewPending()}
        >
          <h4 className="text-gray-400 text-xs font-bold uppercase tracking-widest mb-4">Pending Payments</h4>
          <p className="text-5xl sm:text-7xl font-mono font-black text-red-500 leading-none">{pendingCount}</p>
        </div>
      </div>

      {/* --- LIVE MONITOR FULL WIDTH TABLE --- */}
      <div className="bg-white rounded-2xl overflow-hidden pb-20" style={{boxShadow:"0 15px 35px rgba(50,50,93,.1),0 5px 15px rgba(0,0,0,.07)"}}>
        <div className="bg-white p-6 sm:px-12 sm:py-6 border-b border-gray-100 flex flex-col sm:flex-row gap-4 sm:gap-0 justify-between sm:items-center">
          <span className="text-gray-700 font-bold text-lg sm:text-xl uppercase tracking-widest">Live Traffic Monitor</span>
          <div className="flex items-center gap-4 bg-red-50 px-6 py-3 rounded-full border border-red-100 w-fit">
            <span className="animate-pulse h-4 w-4 rounded-full bg-red-700"></span>
            <span className="text-red-700 font-mono text-sm sm:text-base uppercase font-bold tracking-[0.2em]">Vision_Active</span>
          </div>
        </div>

        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50 text-gray-400 text-xs font-bold uppercase tracking-widest">
                <th className="px-6 py-6">TXN ID</th>
                <th className="px-6 py-6">Vehicle / Transporter</th>
                <th className="px-6 py-6 text-center">Date / Time</th>
                <th className="px-6 py-6 text-center">In Wt / Out Wt</th>
                <th className="px-6 py-6 text-center">Material In / Out</th>
                <th className="px-6 py-6 text-center">Net Wt</th>
                <th className="px-6 py-6 text-center">Rate</th>
                <th className="px-6 py-6 text-center">Amount</th>
                <th className="px-6 py-6 text-center">Status</th>
                <th className="px-6 py-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {transactions.map((t) => (
                <tr key={t.transaction_id} className="hover:bg-red-50/30 transition-all">

                  {/* TXN ID */}
                  <td className="px-6 py-8 font-mono text-red-700 text-lg font-bold">
                    #{t.transaction_id.toString().padStart(3,'0')}
                  </td>

                  {/* VEHICLE / TRANSPORTER */}
                  <td className="px-6 py-8">
                    <div className="text-xl font-bold text-gray-700 uppercase">{t.plate_number || "—"}</div>
                    <div className="text-sm text-gray-400 font-bold uppercase mt-1">{t.transporter_name || "—"}</div>
                  </td>

                  {/* DATE / TIME */}
                  <td className="px-6 py-8 text-center">
                    <div className="text-sm font-bold text-gray-600 font-mono">
                      {t.entry_time ? new Date(t.entry_time).toLocaleDateString('en-IN') : "—"}
                    </div>
                    <div className="text-sm text-red-600 font-bold font-mono mt-1">
                      {t.entry_time ? new Date(t.entry_time).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}) : "—"}
                    </div>
                  </td>

                  {/* IN WT / OUT WT */}
                  <td className="px-6 py-8 text-center font-mono font-black">
                    <div className="text-red-600 text-lg">{t.entry_weight ?? "—"}</div>
                    <div className="text-purple-400 text-lg mt-1">{t.exit_weight ?? "—"}</div>
                  </td>

                  {/* MATERIAL IN / OUT */}
                  <td className="px-6 py-8 text-center">
                    <div className="text-base font-black text-gray-700 uppercase">{t.entry_material_type || t.material_type || "—"}</div>
                    <div className="text-base font-black text-gray-400 uppercase mt-1">{t.exit_material_type || "—"}</div>
                  </td>

                  {/* NET WEIGHT */}
                  <td className="px-6 py-8 text-center">
                    <span className="bg-green-50 px-4 py-2 rounded-xl text-green-600 border border-green-100 font-mono font-bold text-base">
                      {t.net_weight ?? "—"}
                    </span>
                  </td>

                  {/* RATE */}
                  <td className="px-6 py-8 text-center font-mono font-bold text-gray-600 text-base">
                    {t.rate_per_kg ? `₹${t.rate_per_kg}` : "—"}
                  </td>

                  {/* AMOUNT */}
                  <td className="px-6 py-8 text-center">
                    <div className="text-green-600 font-black font-mono text-lg">
                      {t.total_amount_final ? `₹${Number(t.total_amount_final).toLocaleString('en-IN')}` : t.total_amount ? `₹${Number(t.total_amount).toLocaleString('en-IN')}` : "—"}
                    </div>
                    <div className="text-xs text-gray-400 font-black uppercase mt-1">{t.payment_status || ""}</div>
                  </td>

                  {/* STATUS */}
                  <td className="px-6 py-8 text-center">
                    <span className={`px-5 py-2 rounded-full text-sm font-black uppercase border-2 inline-block ${
                      t.status === 'COMPLETED'
                      ? 'bg-green-500/10 text-green-500 border-green-500/30'
                      : 'bg-red-700/10 text-red-600 border-red-700/30'
                    }`}>
                      {t.status}
                    </span>
                  </td>

                  {/* ACTIONS */}
                  <td className="px-6 py-8 text-right">
                    {t.status === 'COMPLETED' && (
                      <button
                        onClick={() => setSlipData(t)}
                        className="bg-yellow-500 hover:bg-yellow-400 text-slate-950 text-base font-black py-4 px-8 rounded-2xl uppercase transition-all shadow-xl active:scale-95 border-b-4 border-yellow-700 whitespace-nowrap"
                      >
                        🔁 Print
                      </button>
                    )}
                  </td>

                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* --- MOBILE CARDS VIEW --- */}
        <div className="lg:hidden flex flex-col divide-y divide-gray-100">
          {transactions.map((t) => (
            <div key={t.transaction_id} className="p-6 flex flex-col gap-4">
              <div className="flex justify-between items-start">
                <div>
                  <div className="text-lg font-bold text-gray-700 uppercase">{t.plate_number || "—"}</div>
                  <div className="text-sm text-gray-400 font-bold uppercase mt-1">{t.transporter_name || "—"}</div>
                </div>
                <div className="text-right">
                  <span className={`px-3 py-1 rounded-full text-xs font-black uppercase border-2 inline-block ${
                    t.status === 'COMPLETED' ? 'bg-green-500/10 text-green-500 border-green-500/30' : 'bg-red-700/10 text-red-600 border-red-700/30'
                  }`}>
                    {t.status}
                  </span>
                  <div className="font-mono text-red-700 text-sm font-bold mt-2">#{t.transaction_id.toString().padStart(3,'0')}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-xl">
                <div>
                  <div className="text-xs text-gray-400 font-bold uppercase mb-1">Time</div>
                  <div className="text-sm font-bold text-gray-600 font-mono">{t.entry_time ? new Date(t.entry_time).toLocaleDateString('en-IN') : "—"}</div>
                  <div className="text-sm text-red-600 font-bold font-mono">{t.entry_time ? new Date(t.entry_time).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}) : "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-400 font-bold uppercase mb-1">Net Wt</div>
                  <span className="bg-green-50 px-3 py-1 rounded-lg text-green-600 border border-green-100 font-mono font-bold text-sm">
                    {t.net_weight ?? "—"}
                  </span>
                </div>
              </div>

              {t.status === 'COMPLETED' && (
                <button
                  onClick={() => setSlipData(t)}
                  className="w-full bg-yellow-500 hover:bg-yellow-400 text-slate-950 text-sm font-black py-3 px-6 rounded-xl uppercase shadow-md border-b-4 border-yellow-700 mt-2"
                >
                  🔁 Print Receipt
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}