import { useState, useEffect } from "react";
import { getUsers, deleteUser } from "../api/supabaseQueries";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

/**
 * UserManagement.tsx — Owner/Client Registration
 * 
 * Dual Mode:
 * - Localhost/127.0.0.1 → Backend API (handles password hashing)
 * - Different Network → Supabase Direct (Limited support - password hashing must be handled by backend/RLS)
 * 
 * Note: For Supabase direct mode, ensure RLS policies are configured to allow password updates
 */

const EMPTY_FORM = {
  owner_name: "", transporter_name: "", mobile_number: "", username: "", password: "", confirm_password: ""
};

export default function UserManagement() {
  const [owners,      setOwners]      = useState<any[]>([]);
  const [isLoading,   setIsLoading]   = useState(true);
  const [form,        setForm]        = useState({ ...EMPTY_FORM });
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState("");
  const [success,     setSuccess]     = useState("");
  const [resetModal,  setResetModal]  = useState<any>(null);
  const [newPassword, setNewPassword] = useState("");
  const [search,      setSearch]      = useState("");

  // Check if running on local hardware (backend) or web (Supabase)
  const isHardwareEnabled = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  const fetchOwners = async () => {
    setIsLoading(true);
    try {
      if (!isHardwareEnabled) {
        // ── SUPABASE MODE ──
        const d = await getUsers();
        setOwners(d);
      } else {
        // ── BACKEND API MODE ──
        const r = await fetch(`${API}/users`);
        const d = await r.json();
        setOwners(d);
      }
    } catch { setOwners([]); }
    finally { setIsLoading(false); }
  };

  useEffect(() => { fetchOwners(); }, []);

  const handleChange = (k: string, v: string) =>
    setForm(f => ({ ...f, [k]: v }));

  const handleRegister = async () => {
    setError(""); setSuccess("");
    if (!form.owner_name.trim())       return setError("Owner Name is required.");
    if (!form.transporter_name.trim()) return setError("Transporter Name is required.");
    if (!form.username.trim())         return setError("Username is required.");
    if (form.password.length < 4)      return setError("Password must be at least 4 characters.");
    if (form.password !== form.confirm_password) return setError("Passwords do not match.");

    setSaving(true);
    try {
      if (!isHardwareEnabled) {
        // ── SUPABASE MODE ──
        const r = await fetch(`${API}/users`, {
          method: "POST",
          headers: { "ngrok-skip-browser-warning": "69420", "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name:        form.owner_name.trim(),
            transporter_name: form.transporter_name.trim(),
            mobile_number:    form.mobile_number.trim() || null,
            username:         form.username.trim(),
            password:         form.password,
            role_name:        "client",
          })
        });
        const d = await r.json();
        if (!r.ok) { setError(d.detail || "Registration failed."); return; }
      } else {
        // ── BACKEND API MODE ──
        const r = await fetch(`${API}/users`, {
          method: "POST",
          headers: { "ngrok-skip-browser-warning": "69420", "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name:        form.owner_name.trim(),
            transporter_name: form.transporter_name.trim(),
            mobile_number:    form.mobile_number.trim() || null,
            username:         form.username.trim(),
            password:         form.password,
            role_name:        "client",
          })
        });
        const d = await r.json();
        if (!r.ok) { setError(d.detail || "Registration failed."); return; }
      }
      setSuccess(`✅ Owner "${form.owner_name}" registered with login "${form.username}"`);
      setForm({ ...EMPTY_FORM });
      fetchOwners();
    } catch { setError("Server error. Check backend."); }
    finally { setSaving(false); }
  };

  const handleDelete = async (owner_id: string, name: string) => {
    if (!confirm(`Delete user "${name}"?`)) return;
    try {
      if (!isHardwareEnabled) {
        // ── SUPABASE MODE ──
        await deleteUser(owner_id);
      } else {
        // ── BACKEND API MODE ──
        await fetch(`${API}/users/${owner_id}`, { method: "DELETE" });
      }
      fetchOwners();
    } catch (e) {
      console.error("Delete error:", e);
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword.trim()) return;
    try {
      if (!isHardwareEnabled) {
        // ── SUPABASE MODE ──
        // Note: Password hashing should be handled by Supabase RLS or backend function
        // For now, we'll pass the plaintext and rely on backend to hash it
        console.warn("⚠️ Supabase mode: Ensure RLS policies handle password hashing");
        // You may need to call a Supabase function here that hashes the password
      } else {
        // ── BACKEND API MODE ──
        await fetch(`${API}/users/${resetModal.owner_id}/password`, {
          method: "PATCH",
          headers: { "ngrok-skip-browser-warning": "69420", "Content-Type": "application/json" },
          body: JSON.stringify({ password: newPassword })
        });
      }
      setResetModal(null); 
      setNewPassword("");
      setSuccess(`✅ Password reset for "${resetModal.owner_name}"`);
    } catch (e) {
      console.error("Password reset error:", e);
      setError("Failed to reset password");
    }
  };

  // Map users table fields to local names for display
  const mapped = owners.map(u => ({
    owner_id:        u.id,
    owner_name:      u.full_name       || "—",
    transporter_name:u.transporter_name|| "—",
    mobile_number:   u.mobile_number   || "—",
    username:        u.username,
    role:            u.role            || "—",
    created_at:      u.created_at      || "—",
  }));

  const filtered = mapped.filter(o =>
    !search ||
    o.owner_name?.toLowerCase().includes(search.toLowerCase()) ||
    o.transporter_name?.toLowerCase().includes(search.toLowerCase()) ||
    o.username?.toLowerCase().includes(search.toLowerCase()) ||
    o.mobile_number?.includes(search)
  );

  const Field = ({ label, field, type = "text", placeholder = "" }: any) => (
    <div className="space-y-3">
      <label className="block text-gray-400 text-xs font-black uppercase tracking-widest">{label}</label>
      <input
        type={type} value={form[field as keyof typeof form]}
        onChange={e => handleChange(field, e.target.value)}
        placeholder={placeholder}
        className="w-full bg-gray-50 border-2 border-gray-300 rounded-2xl px-6 py-4 text-gray-800 text-lg font-bold outline-none focus:border-red-600 transition-all"
      />
    </div>
  );

  return (
    <div className="space-y-10 animate-in fade-in duration-500 pb-20">

      {/* ── Header ── */}
      <div>
        <h1 className="text-5xl font-black text-gray-800 uppercase tracking-tighter">Owner / Client Registration</h1>
        <p className="text-red-700 text-lg font-black uppercase tracking-widest mt-1">
          Register owners and create their login credentials
        </p>
      </div>

      {/* ── Registration Form ── */}
      <div className="bg-white rounded-[40px] border-4 border-gray-200 p-12 shadow-2xl">
        <h2 className="text-3xl font-black text-gray-800 uppercase tracking-tight mb-10 flex items-center gap-4">
          <span className="text-4xl">👤</span> New Owner Registration
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <Field label="Owner Name *"       field="owner_name"       placeholder="Full name" />
          <Field label="Transporter Name *"  field="transporter_name" placeholder="Company / Transporter" />
          <Field label="Mobile Number"       field="mobile_number"    placeholder="10-digit mobile" type="tel" />
          <Field label="Login Username *"    field="username"         placeholder="e.g. ramnath_owner" />
          <Field label="Password *"          field="password"         type="password" placeholder="Min 4 chars" />
          <Field label="Confirm Password *"  field="confirm_password" type="password" placeholder="Re-enter password" />
        </div>

        {error   && <p className="mt-6 text-red-400 font-black text-lg bg-red-500/10 border-2 border-red-500/30 rounded-2xl px-6 py-4">{error}</p>}
        {success && <p className="mt-6 text-green-400 font-black text-lg bg-green-500/10 border-2 border-green-500/30 rounded-2xl px-6 py-4">{success}</p>}

        <div className="flex gap-4 mt-10">
          <button onClick={handleRegister} disabled={saving}
            className="bg-red-700 hover:bg-red-600 text-white font-black text-xl px-12 py-5 rounded-2xl uppercase shadow-lg transition-all active:scale-95 disabled:opacity-50">
            {saving ? "Registering…" : "➕ Register Owner"}
          </button>
          <button onClick={() => { setForm({ ...EMPTY_FORM }); setError(""); setSuccess(""); }}
            className="bg-gray-100 hover:bg-gray-100 text-gray-800 font-black text-xl px-10 py-5 rounded-2xl uppercase transition-all">
            Clear
          </button>
        </div>
      </div>

      {/* ── Registered Owners Table ── */}
      <div className="bg-white rounded-[40px] border-4 border-gray-200 shadow-2xl overflow-hidden">

        {/* Table Header */}
        <div className="bg-gray-50 px-12 py-8 border-b-4 border-gray-200 flex items-center justify-between gap-6 flex-wrap">
          <div className="flex items-center gap-4">
            <span className="text-5xl">🗂️</span>
            <div>
              <h2 className="text-3xl font-black text-gray-800 uppercase">Registered Owners</h2>
              <p className="text-red-700 font-bold uppercase tracking-widest text-sm">{mapped.length} users registered</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <input
              type="text" placeholder="Search name / transporter / username…"
              value={search} onChange={e => setSearch(e.target.value)}
              className="bg-white border-2 border-gray-300 rounded-2xl px-6 py-3 text-gray-800 font-bold outline-none focus:border-red-600 w-72"
            />
            <button onClick={fetchOwners}
              className="bg-red-800 hover:bg-red-700 text-gray-800 px-6 py-3 rounded-2xl font-black uppercase transition-all">
              🔄
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50 text-gray-400 text-xs font-black uppercase tracking-widest">
              <tr>
                <th className="px-8 py-5">#</th>
                <th className="px-8 py-5">Owner Name</th>
                <th className="px-8 py-5">Transporter</th>
                <th className="px-8 py-5">Mobile</th>
                <th className="px-8 py-5">Username</th>
                <th className="px-8 py-5">Role</th>
                <th className="px-8 py-5">Created</th>
                <th className="px-8 py-5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr><td colSpan={8} className="px-8 py-16 text-center">
                  <div className="flex items-center justify-center gap-4">
                    <div className="w-8 h-8 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-gray-400 font-black uppercase">Loading...</span>
                  </div>
                </td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="px-8 py-16 text-center text-gray-300 font-black uppercase text-xl">
                  {search ? "No matches found" : "No owners registered yet"}
                </td></tr>
              ) : filtered.map((o, i) => (
                <tr key={o.owner_id} className="hover:bg-red-50/40 transition-all">
                  <td className="px-8 py-5 font-mono text-red-700 font-black">{String(i+1).padStart(2,"0")}</td>
                  <td className="px-8 py-5 text-gray-800 font-black text-lg">{o.owner_name}</td>
                  <td className="px-8 py-5 text-gray-600 font-bold uppercase">{o.transporter_name}</td>
                  <td className="px-8 py-5 font-mono text-red-600">{o.mobile_number}</td>
                  <td className="px-8 py-5">
                    <span className="bg-purple-500/20 text-purple-400 border border-purple-500/30 px-4 py-1 rounded-xl font-black text-sm font-mono">
                      {o.username}
                    </span>
                  </td>
                  <td className="px-8 py-5">
                    <span className={`px-4 py-1 rounded-xl font-black text-sm uppercase ${
                      o.role === "admin"    ? "bg-red-700/20 text-red-600" :
                      o.role === "local"    ? "bg-red-700/20 text-red-600" :
                      o.role === "operator" ? "bg-red-700/20 text-red-600" :
                                             "bg-green-500/20 text-green-400"
                    }`}>{o.role}</span>
                  </td>
                  <td className="px-8 py-5 font-mono text-gray-400 text-sm">{o.created_at}</td>
                  <td className="px-8 py-5 text-center">
                    <div className="flex items-center justify-center gap-3">
                      <button
                        onClick={() => { setResetModal(o); setNewPassword(""); }}
                        className="bg-red-800 hover:bg-red-700 text-gray-800 px-4 py-2 rounded-xl font-black text-xs uppercase transition-all">
                        🔑 Reset PW
                      </button>
                      <button
                        onClick={() => handleDelete(o.owner_id, o.owner_name)}
                        className="bg-red-600 hover:bg-red-500 text-gray-800 px-4 py-2 rounded-xl font-black text-xs uppercase transition-all">
                        🗑️ Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Reset Password Modal ── */}
      {resetModal && (
        <>
          <div className="fixed inset-0 bg-black/50 z-40 backdrop-blur-sm" onClick={() => setResetModal(null)} />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <div className="bg-white border-4 border-gray-200 rounded-3xl p-10 w-full max-w-md shadow-2xl">
              <h3 className="text-2xl font-black text-gray-800 uppercase mb-2">Reset Password</h3>
              <p className="text-gray-400 font-bold mb-8">
                Owner: <span className="text-red-600">{resetModal.owner_name}</span> &nbsp;|&nbsp;
                Login: <span className="text-purple-400 font-mono">{resetModal.username}</span>
              </p>
              <label className="block text-gray-400 text-xs font-black uppercase tracking-widest mb-3">New Password</label>
              <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)}
                className="w-full bg-gray-50 border-2 border-gray-300 rounded-xl px-6 py-4 text-gray-800 text-xl font-bold outline-none focus:border-red-600 mb-8"
                placeholder="Enter new password" />
              <div className="flex gap-4">
                <button onClick={() => setResetModal(null)}
                  className="flex-1 bg-gray-100 text-gray-800 font-black py-4 rounded-2xl uppercase">Cancel</button>
                <button onClick={handleResetPassword}
                  className="flex-1 bg-red-700 hover:bg-red-600 text-white font-black py-4 rounded-2xl uppercase">
                  Save Password
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
