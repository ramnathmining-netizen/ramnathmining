import { useState } from "react";

interface WeightReceiptProps {
  slipData: any;
  onClose: () => void;
}

export default function WeightReceipt({ slipData, onClose }: WeightReceiptProps) {
  if (!slipData) return null;

  const isAlreadySaved = Boolean(slipData.payment_status);
  const [step,          setStep]          = useState<"form" | "receipt">(isAlreadySaved ? "receipt" : "form");
  const [weighingCharge,setWeighingCharge]= useState(slipData.weighing_charge ? String(slipData.weighing_charge) : "");
  const [paymentMode,   setPaymentMode]   = useState(slipData.payment_mode || "CASH");
  const [saving,        setSaving]        = useState(false);
  const [printed,       setPrinted]       = useState(false);
  const [error,         setError]         = useState("");

  const plate = slipData.plate_number ?? slipData.vehicle_number ?? "—";
  const material = slipData.exit_material_type || slipData.material_type || slipData.entry_material_type || "—";

  const grossWt = Number(slipData.exit_weight)  || 0;
  const tareWt  = Number(slipData.entry_weight) || 0;
  const netWt   = Number(slipData.net_weight)   || Math.abs(grossWt - tareWt) || 0;
  
  const finalCharge = parseFloat(weighingCharge) || 0;

  const slipDate = slipData.exit_time || slipData.entry_time;
  const dateStr = slipDate ? new Date(slipDate).toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—";
  const timeStr = slipDate ? new Date(slipDate).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }) : "—";

  const handleSave = async () => {
    if (!weighingCharge.trim()) { setError("Weighing Charge is required."); return; }

    setSaving(true);
    setError("");

    try {
      await fetch(`${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}/transactions/${slipData.transaction_id}/slip-details`, {
        method: "PATCH",
        headers: { "ngrok-skip-browser-warning": "69420", "Content-Type": "application/json" },
        body: JSON.stringify({
          weighing_charge:   finalCharge,
          payment_mode:      paymentMode,
          payment_status:    paymentMode === "CASH" ? "PAID" : "PENDING",
          // The total final amount can just be the weighing charge for unregistered vehicles
          total_amount_final: finalCharge,
          total_amount:      finalCharge,
        }),
      });

      setStep("receipt");
    } catch (err) {
      setError("Save failed. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (step === "form") return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
        <div
          className="bg-white text-gray-800 w-full max-w-xl rounded-3xl shadow-2xl p-8 border border-gray-200 overflow-y-auto"
          style={{ maxHeight: "90vh" }}
          onClick={e => e.stopPropagation()}
        >
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-2xl font-black uppercase tracking-widest text-gray-800 mb-1">Weight Only Details</h2>
              <p className="text-gray-400 text-sm font-bold uppercase tracking-widest">
                #{String(slipData.transaction_id).padStart(4, "0")} · {plate}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            
            <div>
              <label className="block text-gray-400 text-sm font-black uppercase tracking-widest mb-2">Weighing Charge (₹) *</label>
              <input value={weighingCharge} onChange={e => setWeighingCharge(e.target.value)} type="number" placeholder="e.g. 200" className="w-full bg-gray-50 border-2 border-gray-300 rounded-xl px-5 py-4 text-gray-800 text-lg font-mono focus:outline-none focus:border-orange-500" />
            </div>

            <div>
              <label className="block text-gray-400 text-sm font-black uppercase tracking-widest mb-2">Payment Mode</label>
              <div className="flex gap-4">
                {["CASH", "CREDIT"].map(m => (
                  <button key={m} onClick={() => setPaymentMode(m)} className={`flex-1 py-4 rounded-xl font-black uppercase text-lg border-2 transition-all ${paymentMode === m ? (m === "CASH" ? "bg-green-500/20 border-green-500 text-green-400" : "bg-orange-500/20 border-orange-500 text-orange-400") : "bg-gray-50 border-gray-300 text-gray-400"}`}>{m}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 bg-gray-50/60 rounded-2xl p-5 border border-gray-200 space-y-2 text-base font-mono">
            <div className="flex justify-between text-gray-400"><span>Entry Weight</span><span className="text-gray-800 font-black">{tareWt.toLocaleString()} tonne</span></div>
            <div className="flex justify-between text-gray-400"><span>Exit Weight</span><span className="text-gray-800 font-black">{grossWt.toLocaleString()} tonne</span></div>
            <div className="flex justify-between text-gray-400"><span>Net Weight</span><span className="text-green-600 font-black">{netWt.toLocaleString()} tonne</span></div>
            <div className="flex justify-between text-red-600 font-black text-lg border-t border-gray-200 pt-2"><span>Total Pay</span><span>₹{finalCharge > 0 ? finalCharge.toLocaleString("en-IN") : "—"}</span></div>
          </div>

          {error && <p className="text-red-400 font-bold mt-4">{error}</p>}

          <div className="flex gap-4 mt-8">
            <button onClick={onClose} className="flex-1 bg-gray-100 hover:bg-gray-100 text-gray-800 font-black py-4 rounded-2xl uppercase">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="flex-1 bg-red-700 hover:bg-red-600 text-white font-black py-4 rounded-2xl uppercase disabled:opacity-60">{saving ? "Saving…" : "Save & Print →"}</button>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-6 pointer-events-none">
        <div id="receipt-print-area" className="bg-white text-black w-full pointer-events-auto overflow-hidden" style={{ maxWidth: 360, fontFamily: "'Courier New', Courier, monospace" }}>
          <div style={{ textAlign: "center", padding: "14px 12px 8px", borderBottom: "2px dashed #000" }}>
            <div style={{ fontWeight: 900, fontSize: 16, letterSpacing: 2, textTransform: "uppercase" }}>RAMNATH ENTERPRISE</div>
            <div style={{ fontSize: 12, marginTop: 3 }}>SURVEY NO 67 AND 68 VILLAGE RASUPURA</div>
            <div style={{ fontSize: 12 }}>TA. VADODARA DI. VADODARA</div>
          </div>
          <div style={{ padding: "8px 12px", borderBottom: "1px dashed #000" }}>
            <Row label="SLIP NO" value={String(slipData.transaction_id).padStart(4, "0")} bold />
            <Row label="Date" value={`${dateStr}  Time: ${timeStr}`} />
          </div>
          <div style={{ padding: "8px 12px", borderBottom: "1px dashed #000" }}>
            <Row label="VEHICLE NO"  value={plate} bold />
            <Row label="COMMODITY"   value={material} />
            <Row label="TYPE"        value={"WEIGHT ONLY"} bold />
          </div>
          <div style={{ padding: "8px 12px", borderBottom: "1px dashed #000" }}>
            <Row label="GROSS WT" value={`${grossWt.toLocaleString()} tonne`} bold />
            <Row label="TARE  WT" value={`${tareWt.toLocaleString()} tonne`} bold />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, marginTop: 5 }}><strong>NET   WT</strong><strong>{netWt.toLocaleString()} tonne</strong></div>
          </div>
          <div style={{ padding: "8px 12px", borderBottom: "1px dashed #000" }}>
            <Row label="WEIGHING CHG" value={`Rs.${finalCharge.toLocaleString("en-IN")}`} />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, marginTop: 5 }}><strong>NET PAYABLE</strong><strong>Rs.{finalCharge > 0 ? finalCharge.toLocaleString("en-IN") : "—"}</strong></div>
            <Row label="PAYMENT" value={paymentMode || slipData.payment_mode || "CASH"} />
          </div>

          <div style={{ padding: "10px 12px 16px", textAlign: "center", fontSize: 14 }}>
            <div style={{ borderTop: "1px solid #000", marginBottom: 8, paddingTop: 8 }}>
              OPERATOR'S SIGNATURE:
            </div>
            <div style={{ marginTop: 24 }}>THANK YOU &nbsp;&nbsp; WELCOME</div>
          </div>

          <div className="flex gap-3 px-4 pb-6 print:hidden">
            <button
              onClick={() => { window.print(); setPrinted(true); }}
              className="flex-1 bg-gray-50 hover:bg-white text-gray-800 text-base font-black py-4 rounded-2xl uppercase shadow-lg"
            >
              {printed ? "🔁 Print" : "🖨️ Print"}
            </button>
            <button
              onClick={onClose}
              className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-800 text-base font-black py-4 rounded-2xl uppercase"
            >
              Close
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          body * { visibility: hidden; }
          #receipt-print-area, #receipt-print-area * { visibility: visible; }
          #receipt-print-area {
            position: fixed; top: 0; left: 0;
            width: 80mm;
            font-family: 'Courier New', Courier, monospace;
          }
          .print\\:hidden { display: none !important; }
        }
      `}</style>
    </>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 2 }}>
      <span>{label}</span>
      <span>{bold ? <strong>: {value}</strong> : <>: {value}</>}</span>
    </div>
  );
}
