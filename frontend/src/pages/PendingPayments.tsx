import { useEffect, useState, useCallback } from "react";

export default function PendingPayments() {
  const [data, setData] = useState<{ summary: any, rows: any[] } | null>(null);
  const [loadingAction, setLoadingAction] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}/reports/pending`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (error) {
      console.error("Error fetching pending payments:", error);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleMarkPaid = async (transaction_id: number) => {
    try {
      setLoadingAction(transaction_id);
      const res = await fetch(`${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}/transactions/${transaction_id}/slip-details`, {
        method: "PATCH",
        headers: { "ngrok-skip-browser-warning": "69420", "Content-Type": "application/json" },
        body: JSON.stringify({ payment_status: "PAID" }),
      });
      if (res.ok) {
        // Refetch to reflect changes
        await fetchData();
      }
    } catch (error) {
      console.error("Error updating payment:", error);
    } finally {
      setLoadingAction(null);
    }
  };

  if (!data) return <div className="p-10 font-bold text-gray-400">Loading Defaulters...</div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {/* HEADER / SUMMARY */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white border border-gray-100 p-8 rounded-2xl shadow-sm">
          <h4 className="text-gray-400 text-xs font-bold uppercase tracking-widest mb-4">Total Pending Invoices</h4>
          <p className="text-6xl font-mono font-black text-red-500 leading-none">{data.summary.total_pending}</p>
        </div>
        <div className="bg-white border border-gray-100 p-8 rounded-2xl shadow-sm">
          <h4 className="text-gray-400 text-xs font-bold uppercase tracking-widest mb-4">Total Amount Due</h4>
          <p className="text-6xl font-mono font-black text-red-600 leading-none">₹{Number(data.summary.total_pending_amount).toLocaleString('en-IN')}</p>
        </div>
      </div>

      {/* LIST */}
      <div className="bg-white rounded-2xl overflow-hidden pb-10 shadow-sm border border-gray-100">
        <div className="bg-white px-8 py-6 border-b border-gray-100">
          <span className="text-gray-700 font-bold text-xl uppercase tracking-widest">Payment Defaulters List</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50 text-gray-400 text-xs font-bold uppercase tracking-widest">
                <th className="px-6 py-6">RST / Date</th>
                <th className="px-6 py-6">Vehicle</th>
                <th className="px-6 py-6">Transporter</th>
                <th className="px-6 py-6 text-center">Net Wt</th>
                <th className="px-6 py-6 text-center">Amount Due</th>
                <th className="px-6 py-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.rows.length === 0 ? (
                 <tr><td colSpan={6} className="text-center py-10 text-gray-400 font-bold font-mono text-xl">✅ No pending payments found.</td></tr>
              ) : data.rows.map((row) => (
                <tr key={row.transaction_id} className="hover:bg-red-50/20 transition-all">
                  <td className="px-6 py-6">
                    <div className="font-mono text-red-500 font-bold text-lg">#{row.transaction_id.toString().padStart(3,'0')}</div>
                    <div className="text-xs text-gray-400 font-bold mt-1">{row.date}</div>
                  </td>
                  <td className="px-6 py-6 font-bold text-gray-700 uppercase">{row.vehicle_number}</td>
                  <td className="px-6 py-6 text-gray-500 font-bold uppercase">{row.transporter}</td>
                  <td className="px-6 py-6 text-center font-mono font-bold text-gray-600">{row.net_weight_kg} tonne</td>
                  <td className="px-6 py-6 text-center text-red-500 font-black font-mono text-xl">₹{Number(row.total_amount).toLocaleString('en-IN')}</td>
                  <td className="px-6 py-6 text-right">
                    <button 
                      onClick={() => handleMarkPaid(row.transaction_id)}
                      disabled={loadingAction === row.transaction_id}
                      className="bg-green-500 hover:bg-green-400 text-white text-sm font-black py-3 px-6 rounded-xl uppercase transition-all shadow-md active:scale-95 border-b-4 border-green-700 disabled:opacity-50"
                    >
                      {loadingAction === row.transaction_id ? "Saving..." : "✅ Mark Paid"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
