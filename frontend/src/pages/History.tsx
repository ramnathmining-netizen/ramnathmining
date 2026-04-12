/**
 * History.tsx — Vehicle Trip History
 * 
 * Look up any registered vehicle's full transaction history by plate number.
 * Uses: GET /vehicles/lookup/{plate} + GET /transactions (filtered client-side)
 * 
 * Dual Mode:
 * - Localhost/127.0.0.1 → Backend API
 * - Different Network → Supabase Direct
 */

import { useState, useCallback } from "react";
import { getVehicleByPlate, getTransactionsByPlate, getTransactionsByVehicleId } from "../api/supabaseQueries";

const API = import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`;

export default function History() {
  const [searchPlate, setSearchPlate]     = useState("");
  const [vehicleInfo, setVehicleInfo]     = useState<any | null>(null);
  const [trips, setTrips]                 = useState<any[]>([]);
  const [isLoading, setIsLoading]         = useState(false);
  const [error, setError]                 = useState<string | null>(null);

  // Check if running on local hardware (backend) or web (Supabase)
  const isHardwareEnabled = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  const handleSearch = useCallback(async () => {
    const plate = searchPlate.trim().toUpperCase().replace(/\s|-/g, "");
    if (!plate) return;

    setIsLoading(true);
    setError(null);
    setVehicleInfo(null);
    setTrips([]);

    try {
      if (!isHardwareEnabled) {
        // ── SUPABASE MODE (Web UI on different network) ──
        const vehicle = await getVehicleByPlate(plate);
        if (!vehicle) throw new Error(`Plate "${plate}" not registered in fleet`);
        setVehicleInfo(vehicle);

        // Get transactions by vehicle_id for most accurate results
        const vehicleTxns = await getTransactionsByVehicleId(vehicle.vehicle_id, 500);
        setTrips(vehicleTxns);
      } else {
        // ── BACKEND API MODE (Local hardware) ──
        // 1. Look up vehicle info
        const vehicleRes = await fetch(`${API}/vehicles/lookup/${plate}`);
        if (!vehicleRes.ok) {
          if (vehicleRes.status === 404) throw new Error(`Plate "${plate}" not registered in fleet`);
          throw new Error("Vehicle lookup failed");
        }
        const vehicle = await vehicleRes.json();
        setVehicleInfo(vehicle);

        // 2. Get all transactions and filter by vehicle_id client-side
        const txnRes = await fetch(`${API}/transactions?limit=500`);
        if (!txnRes.ok) throw new Error("Failed to fetch transactions");
        const allTxns = await txnRes.json();

        const vehicleTxns = allTxns.filter(
          (t: any) =>
            (t.plate_number && t.plate_number.replace(/\s|-/g,"").toUpperCase() === plate) ||
            (t.vehicle_id   && t.vehicle_id === vehicle.vehicle_id)
        );
        setTrips(vehicleTxns);
      }

    } catch (e: any) {
      setError(e.message || "Search failed");
    } finally {
      setIsLoading(false);
    }
  }, [searchPlate, isHardwareEnabled]);

  // Summary stats
  const completedTrips  = trips.filter((t) => t.status === "COMPLETED");
  const totalNetWeight  = completedTrips.reduce((a, t) => a + (t.net_weight ?? 0), 0);
  const totalRevenue    = completedTrips.reduce((a, t) => a + (t.total_amount ?? 0), 0);
  const pendingAmount   = completedTrips
    .filter((t) => t.payment_status !== "PAID")
    .reduce((a, t) => a + (t.total_amount ?? 0), 0);

  return (
    <div className="space-y-6 sm:space-y-10 animate-in fade-in duration-500 pb-20">

      {/* ── Search Box ── */}
      <div className="bg-white p-6 sm:p-10 rounded-3xl sm:rounded-[40px] border-4 border-gray-200 shadow-2xl">
        <h1 className="text-3xl sm:text-5xl font-black text-gray-800 uppercase tracking-tighter mb-2">Vehicle History</h1>
        <p className="text-red-700 font-black uppercase tracking-[0.2em] sm:tracking-[0.3em] text-sm sm:text-lg mb-6 sm:mb-10">
          Full Trip Log by Plate Number
        </p>

        <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
          <input
            type="text"
            value={searchPlate}
            onChange={(e) => setSearchPlate(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="GJ16XX0000"
            className="w-full sm:flex-1 bg-gray-100 border-4 border-gray-200 rounded-2xl sm:rounded-3xl px-6 sm:px-8 py-4 sm:py-6 text-2xl sm:text-4xl font-black text-gray-800 outline-none focus:border-red-600 transition-all uppercase tracking-widest font-mono"
          />
          <button
            onClick={handleSearch}
            disabled={isLoading || !searchPlate.trim()}
            className="w-full sm:w-auto bg-red-700 hover:bg-red-600 disabled:opacity-40 text-white text-xl sm:text-2xl font-black px-8 sm:px-12 py-4 sm:py-6 rounded-2xl sm:rounded-3xl uppercase shadow-2xl transition-all active:scale-95 border-b-8 border-red-800"
          >
            {isLoading ? "Searching..." : "Search"}
          </button>
        </div>
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="bg-red-500/10 border-2 border-red-500/30 rounded-2xl p-6 sm:p-8 text-center">
          <p className="text-red-400 font-black uppercase text-lg sm:text-xl">❌ {error}</p>
        </div>
      )}

      {/* ── Vehicle Info Card ── */}
      {vehicleInfo && (
        <div className="bg-white p-6 sm:p-10 rounded-3xl border-4 border-red-600/30 shadow-2xl">
          <div className="flex flex-col md:flex-row md:items-center gap-6 sm:gap-8">
            {/* Plate */}
            <div className="bg-white text-slate-900 px-6 sm:px-10 py-4 sm:py-6 rounded-2xl shadow-xl border-4 border-slate-900 text-center w-full md:w-auto md:min-w-[220px]">
              <p className="text-xs font-black uppercase tracking-widest text-gray-400 mb-1">IND</p>
              <p className="text-3xl sm:text-4xl font-black font-mono tracking-widest">{vehicleInfo.plate_number}</p>
            </div>

            {/* Details */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 flex-1 w-full">
              <div>
                <p className="text-[10px] sm:text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Owner</p>
                <p className="text-lg sm:text-xl font-black text-gray-800 uppercase break-all">{vehicleInfo.owner_name || "—"}</p>
              </div>
              <div>
                <p className="text-[10px] sm:text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Transporter</p>
                <p className="text-lg sm:text-xl font-black text-red-700 uppercase break-all">{vehicleInfo.transporter_name || "—"}</p>
              </div>
              <div>
                <p className="text-[10px] sm:text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Mobile</p>
                <p className="text-lg sm:text-xl font-black text-gray-800 font-mono">{vehicleInfo.owner_mobile || "—"}</p>
              </div>
              <div>
                <p className="text-[10px] sm:text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Tyres</p>
                <p className="text-lg sm:text-xl font-black text-red-600">{vehicleInfo.number_of_tyres ?? "—"}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Stats ── */}
      {trips.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="bg-white border-t-8 border-red-700 p-6 sm:p-8 rounded-2xl shadow-xl border border-gray-200">
            <p className="text-gray-400 text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] sm:tracking-[0.4em] mb-2">Total Trips</p>
            <p className="text-4xl sm:text-6xl font-mono font-black text-gray-800">{trips.length.toString().padStart(2, "0")}</p>
          </div>
          <div className="bg-white border-t-8 border-green-500 p-6 sm:p-8 rounded-2xl shadow-xl border border-gray-200">
            <p className="text-gray-400 text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] sm:tracking-[0.4em] mb-2">Total Tonnage</p>
            <div className="flex items-baseline gap-2">
              <p className="text-4xl sm:text-6xl font-mono font-black text-gray-800">{(totalNetWeight).toFixed(1)}</p>
              <span className="text-green-500 font-black text-lg sm:text-xl uppercase">T</span>
            </div>
          </div>
          <div className="bg-white border-t-8 border-orange-500 p-6 sm:p-8 rounded-2xl shadow-xl border border-gray-200">
            <p className="text-gray-400 text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] sm:tracking-[0.4em] mb-2">Total Revenue</p>
            <p className="text-2xl sm:text-4xl font-mono font-black text-orange-400">
              ₹{totalRevenue.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="bg-white border-t-8 border-red-500 p-6 sm:p-8 rounded-2xl shadow-xl border border-gray-200">
            <p className="text-gray-400 text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] sm:tracking-[0.4em] mb-2">Pending Balance</p>
            <p className="text-2xl sm:text-4xl font-mono font-black text-red-400">
              ₹{pendingAmount.toLocaleString("en-IN")}
            </p>
          </div>
        </div>
      )}

      {/* ── Trip Table ── */}
      {vehicleInfo && (
        <div className="bg-white rounded-3xl border-2 border-gray-200 shadow-2xl overflow-hidden">
          <div className="bg-gray-50 px-6 sm:px-10 py-6 border-b-2 border-gray-200 flex justify-between items-center break-all">
            <span className="text-gray-700 font-black text-lg sm:text-xl uppercase tracking-widest">
              Trip History
            </span>
            <span className="bg-white px-4 py-2 rounded-full text-red-700 text-xs sm:text-sm font-mono font-black border border-gray-200 shrink-0">
              {trips.length} trips
            </span>
          </div>

          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-50/50 text-gray-400 text-sm font-black uppercase tracking-widest">
                <tr>
                  <th className="px-8 py-6">Txn ID</th>
                  <th className="px-8 py-6">Entry Time</th>
                  <th className="px-8 py-6">Exit Time</th>
                  <th className="px-8 py-6">Material</th>
                  <th className="px-8 py-6 text-right">Net Wt (T)</th>
                  <th className="px-8 py-6 text-right">Amount</th>
                  <th className="px-8 py-6 text-center">Payment</th>
                  <th className="px-8 py-6 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {trips.length === 0 ? (
                  <tr><td colSpan={8} className="px-8 py-16 text-center text-gray-300 font-black uppercase text-xl tracking-widest">
                    No trips found for this vehicle
                  </td></tr>
                ) : (
                  trips.map((t) => (
                    <tr key={t.transaction_id} className="hover:bg-red-50/40 transition-all">
                      <td className="px-8 py-6 font-mono font-black text-red-700 text-lg">
                        #{t.transaction_id?.toString().padStart(3, "0")}
                      </td>
                      <td className="px-8 py-6 font-mono text-gray-400 text-sm">
                        {t.entry_time ? new Date(t.entry_time).toLocaleString() : "—"}
                      </td>
                      <td className="px-8 py-6 font-mono text-gray-400 text-sm">
                        {t.exit_time ? new Date(t.exit_time).toLocaleString() : <span className="text-red-600 font-black">In Yard</span>}
                      </td>
                      <td className="px-8 py-6 text-red-700 font-bold uppercase">
                        {t.material_type ?? t.material_name ?? "—"}
                      </td>
                      <td className="px-8 py-6 text-right font-mono text-green-400 font-black text-lg">
                        {t.net_weight ? (t.net_weight).toFixed(3) : "—"}
                      </td>
                      <td className="px-8 py-6 text-right font-mono text-orange-400 font-black text-lg">
                        {t.total_amount ? `₹${t.total_amount.toLocaleString("en-IN")}` : "—"}
                      </td>
                      <td className="px-8 py-6 text-center">
                        {t.payment_status ? (
                          <span className={`px-4 py-1 rounded-lg text-sm font-black uppercase ${t.payment_status === "PAID" ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"}`}>
                            {t.payment_status}
                          </span>
                        ) : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-8 py-6 text-center">
                        <span className={`px-4 py-2 rounded-xl text-sm font-black uppercase border ${t.status === "COMPLETED" ? "bg-green-500/10 text-green-500 border-green-500/20" : "bg-red-700/10 text-red-600 border-red-700/20"}`}>
                          {t.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* MOBILE CARDS VIEW */}
          <div className="lg:hidden flex flex-col divide-y divide-gray-100">
            {trips.length === 0 ? (
              <div className="p-10 text-center text-gray-400 font-black uppercase text-base">
                No trips found
              </div>
            ) : (
              trips.map(t => (
                <div key={t.transaction_id} className="p-5 flex flex-col gap-3">
                  <div className="flex justify-between items-start">
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-red-700 font-black text-lg">#{t.transaction_id.toString().padStart(3, '0')}</span>
                      <span className="text-xs text-gray-400 font-bold">{t.entry_time ? new Date(t.entry_time).toLocaleDateString() : "—"}</span>
                    </div>
                    <div className="text-right flex flex-col items-end gap-1">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase border ${t.status === "COMPLETED" ? "bg-green-500/10 text-green-500 border-green-500/20" : "bg-red-700/10 text-red-600 border-red-700/20"}`}>
                        {t.status}
                      </span>
                      {t.payment_status && (
                        <span className={`text-[10px] font-black uppercase ${t.payment_status === "PAID" ? "text-green-500" : "text-red-500"}`}>
                          {t.payment_status}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 bg-gray-50 p-3 rounded-xl border border-gray-100">
                     <div>
                       <span className="text-[10px] text-gray-400 font-bold uppercase block">Material</span>
                       <span className="text-sm font-black text-gray-700 uppercase">{t.material_type ?? t.material_name ?? "—"}</span>
                     </div>
                     <div className="text-right">
                       <span className="text-[10px] text-gray-400 font-bold uppercase block">Net Wt</span>
                       <span className="text-sm font-mono font-black text-green-600">{t.net_weight ? (t.net_weight).toFixed(3) : "—"}</span>
                     </div>
                     <div className="col-span-2 flex justify-between mt-1 items-end">
                       <span className="text-xs text-gray-400 font-bold">Amt:</span>
                       <span className="text-base font-mono font-black text-orange-500">{t.total_amount ? `₹${t.total_amount.toLocaleString("en-IN")}` : "—"}</span>
                     </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Empty state before search */}
      {!vehicleInfo && !error && !isLoading && (
        <div className="bg-white/50 rounded-3xl sm:rounded-[30px] border-4 border-dashed border-gray-200 p-10 sm:p-24 text-center">
          <p className="text-5xl sm:text-7xl mb-6">🔍</p>
          <p className="text-2xl sm:text-4xl font-black uppercase text-slate-700 mb-4">Vehicle Lookup</p>
          <p className="text-sm sm:text-xl font-bold uppercase tracking-widest text-gray-400">
            Enter a plate number to view history
          </p>
        </div>
      )}
    </div>
  );
}
