import { useState, useEffect } from "react";
import { supabase } from "../api/supabaseClient";

interface Material {
  material_id: string;
  material_name: string;
  rate_per_kg: number;
}

interface RoyaltyRate {
  id: string;
  material_id: string | null;
  tyre_count: number;
  rate_per_kg: number;
}



const API = import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`;

export default function RateManager() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [royaltyRates, setRoyaltyRates] = useState<RoyaltyRate[]>([]);
  const [royaltyEdit, setRoyaltyEdit] = useState<{[key:string]: string}>({});
  const [royaltySaving, setRoyaltySaving] = useState<string|null>(null);
  const [loading,   setLoading]   = useState(true);
  const [editId,    setEditId]    = useState<string|null>(null);
  const [editRate,  setEditRate]  = useState("");
  const [editName,  setEditName]  = useState("");
  const [newName,   setNewName]   = useState("");
  const [newRate,   setNewRate]   = useState("");

  const [newRoyaltyMat,   setNewRoyaltyMat]   = useState("");
  const [newRoyaltyTyres, setNewRoyaltyTyres] = useState("");
  const [newRoyaltyRateAmt, setNewRoyaltyRateAmt] = useState("");
  const [addingRoyalty,   setAddingRoyalty]   = useState(false);

  const [adding,    setAdding]    = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [toast,     setToast]     = useState<{msg:string; ok:boolean}|null>(null);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  };

  const isHardwareEnabled = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  const load = async () => {
    setLoading(true);
    try {
      if (!isHardwareEnabled) {
        const { data } = await supabase.from('materials').select('*');
        setMaterials(data || []);
        return;
      }
      const res = await fetch(`${API}/material`, { headers: { "ngrok-skip-browser-warning": "69420" } });
      const d = await res.json(); setMaterials(Array.isArray(d) ? d : []);
    } catch { showToast("Failed to load materials", false); }
    finally { setLoading(false); }
  };

  const loadRoyaltyRates = async () => {
    try {
      if (!isHardwareEnabled) {
        const { data } = await supabase.from('royalty_rates').select('*');
        setRoyaltyRates(data || []);
        return;
      }
      const res = await fetch(`${API}/material/royalty-rates`, { headers: { "ngrok-skip-browser-warning": "69420" } });
      const d = await res.json(); setRoyaltyRates(Array.isArray(d) ? d : []);
    } catch { showToast("Failed to load royalty rates", false); }
  };

  useEffect(() => { load(); loadRoyaltyRates(); }, []);

  const getRoyaltyRate = (material_id: string, tyre_count: number) => {
    const r = royaltyRates.find(r => r.material_id === material_id && r.tyre_count === tyre_count);
    return r ? r.rate_per_kg : null;
  };

  const saveRoyaltyRate = async (material_id: string | null, tyre_count: number, value: string) => {
    const key = `${material_id}_${tyre_count}`;
    if (!value.trim()) return;
    setRoyaltySaving(key);
    try {
      const res = await fetch(`${API}/material/royalty-rates`, {
        method: "POST",
        headers: { "ngrok-skip-browser-warning": "69420", "Content-Type": "application/json" },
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

  const saveEdit = async (id: string) => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/material/${id}`, {
        method: "PUT",
        headers: { "ngrok-skip-browser-warning": "69420", "Content-Type": "application/json" },
        body: JSON.stringify({ material_name: editName.trim(), rate_per_kg: parseFloat(editRate) }),
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      setEditId(null);
      showToast("Rate updated successfully");
      load();
    } catch (e: any) { showToast(e.message, false); }
    finally { setSaving(false); }
  };

  const deleteMat = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      await fetch(`${API}/material/${id}`, { method: "DELETE" });
      showToast(`${name} deleted`);
      load();
    } catch { showToast("Delete failed", false); }
  };

  const addRoyaltyRateEntry = async () => {
    if (!newRoyaltyMat) { showToast("Select a material", false); return; }
    if (!newRoyaltyTyres) { showToast("Enter number of tyres", false); return; }
    if (!newRoyaltyRateAmt) { showToast("Enter royalty rate per tonne", false); return; }
    setAddingRoyalty(true);
    try {
      await saveRoyaltyRate(newRoyaltyMat, parseInt(newRoyaltyTyres), newRoyaltyRateAmt);
      setNewRoyaltyMat("");
      setNewRoyaltyTyres("");
      setNewRoyaltyRateAmt("");
    } finally {
      setAddingRoyalty(false);
    }
  };

  const deleteRoyaltyRate = async (id: string) => {
    if (!confirm(`Delete this royalty rate?`)) return;
    try {
      await fetch(`${API}/material/royalty-rates/${id}`, { method: "DELETE" });
      showToast("Royalty rate deleted");
      loadRoyaltyRates();
    } catch { showToast("Delete failed", false); }
  };

  const addMaterial = async () => {
    if (!newName.trim()) { showToast("Enter material name", false); return; }
    if (!newRate)        { showToast("Enter rate per tonne",   false); return; }
    setAdding(true);
    try {
      const res = await fetch(`${API}/material`, {
        method: "POST",
        headers: { "ngrok-skip-browser-warning": "69420", "Content-Type": "application/json" },
        body: JSON.stringify({ material_name: newName.trim(), rate_per_kg: parseFloat(newRate) }),
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      setNewName(""); setNewRate("");
      showToast("Material added");
      load();
    } catch (e: any) { showToast(e.message, false); }
    finally { setAdding(false); }
  };

  const inp = { background:"#f6f9fc", border:"1px solid #dee2e6", borderRadius:12, padding:"14px 18px", color:"#32325d", fontSize:18, fontWeight:700, outline:"none", fontFamily:"inherit", boxSizing:"border-box" as const };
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
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 style={{ color:"#32325d", fontSize:30, fontWeight:900, textTransform:"uppercase", margin:0 }}>Material Rate Manager</h1>
          <p style={{ color:"#8898aa", fontSize:16, fontWeight:600, marginTop:6 }}>Connected to live database — edits apply instantly to billing</p>
        </div>
        <div style={{ background:"rgba(234,179,8,0.1)", border:"1px solid rgba(234,179,8,0.3)", padding:"12px 22px", borderRadius:14 }}>
          <span style={{ color:"#af2830", fontSize:17, fontWeight:900 }}>💰 INR — ₹ per tonne</span>
        </div>
      </div>

      {/* Add new */}
      <div style={{ background:"#ffffff", borderRadius:18, border:"1px solid #e9ecef", overflow:"hidden", boxShadow:"0 5px 15px rgba(0,0,0,.05)" }}>
        <div style={{ padding:"18px 24px", borderBottom:"1px solid #e9ecef", background:"#f6f9fc" }}>
          <span style={{ color:"#af2830", fontSize:20, fontWeight:900, textTransform:"uppercase" }}>➕ Add New Material</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-5 items-end p-6">
          <div>
            <label style={lbl}>Material Name</label>
            <input style={{ ...inp, width:"100%" }} type="text" value={newName}
              onChange={e => setNewName(e.target.value)} placeholder="e.g. Crushed Stone"
              onFocus={e=>(e.target.style.borderColor="#af2830")} onBlur={e=>(e.target.style.borderColor="#8898aa")} />
          </div>
          <div>
            <label style={lbl}>Rate per tonne (₹)</label>
            <input style={{ ...inp, width:"100%" }} type="number" step="0.01" value={newRate}
              onChange={e => setNewRate(e.target.value)} placeholder="e.g. 450"
              onFocus={e=>(e.target.style.borderColor="#af2830")} onBlur={e=>(e.target.style.borderColor="#8898aa")} />
          </div>
          <button onClick={addMaterial} disabled={adding}
            style={{ padding:"14px 28px", borderRadius:12, background: adding?"#fca5a5":"#af2830", border:"none", color:"#ffffff", fontSize:17, fontWeight:900, cursor:"pointer", textTransform:"uppercase", opacity: adding?0.7:1 }}>
            {adding ? "Adding…" : "Add Material"}
          </button>
        </div>
      </div>

      {/* Table */}
      <div style={{ background:"#ffffff", borderRadius:18, border:"1px solid #e9ecef", overflow:"hidden", boxShadow:"0 5px 15px rgba(0,0,0,.05)" }}>
        <div className="p-4 sm:p-6 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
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
                  {[
                    ["#","left"],
                    ["Material Name","left"],
                    ["Rate / tonne","center"],
                    ["Actions","right"]
                  ].map(([h,a])=>(
                    <th key={h} style={{ padding:"16px 22px", color:"#8898aa", fontSize:15, fontWeight:800, textTransform:"uppercase", letterSpacing:2, textAlign:a as any, background:"#f8f9fa", borderBottom:"1px solid #e9ecef" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {materials.length === 0 && (
                  <tr><td colSpan={4} style={{ padding:48, textAlign:"center", color:"#e9ecef", fontSize:18, fontWeight:700 }}>No materials yet. Add one above.</td></tr>
                )}
                {materials.map((m, i) => {
                  const bg = i%2===0?"#ffffff":"#f8f9fc";
                  return (
                    <tr key={m.material_id} style={{ background:bg, borderTop:"1px solid #e9ecef" }}
                      onMouseEnter={e=>(e.currentTarget.style.background="#fef2f2")}
                      onMouseLeave={e=>(e.currentTarget.style.background=bg)}>

                      <td style={{ padding:"18px 22px", color:"#af2830", fontSize:18, fontWeight:900, fontFamily:"monospace" }}>
                        {String(m.material_id).padStart(2,"0")}
                      </td>

                      <td style={{ padding:"18px 22px" }}>
                        <span style={{ color:"#32325d", fontSize:20, fontWeight:800, textTransform:"uppercase" }}>{m.material_name}</span>
                      </td>

                      <td style={{ padding:"18px 22px", textAlign:"center" }}>
                        {editId===m.material_id ? (
                          <input style={{ ...inp, width:130, textAlign:"center" }} type="number" step="0.01" value={editRate}
                            onChange={e=>setEditRate(e.target.value)}
                            onFocus={f=>(f.target.style.borderColor="#af2830")} onBlur={f=>(f.target.style.borderColor="#8898aa")} />
                        ) : (
                          <span style={{ color:"#4ade80", fontSize:22, fontWeight:900, fontFamily:"monospace" }}>₹ {(m.rate_per_kg).toLocaleString("en-IN")}</span>
                        )}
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

      {/* Royalty Rates Flat Table & Add Form */}
      <div style={{ background:"#ffffff", borderRadius:18, border:"1px solid #e9ecef", overflow:"hidden", boxShadow:"0 5px 15px rgba(0,0,0,.05)" }}>
        <div className="p-4 sm:p-6 border-b border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between bg-gray-50 gap-2">
          <span style={{ color:"#32325d", fontSize:22, fontWeight:900, textTransform:"uppercase" }}>👑 Royalty Rates List</span>
          <span style={{ color:"#8898aa", fontSize:17, fontWeight:700 }}>{royaltyRates.length} royalty rates in DB</span>
        </div>

        {/* Add new royalty rate form */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_1fr_auto] gap-5 items-end p-6 border-b border-gray-200">
          <div>
            <label style={lbl}>Material</label>
            <select style={{ ...inp, width:"100%" }} value={newRoyaltyMat} onChange={e => setNewRoyaltyMat(e.target.value)}>
              <option value="">-- Select Material --</option>
              {materials.map(m => (
                <option key={m.material_id} value={m.material_id}>{m.material_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={lbl}>Tyres (e.g. 6, 10)</label>
            <input style={{ ...inp, width:"100%" }} type="number" value={newRoyaltyTyres} onChange={e => setNewRoyaltyTyres(e.target.value)} placeholder="10" />
          </div>
          <div>
            <label style={lbl}>Rate per tonne (₹)</label>
            <input style={{ ...inp, width:"100%" }} type="number" step="0.01" value={newRoyaltyRateAmt} onChange={e => setNewRoyaltyRateAmt(e.target.value)} placeholder="300" />
          </div>
          <button onClick={addRoyaltyRateEntry} disabled={addingRoyalty}
            style={{ padding:"14px 28px", borderRadius:12, background: addingRoyalty?"#fca5a5":"#af2830", border:"none", color:"#ffffff", fontSize:17, fontWeight:900, cursor:"pointer", textTransform:"uppercase" }}>
            {addingRoyalty ? "Adding…" : "Add Rate"}
          </button>
        </div>

        {/* Royalty data table */}
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead>
              <tr>
                {[
                  ["ID","left"],
                  ["Material Name","left"],
                  ["Tyres","center"],
                  ["Rate / tonne","center"],
                  ["Actions","right"]
                ].map(([h,a])=>(
                  <th key={h} style={{ padding:"16px 22px", color:"#8898aa", fontSize:15, fontWeight:800, textTransform:"uppercase", letterSpacing:2, textAlign:a as any, background:"#f8f9fa", borderBottom:"1px solid #e9ecef" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {royaltyRates.length === 0 && (
                <tr><td colSpan={5} style={{ padding:48, textAlign:"center", color:"#e9ecef", fontSize:18, fontWeight:700 }}>No royalty rates yet. Add one above.</td></tr>
              )}
              {royaltyRates.map((r, i) => {
                const bg = i%2===0?"#ffffff":"#f8f9fc";
                const materialName = materials.find(m => m.material_id === r.material_id)?.material_name || `Unknown (${r.material_id})`;
                const key = `${r.material_id}_${r.tyre_count}`;
                const isEditing = key in royaltyEdit;
                const isSaving = royaltySaving === key;
                return (
                  <tr key={r.id} style={{ background:bg, borderTop:"1px solid #e9ecef" }}>
                    <td style={{ padding:"18px 22px", color:"#af2830", fontSize:16, fontWeight:900, fontFamily:"monospace" }}>{r.id}</td>
                    <td style={{ padding:"18px 22px", color:"#32325d", fontSize:18, fontWeight:800, textTransform:"uppercase" }}>{materialName}</td>
                    <td style={{ padding:"18px 22px", textAlign:"center", fontSize:18, fontWeight:800, color:"#525f7f" }}>{r.tyre_count}</td>
                    <td style={{ padding:"18px 22px", textAlign:"center" }}>
                      {isEditing ? (
                        <div style={{ display:"flex", gap:6, justifyContent:"center", alignItems:"center" }}>
                          <input
                            type="number" step="0.01"
                            value={royaltyEdit[key]}
                            onChange={e => setRoyaltyEdit(prev => ({ ...prev, [key]: e.target.value }))}
                            style={{ width:100, background:"#ffffff", border:"1px solid #af2830", borderRadius:8, padding:"8px 10px", color:"#32325d", fontSize:16, fontWeight:700, outline:"none", textAlign:"center", fontFamily:"inherit" }}
                            onKeyDown={e => { if (e.key==="Enter") saveRoyaltyRate(r.material_id, r.tyre_count, royaltyEdit[key]); if (e.key==="Escape") setRoyaltyEdit(prev => { const n={...prev}; delete n[key]; return n; }); }}
                            autoFocus
                          />
                          <button onClick={() => saveRoyaltyRate(r.material_id, r.tyre_count, royaltyEdit[key])} disabled={isSaving}
                            style={{ padding:"8px 12px", borderRadius:8, background:"#16a34a", border:"none", color:"#ffffff", fontSize:14, fontWeight:800, cursor:"pointer" }}>
                            {isSaving ? "…" : "✓"}
                          </button>
                          <button onClick={() => setRoyaltyEdit(prev => { const n={...prev}; delete n[key]; return n; })}
                            style={{ padding:"8px 10px", borderRadius:8, background:"#e9ecef", border:"none", color:"#525f7f", fontSize:14, fontWeight:800, cursor:"pointer" }}>
                            ✕
                          </button>
                        </div>
                      ) : (
                        <span onClick={() => setRoyaltyEdit(prev => ({ ...prev, [key]: String(r.rate_per_kg) }))}
                          style={{ cursor:"pointer", color:"#4ade80", fontSize:20, fontWeight:900, fontFamily:"monospace", borderBottom:"1px dashed #4ade80" }}
                          title="Click to edit">
                          ₹ {(r.rate_per_kg).toLocaleString("en-IN")}
                        </span>
                      )}
                    </td>
                    <td style={{ padding:"18px 22px", textAlign:"right" }}>
                      <div style={{ display:"flex", justifyContent:"flex-end", gap:8 }}>
                        {!isEditing && (
                          <button onClick={() => setRoyaltyEdit(prev => ({ ...prev, [key]: String(r.rate_per_kg) }))}
                            style={{ padding:"8px 12px", borderRadius:8, background:"#e9ecef", border:"none", color:"#525f7f", fontSize:14, fontWeight:800, cursor:"pointer" }}>
                            ✏️ Edit
                          </button>
                        )}
                        <button onClick={() => deleteRoyaltyRate(r.id)}
                          style={{ padding:"8px 12px", borderRadius:8, background:"transparent", border:"1px solid #ef4444", color:"#f87171", fontSize:14, fontWeight:800, cursor:"pointer" }}>
                          🗑️
                        </button>
                      </div>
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
