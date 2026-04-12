import { useState, useEffect } from "react";

interface Vehicle {
  vehicle_id: string;
  plate_number: string;
  transporter_name?: string;
  owner_name?: string;
  owner_mobile?: string;
  number_of_tyres?: number;
  created_at?: string;
}

const API = import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`;

const inp = { width:"100%", background:"#ffffff", border:"1px solid #dee2e6", borderRadius:12, padding:"14px 18px", color:"#32325d", fontSize:18, fontWeight:700, outline:"none", fontFamily:"inherit", boxSizing:"border-box" };
const lbl = { display:"block", color:"#8898aa", fontSize:15, fontWeight:800, textTransform:"uppercase", letterSpacing:2, marginBottom:8 };

const EMPTY = { plate_number:"", transporter_name:"", owner_name:"", owner_mobile:"", number_of_tyres:"" };

interface FleetRegistrationProps {
  prefillPlate?: string;
}

export default function FleetRegistration({ prefillPlate }: FleetRegistrationProps) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [transporters, setTransporters] = useState<string[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [form,     setForm]     = useState({ ...EMPTY, plate_number: prefillPlate || "" });

  useEffect(() => {
    if (prefillPlate) setForm(f => ({ ...f, plate_number: prefillPlate }));
  }, [prefillPlate]);
  const [saving,   setSaving]   = useState(false);
  const [search,   setSearch]   = useState("");
  const [toast,    setToast]    = useState<{msg:string;ok:boolean}|null>(null);
  const [editId,   setEditId]   = useState<string|null>(null);
  const [editForm, setEditForm] = useState({ transporter_name:"", owner_name:"", owner_mobile:"", number_of_tyres:"" });

  const startEdit = (v: Vehicle) => {
    setEditId(v.vehicle_id);
    setEditForm({
      transporter_name: v.transporter_name || "",
      owner_name:       v.owner_name       || "",
      owner_mobile:     v.owner_mobile     || "",
      number_of_tyres:  v.number_of_tyres  != null ? String(v.number_of_tyres) : "",
    });
  };

  const saveEdit = async (id: string) => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/vehicles/${id}`, {
        method: "PUT",
        headers: { "ngrok-skip-browser-warning": "69420", "Content-Type": "application/json" },
        body: JSON.stringify({
          transporter_name: editForm.transporter_name.trim() || null,
          owner_name:       editForm.owner_name.trim()       || null,
          owner_mobile:     editForm.owner_mobile.trim()     || null,
          number_of_tyres:  editForm.number_of_tyres ? parseInt(editForm.number_of_tyres) : null,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      setEditId(null);
      showToast("Vehicle updated successfully");
      load();
    } catch (e: any) { showToast(e.message, false); }
    finally { setSaving(false); }
  };

  const showToast = (msg: string, ok=true) => { setToast({msg,ok}); setTimeout(()=>setToast(null), 3000); };

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/vehicles`);
      const d = await res.json(); setVehicles(Array.isArray(d) ? d : []);
      
      const resOwners = await fetch(`${API}/owners`);
      const dOwners = await resOwners.json();
      if (Array.isArray(dOwners)) {
        const uniqueTransporters = Array.from(new Set(dOwners.map(o => o.transporter_name).filter(Boolean).filter(n => n !== "—")));
        setTransporters(uniqueTransporters as string[]);
      }
    } catch { showToast("Failed to load data",false); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleRegister = async () => {
    if (!form.plate_number.trim()) { showToast("Plate number is required",false); return; }
    setSaving(true);
    try {
      const res = await fetch(`${API}/vehicles`, {
        method:"POST",
        headers: { "ngrok-skip-browser-warning": "69420","Content-Type":"application/json"},
        body: JSON.stringify({
          plate_number: form.plate_number.trim().toUpperCase(),
          transporter_name: form.transporter_name.trim() || null,
          owner_name: form.owner_name.trim() || null,
          owner_mobile: form.owner_mobile.trim() || null,
          number_of_tyres: form.number_of_tyres ? parseInt(form.number_of_tyres) : null,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).detail);
      setForm(EMPTY);
      showToast("Vehicle registered successfully");
      load();
    } catch (e: any) { showToast(e.message, false); }
    finally { setSaving(false); }
  };

  const deleteVehicle = async (id: string, plate: string) => {
    if (!confirm(`Remove vehicle "${plate}" from fleet?`)) return;
    try {
      await fetch(`${API}/vehicles/${id}`, {method:"DELETE"});
      showToast(`${plate} removed from fleet`);
      load();
    } catch { showToast("Delete failed",false); }
  };

  const filtered = vehicles.filter(v =>
    v.plate_number.includes(search.toUpperCase()) ||
    (v.owner_name||"").toLowerCase().includes(search.toLowerCase()) ||
    (v.transporter_name||"").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:24 }}>

      {/* Toast */}
      {toast && (
        <div style={{ position:"fixed", top:24, right:24, zIndex:9999, background:toast.ok?"#14532d":"#7f1d1d", border:`1px solid ${toast.ok?"#22c55e":"#ef4444"}`, borderRadius:14, padding:"16px 24px", color:"#ffffff", fontSize:18, fontWeight:700, boxShadow:"0 15px 35px rgba(50,50,93,.1),0 5px 15px rgba(0,0,0,.07)" }}>
          {toast.ok?"✅":"❌"} {toast.msg}
        </div>
      )}

      {/* Header */}
      <div>
        <h1 style={{ color:"#32325d", fontSize:30, fontWeight:900, textTransform:"uppercase", margin:0 }}>Fleet Registration</h1>
        <p style={{ color:"#8898aa", fontSize:16, fontWeight:600, marginTop:6 }}>Register trucks — auto-fills owner details on every transaction</p>
      </div>

      {/* Registration form */}
      <div style={{ background:"#ffffff", borderRadius:18, border:"1px solid #e9ecef", overflow:"hidden", boxShadow:"0 15px 35px rgba(50,50,93,.05),0 5px 15px rgba(0,0,0,.05)" }}>
        <div style={{ padding:"18px 24px", borderBottom:"1px solid #e9ecef", background:"#f6f9fc" }}>
          <span style={{ color:"#af2830", fontSize:20, fontWeight:900, textTransform:"uppercase" }}>🚛 Register New Vehicle</span>
        </div>
        <div style={{ padding:24 }}>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:20, marginBottom:20 }}>

            <div>
              <label style={lbl}>Plate Number <span style={{ color:"#af2830" }}>*</span></label>
              <input style={{ ...inp, letterSpacing:3, textTransform:"uppercase" }} type="text"
                value={form.plate_number} placeholder="GJ 16 XX 0000"
                onChange={e=>setForm({...form, plate_number:e.target.value.toUpperCase()})}
                onFocus={e=>(e.target.style.borderColor="#af2830")} onBlur={e=>(e.target.style.borderColor="#8898aa")} />
            </div>

            <div>
              <label style={lbl}>Transporter / Company</label>
              <select style={inp} value={form.transporter_name}
                onChange={e=>setForm({...form, transporter_name:e.target.value})}
                onFocus={e=>(e.target.style.borderColor="#af2830")} onBlur={e=>(e.target.style.borderColor="#8898aa")}>
                <option value="">Select Transporter</option>
                {transporters.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>

            <div>
              <label style={lbl}>Owner Name</label>
              <input style={inp} type="text" value={form.owner_name} placeholder="Full Name"
                onChange={e=>setForm({...form, owner_name:e.target.value})}
                onFocus={e=>(e.target.style.borderColor="#af2830")} onBlur={e=>(e.target.style.borderColor="#8898aa")} />
            </div>

            <div>
              <label style={lbl}>Owner Mobile</label>
              <input style={inp} type="tel" value={form.owner_mobile} placeholder="+91 98765 43210"
                onChange={e=>setForm({...form, owner_mobile:e.target.value})}
                onFocus={e=>(e.target.style.borderColor="#af2830")} onBlur={e=>(e.target.style.borderColor="#8898aa")} />
            </div>

            <div>
              <label style={lbl}>Number of Tyres</label>
              <input style={inp} type="number" value={form.number_of_tyres} placeholder="10"
                onChange={e=>setForm({...form, number_of_tyres:e.target.value})}
                onFocus={e=>(e.target.style.borderColor="#af2830")} onBlur={e=>(e.target.style.borderColor="#8898aa")} />
            </div>

            <div style={{ display:"flex", alignItems:"flex-end" }}>
              <button onClick={handleRegister} disabled={saving}
                style={{ width:"100%", padding:"14px", borderRadius:12, background:saving?"#3d56c0":"#af2830", border:"none", color:"#f6f9fc", fontSize:18, fontWeight:900, cursor:"pointer", textTransform:"uppercase", opacity:saving?0.7:1 }}>
                {saving ? "Enrolling…" : "✅ Enroll Vehicle"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Fleet table */}
      <div style={{ background:"#ffffff", borderRadius:18, border:"1px solid #e9ecef", overflow:"hidden", boxShadow:"0 15px 35px rgba(50,50,93,.05),0 5px 15px rgba(0,0,0,.05)" }}>
        <div style={{ padding:"18px 24px", borderBottom:"1px solid #e9ecef", display:"flex", alignItems:"center", justifyContent:"space-between", gap:16 }}>
          <div style={{ display:"flex", alignItems:"center", gap:16 }}>
            <span style={{ color:"#32325d", fontSize:22, fontWeight:900, textTransform:"uppercase" }}>Registered Fleet</span>
            <span style={{ background:"#af2830", color:"#f6f9fc", fontSize:16, fontWeight:900, padding:"4px 14px", borderRadius:99 }}>
              {vehicles.length} trucks
            </span>
          </div>
          <input style={{ ...inp, width:280 }} type="text" value={search}
            onChange={e=>setSearch(e.target.value)} placeholder="🔍 Search plate / owner…"
            onFocus={e=>(e.target.style.borderColor="#af2830")} onBlur={e=>(e.target.style.borderColor="#8898aa")} />
        </div>

        {loading ? (
          <div style={{ padding:48, textAlign:"center", color:"#8898aa", fontSize:20, fontWeight:700 }}>Loading fleet…</div>
        ) : (
          <div style={{ overflowX:"auto" }}>
            <table style={{ width:"100%", borderCollapse:"collapse" }}>
              <thead>
                <tr>
                  {[["Plate Number","left"],["Transporter","left"],["Owner","left"],["Mobile","left"],["Tyres","center"],["Registered","center"],["Action","right"]].map(([h,a])=>(
                    <th key={h} style={{ padding:"16px 20px", color:"#8898aa", fontSize:15, fontWeight:800, textTransform:"uppercase", letterSpacing:2, textAlign:a as any, background:"#f8f9fa", borderBottom:"1px solid #e9ecef", whiteSpace:"nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length===0 && (
                  <tr><td colSpan={7} style={{ padding:48, textAlign:"center", color:"#8898aa", fontSize:18, fontWeight:700 }}>No vehicles found.</td></tr>
                )}
                {filtered.map((v, i) => {
                  const bg = i%2===0?"#ffffff":"#f8fafc";
                  return (
                    <tr key={v.vehicle_id} style={{ background:bg, borderTop:"1px solid #e9ecef" }}
                      onMouseEnter={e=>(e.currentTarget.style.background="#eef2ff")}
                      onMouseLeave={e=>(e.currentTarget.style.background=bg)}>

                      <td style={{ padding:"18px 20px", whiteSpace:"nowrap" }}>
                        <span style={{ color:"#af2830", fontSize:21, fontWeight:900, fontFamily:"monospace", textTransform:"uppercase", letterSpacing:2 }}>
                          {v.plate_number}
                        </span>
                      </td>

                      <td style={{ padding:"18px 20px" }}>
                        {editId===v.vehicle_id
                          ? <select style={{ ...inp, width:180 }} value={editForm.transporter_name}
                              onChange={e=>setEditForm({...editForm, transporter_name:e.target.value})}
                              onFocus={f=>(f.target.style.borderColor="#af2830")} onBlur={f=>(f.target.style.borderColor="#dee2e6")}>
                              <option value="">Select Transporter</option>
                              {transporters.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                          : <span style={{ color:"#32325d", fontSize:17, fontWeight:700 }}>{v.transporter_name || "—"}</span>
                        }
                      </td>

                      <td style={{ padding:"18px 20px" }}>
                        {editId===v.vehicle_id
                          ? <input style={{ ...inp, width:160 }} value={editForm.owner_name}
                              onChange={e=>setEditForm({...editForm, owner_name:e.target.value})}
                              onFocus={f=>(f.target.style.borderColor="#af2830")} onBlur={f=>(f.target.style.borderColor="#dee2e6")} />
                          : <span style={{ color:"#525f7f", fontSize:17, fontWeight:700 }}>{v.owner_name || "—"}</span>
                        }
                      </td>

                      <td style={{ padding:"18px 20px", whiteSpace:"nowrap" }}>
                        {editId===v.vehicle_id
                          ? <input style={{ ...inp, width:160 }} value={editForm.owner_mobile}
                              onChange={e=>setEditForm({...editForm, owner_mobile:e.target.value})}
                              onFocus={f=>(f.target.style.borderColor="#af2830")} onBlur={f=>(f.target.style.borderColor="#dee2e6")} />
                          : <span style={{ color:"#8898aa", fontSize:16, fontFamily:"monospace", fontWeight:700 }}>{v.owner_mobile || "—"}</span>
                        }
                      </td>

                      <td style={{ padding:"18px 20px", textAlign:"center" }}>
                        {editId===v.vehicle_id
                          ? <input style={{ ...inp, width:90, textAlign:"center" }} type="number" value={editForm.number_of_tyres}
                              onChange={e=>setEditForm({...editForm, number_of_tyres:e.target.value})}
                              onFocus={f=>(f.target.style.borderColor="#af2830")} onBlur={f=>(f.target.style.borderColor="#dee2e6")} />
                          : <span style={{ color:"#60a5fa", fontSize:19, fontWeight:900, fontFamily:"monospace" }}>{v.number_of_tyres ?? "—"}</span>
                        }
                      </td>

                      <td style={{ padding:"18px 20px", textAlign:"center", whiteSpace:"nowrap" }}>
                        <span style={{ color:"#8898aa", fontSize:15, fontFamily:"monospace" }}>
                          {v.created_at ? new Date(v.created_at).toLocaleDateString("en-IN") : "—"}
                        </span>
                      </td>

                      <td style={{ padding:"18px 20px", textAlign:"right" }}>
                        <div style={{ display:"flex", justifyContent:"flex-end", gap:8 }}>
                          {editId===v.vehicle_id ? (
                            <>
                              <button onClick={()=>saveEdit(v.vehicle_id)} disabled={saving}
                                style={{ padding:"10px 18px", borderRadius:10, background:"#16a34a", border:"none", color:"#ffffff", fontSize:15, fontWeight:800, cursor:"pointer" }}>
                                {saving ? "…" : "✓ Save"}
                              </button>
                              <button onClick={()=>setEditId(null)}
                                style={{ padding:"10px 14px", borderRadius:10, background:"#e9ecef", border:"none", color:"#525f7f", fontSize:15, fontWeight:800, cursor:"pointer" }}>
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button onClick={()=>startEdit(v)}
                                style={{ padding:"10px 16px", borderRadius:10, background:"#e9ecef", border:"none", color:"#525f7f", fontSize:15, fontWeight:800, cursor:"pointer" }}>
                                ✏️ Edit
                              </button>
                              <button onClick={()=>deleteVehicle(v.vehicle_id, v.plate_number)}
                                style={{ padding:"10px 16px", borderRadius:10, background:"transparent", border:"1px solid #ef4444", color:"#f87171", fontSize:15, fontWeight:800, cursor:"pointer" }}>
                                🗑️ Remove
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
    </div>
  );
}
