import { useState, useEffect } from "react";

interface Material {
  material_id: number;
  material_name: string;
  rate_per_kg: number;
}

interface RoyaltyRate {
  id: number;
  material_id: number;
  tyre_count: number;
  rate_per_kg: number;
}

const TYRE_COUNTS = [6, 10, 12, 14];

const API = import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`;

export default function RateManager() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [royaltyRates, setRoyaltyRates] = useState<RoyaltyRate[]>([]);
  const [royaltyEdit, setRoyaltyEdit] = useState<{[key:string]: string}>({});
  const [royaltySaving, setRoyaltySaving] = useState<string|null>(null);
  const [loading,   setLoading]   = useState(true);
  const [editId,    setEditId]    = useState<number|null>(null);
  const [editRate,  setEditRate]  = useState("");
  const [editName,  setEditName]  = useState("");
  const [newName,   setNewName]   = useState("");
  const [newRate,   setNewRate]   = useState("");
  const [adding,    setAdding]    = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [toast,     setToast]     = useState<{msg:string; ok:boolean}|null>(null);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/material`);
      const d = await res.json(); setMaterials(Array.isArray(d) ? d : []);
    } catch { showToast("Failed to load materials", false); }
    finally { setLoading(false); }
  };

  const loadRoyaltyRates = async () => {
    try {
      const res = await fetch(`${API}/material/royalty-rates`);
      const d = await res.json(); setRoyaltyRates(Array.isArray(d) ? d : []);
    } catch { showToast("Failed to load royalty rates", false); }
  };

  useEffect(() => { load(); loadRoyaltyRates(); }, []);

  const getRoyaltyRate = (material_id: number, tyre_count: number) => {
    const r = royaltyRates.find(r => r.material_id === material_id && r.tyre_count === tyre_count);
    return r ? r.rate_per_kg : null;
  };

  const saveRoyaltyRate = async (material_id: number, tyre_count: number, value: string) => {
    const key = `${material_id}_${tyre_count}`;
    if (!value.trim()) return;
    setRoyaltySaving(key);
    try {
      const res = await fetch(`${API}/material/royalty-rates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ material_id, tyre_count, royalty_rate: parseFloat(value) }),
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      showToast("Royalty rate saved");
      loadRoyaltyRates();
      setRoyaltyEdit(prev => { const n = {...prev}; delete n[key]; return n; });
    } catch (e: any) { showToast(e.message, false); }
    finally { setRoyaltySaving(null); }
  };

  const startEdit = (m: Material) => {
    setEditId(m.material_id);
    setEditName(m.material_name);
    setEditRate(String(m.rate_per_kg));
  };

  const saveEdit = async (id: number) => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/material/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ material_name: editName.trim(), rate_per_kg: parseFloat(editRate) }),
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      setEditId(null);
      showToast("Rate updated successfully");
      load();
    } catch (e: any) { showToast(e.message, false); }
    finally { setSaving(false); }
  };

  const deleteMat = async (id: number, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      await fetch(`${API}/material/${id}`, { method: "DELETE" });
      showToast(`${name} deleted`);
      load();
    } catch { showToast("Delete failed", false); }
  };

  const addMaterial = async () => {
    if (!newName.trim()) { showToast("Enter material name", false); return; }
    if (!newRate)        { showToast("Enter rate per kg",   false); return; }
    setAdding(true);
    try {
      const res = await fetch(`${API}/material`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ material_name: newName.trim(), rate_per_kg: parseFloat(newRate) }),
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      setNewName(""); setNewRate("");
      showToast("Material added");
      load();
    } catch (e: any) { showToast(e.message, false); }
    finally { setAdding(false); }
  };

  const inp = { background:"#f6f9fc", border:"1px solid #dee2e6", borderRadius:12, padding:"14px 18px", color:"#32325d", fontSize:18, fontWeight:700, outline:"none", fontFamily:"inherit", boxSizing:"border-box" };
  const lbl = { display:"block", color:"#8898aa", fontSize:15, fontWeight:800, textTransform:"uppercase", letterSpacing:2, marginBottom:8 };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:24 }}>

      {/* Toast */}
      {toast && (
        <div style={{ position:"fixed", top:24, right:24, zIndex:9999, background: toast.ok ? "#14532d" : "#7f1d1d", border:`1px solid ${toast.ok?"#22c55e":"#ef4444"}`, borderRadius:14, padding:"16px 24px", color:"#32325d", fontSize:18, fontWeight:700, boxShadow:"0 15px 35px rgba(50,50,93,.1),0 5px 15px rgba(0,0,0,.07)" }}>
          {toast.ok ? "✅" : "❌"} {toast.msg}
        </div>
      )}

      {/* Page header */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <div>
          <h1 style={{ color:"#32325d", fontSize:30, fontWeight:900, textTransform:"uppercase", margin:0 }}>Material Rate Manager</h1>
          <p style={{ color:"#8898aa", fontSize:16, fontWeight:600, marginTop:6 }}>Connected to live database — edits apply instantly to billing</p>
        </div>
        <div style={{ background:"rgba(234,179,8,0.1)", border:"1px solid rgba(234,179,8,0.3)", padding:"12px 22px", borderRadius:14 }}>
          <span style={{ color:"#5e72e4", fontSize:17, fontWeight:900 }}>💰 INR — ₹ per kg</span>
        </div>
      </div>

      {/* Add new */}
      <div style={{ background:"#32325d", borderRadius:18, border:"1px solid #e9ecef", overflow:"hidden" }}>
        <div style={{ padding:"18px 24px", borderBottom:"1px solid #e9ecef", background:"#f6f9fc" }}>
          <span style={{ color:"#5e72e4", fontSize:20, fontWeight:900, textTransform:"uppercase" }}>➕ Add New Material</span>
        </div>
        <div style={{ padding:24, display:"grid", gridTemplateColumns:"1fr 1fr auto", gap:20, alignItems:"flex-end" }}>
          <div>
            <label style={lbl}>Material Name</label>
            <input style={{ ...inp, width:"100%" }} type="text" value={newName}
              onChange={e => setNewName(e.target.value)} placeholder="e.g. Crushed Stone"
              onFocus={e=>(e.target.style.borderColor="#5e72e4")} onBlur={e=>(e.target.style.borderColor="#8898aa")} />
          </div>
          <div>
            <label style={lbl}>Rate per kg (₹)</label>
            <input style={{ ...inp, width:"100%" }} type="number" step="0.01" value={newRate}
              onChange={e => setNewRate(e.target.value)} placeholder="e.g. 0.45"
              onFocus={e=>(e.target.style.borderColor="#5e72e4")} onBlur={e=>(e.target.style.borderColor="#8898aa")} />
          </div>
          <button onClick={addMaterial} disabled={adding}
            style={{ padding:"14px 28px", borderRadius:12, background: adding?"#3d56c0":"#5e72e4", border:"none", color:"#f6f9fc", fontSize:17, fontWeight:900, cursor:"pointer", textTransform:"uppercase", opacity: adding?0.7:1 }}>
            {adding ? "Adding…" : "Add Material"}
          </button>
        </div>
      </div>

      {/* Table */}
      <div style={{ background:"#32325d", borderRadius:18, border:"1px solid #e9ecef", overflow:"hidden" }}>
        <div style={{ padding:"18px 24px", borderBottom:"1px solid #e9ecef", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <span style={{ color:"#32325d", fontSize:22, fontWeight:900, textTransform:"uppercase" }}>All Material Rates</span>
          <span style={{ color:"#8898aa", fontSize:17, fontWeight:700 }}>{materials.length} materials in DB</span>
        </div>

        {loading ? (
          <div style={{ padding:48, textAlign:"center", color:"#8898aa", fontSize:20, fontWeight:700 }}>Loading from database…</div>
        ) : (
          <div style={{ overflowX:"auto" }}>
            <table style={{ width:"100%", borderCollapse:"collapse" }}>
              <thead>
                <tr>
                  {[["#","left"],["Material Name","left"],["Rate / kg","center"],["Rate / tonne","center"],["Actions","right"]].map(([h,a])=>(
                    <th key={h} style={{ padding:"16px 22px", color:"#8898aa", fontSize:15, fontWeight:800, textTransform:"uppercase", letterSpacing:2, textAlign:a as any, background:"#f8f9fa", borderBottom:"1px solid #e9ecef" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {materials.length === 0 && (
                  <tr><td colSpan={5} style={{ padding:48, textAlign:"center", color:"#e9ecef", fontSize:18, fontWeight:700 }}>No materials yet. Add one above.</td></tr>
                )}
                {materials.map((m, i) => {
                  const bg = i%2===0?"#32325d":"#f8f9fc";
                  return (
                    <tr key={m.material_id} style={{ background:bg, borderTop:"1px solid #e9ecef" }}
                      onMouseEnter={e=>(e.currentTarget.style.background="#eef2ff")}
                      onMouseLeave={e=>(e.currentTarget.style.background=bg)}>

                      <td style={{ padding:"18px 22px", color:"#5e72e4", fontSize:18, fontWeight:900, fontFamily:"monospace" }}>
                        {String(m.material_id).padStart(2,"0")}
                      </td>

                      <td style={{ padding:"18px 22px" }}>
                        {editId===m.material_id ? (
                          <input style={{ ...inp, width:220 }} value={editName} onChange={e=>setEditName(e.target.value)}
                            onFocus={f=>(f.target.style.borderColor="#5e72e4")} onBlur={f=>(f.target.style.borderColor="#8898aa")} />
                        ) : (
                          <span style={{ color:"#32325d", fontSize:20, fontWeight:800, textTransform:"uppercase" }}>{m.material_name}</span>
                        )}
                      </td>

                      <td style={{ padding:"18px 22px", textAlign:"center" }}>
                        {editId===m.material_id ? (
                          <input style={{ ...inp, width:130, textAlign:"center" }} type="number" step="0.01" value={editRate}
                            onChange={e=>setEditRate(e.target.value)}
                            onFocus={f=>(f.target.style.borderColor="#5e72e4")} onBlur={f=>(f.target.style.borderColor="#8898aa")} />
                        ) : (
                          <span style={{ color:"#4ade80", fontSize:22, fontWeight:900, fontFamily:"monospace" }}>₹ {m.rate_per_kg}</span>
                        )}
                      </td>

                      <td style={{ padding:"18px 22px", textAlign:"center" }}>
                        <span style={{ color:"#60a5fa", fontSize:20, fontWeight:900, fontFamily:"monospace" }}>
                          ₹ {(m.rate_per_kg * 1000).toLocaleString("en-IN")}
                        </span>
                      </td>

                      <td style={{ padding:"18px 22px", textAlign:"right" }}>
                        <div style={{ display:"flex", justifyContent:"flex-end", gap:10 }}>
                          {editId===m.material_id ? (
                            <>
                              <button onClick={()=>saveEdit(m.material_id)} disabled={saving}
                                style={{ padding:"10px 20px", borderRadius:10, background:"#16a34a", border:"none", color:"#32325d", fontSize:16, fontWeight:800, cursor:"pointer" }}>
                                {saving?"…":"✓ Save"}
                              </button>
                              <button onClick={()=>setEditId(null)}
                                style={{ padding:"10px 18px", borderRadius:10, background:"#e9ecef", border:"none", color:"#525f7f", fontSize:16, fontWeight:800, cursor:"pointer" }}>
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button onClick={()=>startEdit(m)}
                                style={{ padding:"10px 18px", borderRadius:10, background:"#e9ecef", border:"none", color:"#525f7f", fontSize:15, fontWeight:800, cursor:"pointer" }}>
                                ✏️ Edit
                              </button>
                              <button onClick={()=>deleteMat(m.material_id, m.material_name)}
                                style={{ padding:"10px 16px", borderRadius:10, background:"transparent", border:"1px solid #ef4444", color:"#f87171", fontSize:15, fontWeight:800, cursor:"pointer" }}>
                                🗑️
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {/* Royalty Rates Grid */}
      <div style={{ background:"#ffffff", borderRadius:18, border:"1px solid #e9ecef", overflow:"hidden", boxShadow:"0 15px 35px rgba(50,50,93,.05),0 5px 15px rgba(0,0,0,.05)" }}>
        <div style={{ padding:"18px 24px", borderBottom:"1px solid #e9ecef", background:"#f6f9fc", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <span style={{ color:"#5e72e4", fontSize:20, fontWeight:900, textTransform:"uppercase" }}>📋 Royalty Rates by Material &amp; Tyres</span>
          <span style={{ color:"#8898aa", fontSize:15, fontWeight:700 }}>₹ per kg — auto-applied on slip save</span>
        </div>
        <div style={{ overflowX:"auto", padding:24 }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead>
              <tr>
                <th style={{ padding:"12px 18px", color:"#8898aa", fontSize:15, fontWeight:800, textTransform:"uppercase", letterSpacing:2, textAlign:"left", background:"#f8f9fa", borderBottom:"1px solid #e9ecef", whiteSpace:"nowrap" }}>Material</th>
                {TYRE_COUNTS.map(t => (
                  <th key={t} style={{ padding:"12px 18px", color:"#5e72e4", fontSize:15, fontWeight:800, textTransform:"uppercase", letterSpacing:2, textAlign:"center", background:"#f8f9fa", borderBottom:"1px solid #e9ecef", whiteSpace:"nowrap" }}>{t} Tyres</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {materials.length === 0 && (
                <tr><td colSpan={5} style={{ padding:40, textAlign:"center", color:"#8898aa", fontSize:16, fontWeight:700 }}>Add materials above first</td></tr>
              )}
              {materials.map((m, i) => {
                const bg = i%2===0?"#ffffff":"#f8fafc";
                return (
                  <tr key={m.material_id} style={{ background:bg, borderTop:"1px solid #e9ecef" }}>
                    <td style={{ padding:"14px 18px", color:"#32325d", fontSize:18, fontWeight:800, textTransform:"uppercase" }}>{m.material_name}</td>
                    {TYRE_COUNTS.map(tyre => {
                      const key = `${m.material_id}_${tyre}`;
                      const saved = getRoyaltyRate(m.material_id, tyre);
                      const isEditing = key in royaltyEdit;
                      const isSaving = royaltySaving === key;
                      return (
                        <td key={tyre} style={{ padding:"10px 18px", textAlign:"center" }}>
                          {isEditing ? (
                            <div style={{ display:"flex", gap:6, justifyContent:"center", alignItems:"center" }}>
                              <input
                                type="number" step="0.01"
                                value={royaltyEdit[key]}
                                onChange={e => setRoyaltyEdit(prev => ({ ...prev, [key]: e.target.value }))}
                                style={{ width:90, background:"#ffffff", border:"1px solid #5e72e4", borderRadius:8, padding:"8px 10px", color:"#32325d", fontSize:16, fontWeight:700, outline:"none", textAlign:"center", fontFamily:"inherit" }}
                                onKeyDown={e => { if (e.key==="Enter") saveRoyaltyRate(m.material_id, tyre, royaltyEdit[key]); if (e.key==="Escape") setRoyaltyEdit(prev => { const n={...prev}; delete n[key]; return n; }); }}
                                autoFocus
                              />
                              <button onClick={() => saveRoyaltyRate(m.material_id, tyre, royaltyEdit[key])} disabled={isSaving}
                                style={{ padding:"8px 12px", borderRadius:8, background:"#16a34a", border:"none", color:"#ffffff", fontSize:14, fontWeight:800, cursor:"pointer" }}>
                                {isSaving ? "…" : "✓"}
                              </button>
                              <button onClick={() => setRoyaltyEdit(prev => { const n={...prev}; delete n[key]; return n; })}
                                style={{ padding:"8px 10px", borderRadius:8, background:"#e9ecef", border:"none", color:"#525f7f", fontSize:14, fontWeight:800, cursor:"pointer" }}>
                                ✕
                              </button>
                            </div>
                          ) : (
                            <div
                              onClick={() => setRoyaltyEdit(prev => ({ ...prev, [key]: saved !== null ? String(saved) : "" }))}
                              style={{ cursor:"pointer", padding:"8px 12px", borderRadius:8, border:"1px dashed #dee2e6", display:"inline-block", minWidth:80 }}
                              title="Click to edit"
                            >
                              {saved !== null
                                ? <span style={{ color:"#4ade80", fontSize:17, fontWeight:900, fontFamily:"monospace" }}>₹ {saved}</span>
                                : <span style={{ color:"#cbd5e1", fontSize:14, fontWeight:700 }}>— set —</span>
                              }
                            </div>
                          )}
                        </td>
                      );
                    })}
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
