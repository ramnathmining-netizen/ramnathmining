import { useState, useEffect } from "react";

const API = import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`;

interface Material { material_id: number; material_name: string; }
interface Transaction {
  transaction_id: number; plate_number?: string; vehicle_number?: string;
  material_type?: string; status: string; entry_time?: string;
  entry_weight?: number; exit_weight?: number;
}

const inp = { width:"100%", background:"#ffffff", border:"1px solid #dee2e6", borderRadius:12, padding:"14px 18px", color:"#32325d", fontSize:18, fontWeight:700, outline:"none", fontFamily:"inherit", boxSizing:"border-box" };
const lbl = { display:"block", color:"#8898aa", fontSize:15, fontWeight:800, textTransform:"uppercase", letterSpacing:2, marginBottom:8 };
const sel = { ...inp, cursor:"pointer" };

export default function ManualEntry() {
  const [materials,     setMaterials]     = useState<Material[]>([]);
  const [transactions,  setTransactions]  = useState<Transaction[]>([]);
  const [plate,         setPlate]         = useState("");
  const [material,      setMaterial]      = useState("");
  const [creating,      setCreating]      = useState(false);
  const [toast,         setToast]         = useState<{msg:string;ok:boolean}|null>(null);
  // override state
  const [overrideTxnId,   setOverrideTxnId]   = useState("");
  const [overrideField,   setOverrideField]   = useState<"plate"|"material">("plate");
  const [overrideValue,   setOverrideValue]   = useState("");
  const [overriding,      setOverriding]      = useState(false);

  const showToast = (msg:string, ok=true) => { setToast({msg,ok}); setTimeout(()=>setToast(null),3500); };

  const loadMaterials = async () => {
    try { const r = await fetch(`${API}/material`); const d = await r.json(); setMaterials(Array.isArray(d) ? d : []); } catch {}
  };
  const loadTxns = async () => {
    try { const r = await fetch(`${API}/transactions`); const d = await r.json(); setTransactions(Array.isArray(d) ? d : []); } catch {}
  };

  useEffect(() => { loadMaterials(); loadTxns(); }, []);

  // ── Create manual transaction ──────────────────────────────────────────────
  const handleCreate = async () => {
    if (!plate.trim()) { showToast("Enter a plate number",false); return; }
    setCreating(true);
    try {
      const res = await fetch(`${API}/manual/transaction`, {
        method:"POST",
        headers: { "ngrok-skip-browser-warning": "69420","Content-Type":"application/json"},
        body: JSON.stringify({ plate_number: plate.trim().toUpperCase(), material_name: material || null }),
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      const data = await res.json();
      showToast(`✅ Transaction #${data.transaction_id} created for ${data.plate_number}`);
      setPlate(""); setMaterial("");
      loadTxns();
    } catch (e:any) { showToast(e.message,false); }
    finally { setCreating(false); }
  };

  // ── Override plate or material ─────────────────────────────────────────────
  const handleOverride = async () => {
    if (!overrideTxnId) { showToast("Select a transaction",false); return; }
    if (!overrideValue.trim()) { showToast("Enter the new value",false); return; }
    setOverriding(true);
    try {
      const url = `${API}/manual/transaction/${overrideTxnId}/${overrideField}`;
      const body = overrideField==="plate"
        ? { plate_number: overrideValue.trim().toUpperCase() }
        : { material_name: overrideValue.trim() };
      const res = await fetch(url, {
        method:"PATCH",
        headers: { "ngrok-skip-browser-warning": "69420","Content-Type":"application/json"},
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      showToast(`✅ Transaction #${overrideTxnId} ${overrideField} updated`);
      setOverrideTxnId(""); setOverrideValue("");
      loadTxns();
    } catch (e:any) { showToast(e.message,false); }
    finally { setOverriding(false); }
  };

  const activeTxns = transactions.filter(t => t.status !== "COMPLETED").slice(0,50);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:24 }}>

      {/* Toast */}
      {toast && (
        <div style={{ position:"fixed", top:24, right:24, zIndex:9999, background:toast.ok?"#14532d":"#7f1d1d", border:`1px solid ${toast.ok?"#22c55e":"#ef4444"}`, borderRadius:14, padding:"16px 24px", color:"#ffffff", fontSize:18, fontWeight:700, boxShadow:"0 15px 35px rgba(50,50,93,.1),0 5px 15px rgba(0,0,0,.07)" }}>
          {toast.ok?"✅":"❌"} {toast.msg}
        </div>
      )}

      {/* Header */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <div>
          <h1 style={{ color:"#32325d", fontSize:30, fontWeight:900, textTransform:"uppercase", margin:0 }}>Manual Entry Override</h1>
          <p style={{ color:"#8898aa", fontSize:16, fontWeight:600, marginTop:6 }}>Use when cameras are offline — create or correct transactions manually</p>
        </div>
        <div style={{ background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.3)", padding:"12px 22px", borderRadius:14 }}>
          <span style={{ color:"#f87171", fontSize:17, fontWeight:900 }}>📷 Camera Bypass Mode</span>
        </div>
      </div>

      {/* ── SECTION 1: Create new manual transaction ── */}
      <div style={{ background:"#ffffff", borderRadius:18, border:"1px solid #e9ecef", overflow:"hidden", boxShadow:"0 15px 35px rgba(50,50,93,.05),0 5px 15px rgba(0,0,0,.05)" }}>
        <div style={{ padding:"20px 24px", borderBottom:"1px solid #e9ecef", background:"#f6f9fc", display:"flex", alignItems:"center", gap:14 }}>
          <span style={{ fontSize:24 }}>🚛</span>
          <div>
            <div style={{ color:"#af2830", fontSize:20, fontWeight:900, textTransform:"uppercase" }}>New Manual Transaction</div>
            <div style={{ color:"#8898aa", fontSize:15, fontWeight:600, marginTop:2 }}>Creates an entry in the transactions table — same as camera detection</div>
          </div>
        </div>
        <div style={{ padding:28 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr auto", gap:22, alignItems:"flex-end" }}>

            <div>
              <label style={lbl}>Vehicle Plate Number <span style={{ color:"#af2830" }}>*</span></label>
              <input style={{ ...inp, letterSpacing:3, textTransform:"uppercase" }} type="text"
                value={plate} placeholder="GJ 16 AB 1234"
                onChange={e=>setPlate(e.target.value.toUpperCase())}
                onFocus={e=>(e.target.style.borderColor="#af2830")} onBlur={e=>(e.target.style.borderColor="#8898aa")} />
              <p style={{ color:"#8898aa", fontSize:14, marginTop:6 }}>If vehicle is unregistered it will be auto-created</p>
            </div>

            <div>
              <label style={lbl}>Material Type (optional)</label>
              <select style={sel} value={material} onChange={e=>setMaterial(e.target.value)}>
                <option value="">— Select Material (optional) —</option>
                {materials.map(m=>(
                  <option key={m.material_id} value={m.material_name}>{m.material_name}</option>
                ))}
              </select>
              <p style={{ color:"#8898aa", fontSize:14, marginTop:6 }}>Can be set later via Override below</p>
            </div>

            <button onClick={handleCreate} disabled={creating}
              style={{ padding:"14px 28px", borderRadius:12, background:creating?"#3d56c0":"#af2830", border:"none", color:"#f6f9fc", fontSize:18, fontWeight:900, cursor:"pointer", textTransform:"uppercase", opacity:creating?0.7:1, whiteSpace:"nowrap" }}>
              {creating?"Creating…":"➕ Create Entry"}
            </button>
          </div>

          {/* Info boxes */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:16, marginTop:24 }}>
            {[
              { icon:"1️⃣", title:"Create entry", desc:"Transaction appears in dashboard with status IN" },
              { icon:"2️⃣", title:"Weigh vehicle", desc:"Use Entry/Exit weight buttons on dashboard as normal" },
              { icon:"3️⃣", title:"Print slip", desc:"Print slip from dashboard — billing works normally" },
            ].map(({icon,title,desc})=>(
              <div key={title} style={{ background:"rgba(94,114,228,0.06)", border:"1px solid rgba(94,114,228,0.2)", borderRadius:14, padding:"16px 18px" }}>
                <div style={{ fontSize:22, marginBottom:8 }}>{icon}</div>
                <div style={{ color:"#af2830", fontSize:16, fontWeight:900, textTransform:"uppercase", marginBottom:4 }}>{title}</div>
                <div style={{ color:"#8898aa", fontSize:15, fontWeight:600, lineHeight:1.5 }}>{desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── SECTION 2: Override existing transaction ── */}
      <div style={{ background:"#ffffff", borderRadius:18, border:"1px solid #e9ecef", overflow:"hidden", boxShadow:"0 15px 35px rgba(50,50,93,.05),0 5px 15px rgba(0,0,0,.05)" }}>
        <div style={{ padding:"20px 24px", borderBottom:"1px solid #e9ecef", background:"#f6f9fc", display:"flex", alignItems:"center", gap:14 }}>
          <span style={{ fontSize:24 }}>✏️</span>
          <div>
            <div style={{ color:"#60a5fa", fontSize:20, fontWeight:900, textTransform:"uppercase" }}>Override Existing Transaction</div>
            <div style={{ color:"#8898aa", fontSize:15, fontWeight:600, marginTop:2 }}>Correct wrong plate or material on any active transaction</div>
          </div>
        </div>
        <div style={{ padding:28 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr auto", gap:22, alignItems:"flex-end" }}>

            <div>
              <label style={lbl}>Select Transaction</label>
              <select style={sel} value={overrideTxnId} onChange={e=>setOverrideTxnId(e.target.value)}>
                <option value="">— Choose transaction —</option>
                {activeTxns.map(t=>(
                  <option key={t.transaction_id} value={t.transaction_id}>
                    #{String(t.transaction_id).padStart(3,"0")} — {t.plate_number || t.vehicle_number || "Unknown"} ({t.material_type||"No material"})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={lbl}>What to Fix</label>
              <select style={sel} value={overrideField} onChange={e=>setOverrideField(e.target.value as "plate"|"material")}>
                <option value="plate">🔤 Plate Number</option>
                <option value="material">📦 Material Type</option>
              </select>
            </div>

            <div>
              <label style={lbl}>New Value <span style={{ color:"#af2830" }}>*</span></label>
              {overrideField==="material" ? (
                <select style={sel} value={overrideValue} onChange={e=>setOverrideValue(e.target.value)}>
                  <option value="">— Select material —</option>
                  {materials.map(m=>(
                    <option key={m.material_id} value={m.material_name}>{m.material_name}</option>
                  ))}
                </select>
              ) : (
                <input style={{ ...inp, letterSpacing:3, textTransform:"uppercase" }} type="text"
                  value={overrideValue} placeholder="GJ 16 AB 0000"
                  onChange={e=>setOverrideValue(e.target.value.toUpperCase())}
                  onFocus={e=>(e.target.style.borderColor="#60a5fa")} onBlur={e=>(e.target.style.borderColor="#8898aa")} />
              )}
            </div>

            <button onClick={handleOverride} disabled={overriding}
              style={{ padding:"14px 24px", borderRadius:12, background:overriding?"#1e3a5f":"#2563eb", border:"none", color:"#ffffff", fontSize:17, fontWeight:900, cursor:"pointer", textTransform:"uppercase", opacity:overriding?0.7:1, whiteSpace:"nowrap" }}>
              {overriding?"Saving…":"💾 Apply Override"}
            </button>
          </div>
        </div>
      </div>

      {/* ── SECTION 3: Active transactions quick view ── */}
      <div style={{ background:"#ffffff", borderRadius:18, border:"1px solid #e9ecef", overflow:"hidden", boxShadow:"0 15px 35px rgba(50,50,93,.05),0 5px 15px rgba(0,0,0,.05)" }}>
        <div style={{ padding:"18px 24px", borderBottom:"1px solid #e9ecef", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <span style={{ color:"#32325d", fontSize:20, fontWeight:900, textTransform:"uppercase" }}>Active Transactions (IN yard)</span>
          <button onClick={loadTxns} style={{ padding:"8px 18px", borderRadius:10, background:"#e9ecef", border:"none", color:"#525f7f", fontSize:15, fontWeight:800, cursor:"pointer" }}>🔄 Refresh</button>
        </div>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead>
              <tr>
                {[["#","left"],["Plate","left"],["Material","left"],["Entry Weight","center"],["Exit Weight","center"],["Status","center"]].map(([h,a])=>(
                  <th key={h} style={{ padding:"14px 20px", color:"#8898aa", fontSize:15, fontWeight:800, textTransform:"uppercase", letterSpacing:2, textAlign:a as any, background:"#f8f9fa", borderBottom:"1px solid #e9ecef" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {activeTxns.length===0 && (
                <tr><td colSpan={6} style={{ padding:40, textAlign:"center", color:"#8898aa", fontSize:18, fontWeight:700 }}>No active transactions in yard</td></tr>
              )}
              {activeTxns.map((t,i)=>{
                const bg=i%2===0?"#ffffff":"#f8fafc";
                return (
                  <tr key={t.transaction_id} style={{ background:bg, borderTop:"1px solid #e9ecef" }}
                    onMouseEnter={e=>(e.currentTarget.style.background="#eef2ff")}
                    onMouseLeave={e=>(e.currentTarget.style.background=bg)}>
                    <td style={{ padding:"16px 20px", color:"#af2830", fontSize:18, fontWeight:900, fontFamily:"monospace" }}>#{String(t.transaction_id).padStart(3,"0")}</td>
                    <td style={{ padding:"16px 20px", color:"#32325d", fontSize:19, fontWeight:800, fontFamily:"monospace", textTransform:"uppercase" }}>{t.plate_number||t.vehicle_number||"—"}</td>
                    <td style={{ padding:"16px 20px" }}>
                      {t.material_type ? (
                        <span style={{ color:"#af2830", fontSize:15, fontWeight:800, textTransform:"uppercase", background:"rgba(94,114,228,0.1)", border:"1px solid rgba(94,114,228,0.25)", padding:"4px 12px", borderRadius:7 }}>{t.material_type}</span>
                      ) : <span style={{ color:"#8898aa", fontSize:15 }}>Not set</span>}
                    </td>
                    <td style={{ padding:"16px 20px", textAlign:"center", color:"#60a5fa", fontSize:17, fontWeight:900, fontFamily:"monospace" }}>{t.entry_weight ? `${t.entry_weight} tonne` : "—"}</td>
                    <td style={{ padding:"16px 20px", textAlign:"center", color:"#c084fc", fontSize:17, fontWeight:900, fontFamily:"monospace" }}>{t.exit_weight  ? `${t.exit_weight} tonne`  : "—"}</td>
                    <td style={{ padding:"16px 20px", textAlign:"center" }}>
                      <span style={{ padding:"6px 14px", borderRadius:99, fontSize:14, fontWeight:900, textTransform:"uppercase", background:"rgba(59,130,246,0.1)", border:"1px solid rgba(59,130,246,0.35)", color:"#60a5fa" }}>{t.status}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
