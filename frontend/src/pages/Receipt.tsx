import { useState, useEffect } from "react";

interface ReceiptProps {
  slipData: any;
  onClose: () => void;
}

export default function Receipt({ slipData, onClose }: ReceiptProps) {
  if (!slipData) return null;

  const [step,          setStep]          = useState<"form" | "receipt">("form");
  const [royaltyNumber, setRoyaltyNumber] = useState(slipData.royalty_number || "");
  const [royaltyWeight, setRoyaltyWeight] = useState(slipData.royalty_weight ? String(slipData.royalty_weight) : "");
  const [site,          setSite]          = useState(slipData.destination_place || "");
  const [paymentMode,   setPaymentMode]   = useState(slipData.payment_mode || "CASH");
  const [saving,        setSaving]        = useState(false);
  const [printed,       setPrinted]       = useState(false);
  const [sendingMsg,    setSendingMsg]    = useState(false);
  const [msgSent,       setMsgSent]       = useState(false);
  const [error,         setError]         = useState("");
  const [rstNumber,     setRstNumber]     = useState(slipData.rst_number     || "");
  const [driverAmount,  setDriverAmount]  = useState(slipData.driver_amount  ? String(slipData.driver_amount)  : "");
  const [weighingCharge,setWeighingCharge]= useState(slipData.weighing_charge? String(slipData.weighing_charge): "");
  // Editable rate fields — pre-filled from slipData, overridden by DB fetch if still empty
  const [royaltyRateInput, setRoyaltyRateInput] = useState<string>(
    slipData.royalty_rate ? String(slipData.royalty_rate) : ""
  );
  const [ratePerKgInput, setRatePerKgInput] = useState<string>(
    slipData.rate_per_kg ? String(slipData.rate_per_kg) : ""
  );

  // Auto-fetch royalty rate from DB — pre-fills only if field is still empty
  useEffect(() => {
    const tyres = slipData.number_of_tyres;
    if (!tyres) return;
    fetch(`${import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`}/material/royalty-rates`)
      .then(r => r.json())
      .then((rates: any[]) => {
        const materialMatch = rates.find(r =>
          r.tyre_count === tyres &&
          (slipData.material_id ? r.material_id === slipData.material_id : true)
        );
        const match = materialMatch || rates.find(r => r.tyre_count === tyres);
        if (match) setRoyaltyRateInput(prev => prev || String(match.rate_per_kg));
      })
      .catch(() => {});
  }, []);

  // ─── derived values ───────────────────────────────────────────────────────
  const plate    = slipData.plate_number ?? slipData.vehicle_number ?? "—";
  const material = slipData.exit_material_type || slipData.material_type || slipData.entry_material_type || "—";

  // Tare = entry_weight (empty truck weight recorded at entry)
  // Gross = exit_weight (loaded truck weight recorded at exit)
  const grossWt = Number(slipData.exit_weight)  || 0;
  const tareWt  = Number(slipData.entry_weight) || 0;
  const netWt   = Number(slipData.net_weight)   || Math.abs(grossWt - tareWt) || 0;

  // Live-calculated from editable inputs
  const ratePerKg         = parseFloat(ratePerKgInput)    || 0;
  const royaltyRate       = parseFloat(royaltyRateInput)  || 0;
  const totalAmount       = ratePerKg > 0 ? Math.round(netWt * ratePerKg * 100) / 100
                            : Number(slipData.total_amount) || 0;
  const royaltyAmountCalc = royaltyRate > 0 && parseFloat(royaltyWeight) > 0
    ? Math.round(royaltyRate * parseFloat(royaltyWeight) * 100) / 100
    : 0;
  const finalTotal        = totalAmount + royaltyAmountCalc;
  const isRegistered  = slipData.is_registered !== false;
  const tyreCount     = slipData.number_of_tyres || null;

  const fmt = (t: string | null) =>
    t
      ? new Date(t).toLocaleString("en-IN", {
          day: "2-digit", month: "2-digit", year: "numeric",
          hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
        })
      : "—";

  const slipDate  = slipData.exit_time ?? slipData.entry_time;
  const dateStr   = slipDate ? new Date(slipDate).toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—";
  const timeStr   = slipDate ? new Date(slipDate).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }) : "—";

  // ─── Save handler ─────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!royaltyNumber.trim()) { setError("Royalty Number is required."); return; }
    if (!royaltyWeight.trim()) { setError("Royalty Weight is required.");  return; }
    if (!site.trim())          { setError("Site / Destination is required."); return; }

    setSaving(true); 
    setError("");
    
    try {
      // 1. Save slip details
      await fetch(`${import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`}/transactions/${slipData.transaction_id}/slip-details`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          royalty_number:    royaltyNumber.trim(),
          royalty_weight:    parseFloat(royaltyWeight) || 0,
          destination_place: site.trim(),
          payment_mode:      paymentMode,
          payment_status:    paymentMode === "CASH" ? "PAID" : "PENDING",
          rst_number:        rstNumber.trim() || null,
          driver_amount:     isRegistered  ? (parseFloat(driverAmount)   || null) : null,
          weighing_charge:   !isRegistered ? (parseFloat(weighingCharge) || null) : null,
          royalty_rate:      royaltyRate   || null,
          royalty_amount:    royaltyAmountCalc || null,
          rate_per_kg:       ratePerKg     || null,
          total_amount:      finalTotal    || null,
        }),
      });

      setStep("receipt");
    } catch (err) {
      setError("Save failed. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // ─── STEP 1: Form ─────────────────────────────────────────────────────────
  if (step === "form") return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
        <div
          className="bg-white text-gray-800 w-full max-w-2xl rounded-3xl shadow-2xl p-8 border border-gray-200 overflow-y-auto"
          style={{ maxHeight: "90vh" }}
          onClick={e => e.stopPropagation()}
        >
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-2xl font-black uppercase tracking-widest text-gray-800 mb-1">Slip Details</h2>
              <p className="text-gray-400 text-sm font-bold uppercase tracking-widest">
                #{String(slipData.transaction_id).padStart(4, "0")} · {plate}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">

            {/* RST Number */}
            <div>
              <label className="block text-gray-400 text-sm font-black uppercase tracking-widest mb-2">
                RST Number
              </label>
              <input
                value={rstNumber}
                onChange={e => setRstNumber(e.target.value)}
                placeholder="e.g. RST/2026/00123"
                className="w-full bg-gray-50 border-2 border-gray-300 rounded-xl px-5 py-4 text-gray-800 text-lg font-mono focus:outline-none focus:border-blue-400"
              />
            </div>

            {/* Royalty Number */}
            <div>
              <label className="block text-gray-400 text-sm font-black uppercase tracking-widest mb-2">
                Royalty Number *
              </label>
              <input
                value={royaltyNumber}
                onChange={e => setRoyaltyNumber(e.target.value)}
                placeholder="e.g. RY/2026/00123"
                className="w-full bg-gray-50 border-2 border-gray-300 rounded-xl px-5 py-4 text-gray-800 text-lg font-mono focus:outline-none focus:border-blue-400"
              />
            </div>

            {/* Royalty Weight */}
            <div>
              <label className="block text-gray-400 text-sm font-black uppercase tracking-widest mb-2">
                Royalty Weight (kg) *
              </label>
              <input
                value={royaltyWeight}
                onChange={e => setRoyaltyWeight(e.target.value)}
                type="number"
                placeholder="e.g. 24500"
                className="w-full bg-gray-50 border-2 border-gray-300 rounded-xl px-5 py-4 text-gray-800 text-lg font-mono focus:outline-none focus:border-blue-400"
              />
            </div>

            {/* Material Rate — editable */}
            <div>
              <label className="block text-gray-400 text-sm font-black uppercase tracking-widest mb-2">
                Material Rate (₹ / kg)
              </label>
              <input
                value={ratePerKgInput}
                onChange={e => setRatePerKgInput(e.target.value)}
                type="number"
                placeholder="e.g. 12.50"
                className="w-full bg-gray-50 border-2 border-gray-300 rounded-xl px-5 py-4 text-gray-800 text-lg font-mono focus:outline-none focus:border-blue-400"
              />
            </div>

            {/* Royalty Rate — pre-filled from DB, editable */}
            <div>
              <label className="block text-gray-400 text-sm font-black uppercase tracking-widest mb-2">
                Royalty Rate (₹ / kg)
              </label>
              <input
                value={royaltyRateInput}
                onChange={e => setRoyaltyRateInput(e.target.value)}
                type="number"
                placeholder="auto-filled from rate manager"
                className="w-full bg-gray-50 border-2 border-gray-300 rounded-xl px-5 py-4 text-gray-800 text-lg font-mono focus:outline-none focus:border-blue-400"
              />
            </div>

            {/* Live Royalty Amount preview — spans both columns */}
            {royaltyRate > 0 && parseFloat(royaltyWeight) > 0 && (
              <div className="col-span-2 bg-blue-50 border-2 border-blue-100 rounded-2xl px-5 py-3 flex justify-between items-center">
                <span className="text-blue-400 text-sm font-black uppercase tracking-widest">Royalty Amount</span>
                <span className="text-blue-600 font-black text-lg">₹ {royaltyAmountCalc.toLocaleString("en-IN")}</span>
              </div>
            )}

            {/* Destination */}
            <div>
              <label className="block text-gray-400 text-sm font-black uppercase tracking-widest mb-2">
                Delivery Site / Destination *
              </label>
              <input
                value={site}
                onChange={e => setSite(e.target.value)}
                placeholder="e.g. Vadodara"
                className="w-full bg-gray-50 border-2 border-gray-300 rounded-xl px-5 py-4 text-gray-800 text-lg font-mono focus:outline-none focus:border-blue-400"
              />
            </div>

          </div>{/* end 2-col grid */}

          {/* Payment Mode — full width */}
          <div className="mt-4">
            <label className="block text-gray-400 text-sm font-black uppercase tracking-widest mb-2">
              Payment Mode
            </label>
            <div className="flex gap-4">
              {["CASH", "ONLINE"].map(m => (
                <button
                  key={m}
                  onClick={() => setPaymentMode(m)}
                  className={`flex-1 py-4 rounded-xl font-black uppercase text-lg border-2 transition-all ${
                    paymentMode === m
                      ? m === "CASH"
                        ? "bg-green-500/20 border-green-500 text-green-400"
                        : "bg-orange-500/20 border-orange-500 text-orange-400"
                      : "bg-gray-50 border-gray-300 text-gray-400"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

            {/* Driver Amount or Weighing Charge */}
            {isRegistered ? (
              <div>
                <label className="block text-gray-400 text-sm font-black uppercase tracking-widest mb-2">
                  Driver Amount (₹) — paid to driver
                </label>
                <input
                  value={driverAmount}
                  onChange={e => setDriverAmount(e.target.value)}
                  type="number"
                  placeholder="e.g. 400"
                  className="w-full bg-gray-50 border-2 border-gray-300 rounded-xl px-5 py-4 text-gray-800 text-lg font-mono focus:outline-none focus:border-green-500"
                />
              </div>
            ) : (
              <div>
                <label className="block text-gray-400 text-sm font-black uppercase tracking-widest mb-2">
                  Weighing Charge (₹) — collected from driver
                </label>
                <input
                  value={weighingCharge}
                  onChange={e => setWeighingCharge(e.target.value)}
                  type="number"
                  placeholder="e.g. 200"
                  className="w-full bg-gray-50 border-2 border-gray-300 rounded-xl px-5 py-4 text-gray-800 text-lg font-mono focus:outline-none focus:border-orange-500"
                />
              </div>
            )}

          {/* Summary preview */}
          <div className="mt-6 bg-gray-50/60 rounded-2xl p-5 border border-gray-200 space-y-2 text-base font-mono">
            <div className="flex justify-between text-gray-400">
              <span>Net Weight</span><span className="text-gray-800 font-black">{netWt.toLocaleString()} kg</span>
            </div>
            <div className="flex justify-between text-gray-400">
              <span>Rate / kg</span><span className="text-gray-800 font-black">₹{ratePerKg || "—"}</span>
            </div>
            <div className="flex justify-between text-gray-400">
              <span>Material Amount</span><span className="text-gray-800 font-black">₹{totalAmount > 0 ? totalAmount.toLocaleString("en-IN") : "—"}</span>
            </div>
            {royaltyRate > 0 && (
              <div className="flex justify-between text-gray-400">
                <span>Royalty Rate</span><span className="text-gray-800 font-black">₹{royaltyRate}/kg</span>
              </div>
            )}
            {royaltyAmountCalc > 0 && (
              <div className="flex justify-between text-gray-400">
                <span>Royalty Amt</span><span className="text-red-400 font-black">₹{royaltyAmountCalc.toLocaleString("en-IN")}</span>
              </div>
            )}
            <div className="flex justify-between text-blue-400 font-black text-lg border-t border-gray-200 pt-2">
              <span>Final Total</span>
              <span>₹{finalTotal > 0 ? finalTotal.toLocaleString("en-IN") : "—"}</span>
            </div>
          </div>

          {error && <p className="text-red-400 font-bold mt-4">{error}</p>}

          <div className="flex gap-4 mt-8">
            <button
              onClick={onClose}
              className="flex-1 bg-gray-100 hover:bg-gray-100 text-gray-800 font-black py-4 rounded-2xl uppercase"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 bg-blue-500 hover:bg-blue-400 text-white font-black py-4 rounded-2xl uppercase disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save & Print →"}
            </button>
          </div>
        </div>
      </div>
    </>
  );

  // ─── STEP 2: Thermal Receipt (matches physical slip) ──────────────────────
  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-6 pointer-events-none">
        <div
          id="receipt-print-area"
          className="bg-white text-black w-full pointer-events-auto overflow-hidden"
          style={{ maxWidth: 360, fontFamily: "'Courier New', Courier, monospace" }}
        >
          {/* ── Company Header ─────────────────────────────────────────────── */}
          <div style={{ textAlign: "center", padding: "14px 12px 8px", borderBottom: "2px dashed #000" }}>
            <div style={{ fontWeight: 900, fontSize: 16, letterSpacing: 2, textTransform: "uppercase" }}>
              RAMNATH ENTERPRISE
            </div>
            <div style={{ fontSize: 12, marginTop: 3 }}>SURVEY NO 67 AND 68 VILLAGE RASUPURA</div>
            <div style={{ fontSize: 12 }}>TA. VADODARA DI. VADODARA</div>
          </div>

          {/* ── RST + Date/Time ────────────────────────────────────────────── */}
          <div style={{ padding: "8px 12px", borderBottom: "1px dashed #000" }}>
            <Row label="RST NO" value={rstNumber || slipData.rst_number || String(slipData.transaction_id)} bold />
            <Row label="Date" value={`${dateStr}  Time: ${timeStr}`} />
          </div>

          {/* ── Vehicle + Customer + Material ──────────────────────────────── */}
          <div style={{ padding: "8px 12px", borderBottom: "1px dashed #000" }}>
            <Row label="VEHICLE NO"  value={plate} bold />
            <Row label="CUSTOMER"    value={slipData.owner_name || slipData.transporter_name || "—"} />
            <Row label="COMMODITY"   value={material} />
            <Row label="SOURCE"      value={site || slipData.destination_place || "—"} />
          </div>

          {/* ── Weights ────────────────────────────────────────────────────── */}
          <div style={{ padding: "8px 12px", borderBottom: "1px dashed #000" }}>
            <Row label="GROSS WT" value={`${grossWt.toLocaleString()} kg`} bold />
            <Row label="TARE  WT" value={`${tareWt.toLocaleString()} kg`} bold />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, marginTop: 5 }}>
              <strong>NET   WT</strong>
              <strong>{netWt.toLocaleString()} kg</strong>
            </div>
          </div>

          {/* ── Royalty ────────────────────────────────────────────────────── */}
          <div style={{ padding: "8px 12px", borderBottom: "1px dashed #000" }}>
            <Row label="ROYALTY NO" value={royaltyNumber || slipData.royalty_number || "—"} />
            <Row label="ROYALTY WT" value={`${royaltyWeight || slipData.royalty_weight || "—"} kg`} />
          </div>

          {/* ── Amount ─────────────────────────────────────────────────────── */}
          <div style={{ padding: "8px 12px", borderBottom: "1px dashed #000" }}>
            <Row label="RATE/KG"     value={`Rs.${ratePerKg || "—"}`} />
            <Row label="MATERIAL AMT" value={`Rs.${totalAmount > 0 ? totalAmount.toLocaleString("en-IN") : "—"}`} />
            {royaltyRate   > 0 && <Row label="ROYALTY RATE" value={`Rs.${royaltyRate}/kg`} />}
            {royaltyAmountCalc > 0 && <Row label="ROYALTY AMT"  value={`Rs.${royaltyAmountCalc.toLocaleString("en-IN")}`} />}
            {isRegistered && driverAmount  && <Row label="DRIVER AMT"   value={`Rs.${Number(driverAmount).toLocaleString("en-IN")}`} />}
            {!isRegistered && weighingCharge && <Row label="WEIGHING CHG" value={`Rs.${Number(weighingCharge).toLocaleString("en-IN")}`} />}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, marginTop: 5 }}>
              <strong>NET PAYABLE</strong>
              <strong>Rs.{finalTotal > 0 ? finalTotal.toLocaleString("en-IN") : "—"}</strong>
            </div>
            <Row label="PAYMENT" value={paymentMode || slipData.payment_mode || "CASH"} />
          </div>

          {/* ── Bags ───────────────────────────────────────────────────────── */}
          <div style={{ padding: "8px 12px", borderBottom: "1px dashed #000", fontSize: 14 }}>
            <div>Bags(1): 0 &nbsp;&nbsp; Bags(2): 0 &nbsp;&nbsp; Bags(total): 0</div>
          </div>

          {/* ── Footer ─────────────────────────────────────────────────────── */}
          <div style={{ padding: "10px 12px 16px", textAlign: "center", fontSize: 14 }}>
            <div style={{ borderTop: "1px solid #000", marginBottom: 8, paddingTop: 8 }}>
              OPERATOR'S SIGNATURE:
            </div>
            <div style={{ marginTop: 24 }}>THANK YOU &nbsp;&nbsp; WELCOME</div>
          </div>

          {/* ── Action Buttons (hidden on print) ──────────────────────────── */}
          <div className="flex gap-3 px-4 pb-6 print:hidden">
            <button
              onClick={() => { window.print(); setPrinted(true); }}
              className="flex-1 bg-gray-50 hover:bg-white text-gray-800 text-base font-black py-4 rounded-2xl uppercase shadow-lg"
            >
              {printed ? "🔁 Reprint" : "🖨️ Print"}
            </button>
            <button
              onClick={async () => {
                setSendingMsg(true);
                try {
                  await fetch(`${import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`}/notify/slip-whatsapp`, {
                    method:  "POST",
                    headers: { "Content-Type": "application/json" },
                    body:    JSON.stringify({ transaction_id: slipData.transaction_id }),
                  });
                  setMsgSent(true);
                  setTimeout(() => setMsgSent(false), 3000);
                } catch {}
                finally { setSendingMsg(false); }
              }}
              disabled={sendingMsg}
              className="flex-1 bg-green-500 hover:bg-green-400 text-white text-base font-black py-4 rounded-2xl uppercase disabled:opacity-60"
            >
              {sendingMsg ? "Sending…" : msgSent ? "✅ Sent!" : "📲 WhatsApp"}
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

// ── Helper sub-component ──────────────────────────────────────────────────────
function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 2 }}>
      <span>{label}</span>
      <span>{bold ? <strong>: {value}</strong> : <>: {value}</>}</span>
    </div>
  );
}
