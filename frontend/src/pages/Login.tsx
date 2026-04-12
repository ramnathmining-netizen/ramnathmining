import React, { useState } from "react";
import { supabase } from "../api/supabaseClient";

interface LoginProps {
  onLogin: (userData: { username: string; role: 'admin' | 'local' | 'client' | 'operator'; transporter_name?: string }) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
  const isHardwareEnabled = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

      if (!isHardwareEnabled) {
        // Serverless (Vercel) Mode - Query Supabase directly
        const { data, error: sbError } = await supabase.from('users').select('*, roles(role_name)').eq('username', username).single();
        if (sbError || !data || data.password_hash !== password) {
            setError("INVALID CREDENTIALS");
            setIsLoading(false);
            return;
        }
        onLogin({
            username: data.username,
            role: data.roles?.role_name || 'admin',
            transporter_name: data.transporter_name
        });
        return;
      }

      // Local Hardware Mode - Query Python Backend
      const response = await fetch(`${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}/auth/login`, {
        method: "POST",
        headers: { "ngrok-skip-browser-warning": "69420", "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      if (response.ok) { onLogin(data); }
      else { setError(data.detail || "INVALID CREDENTIALS"); }
    } catch (err: any) {
      const mode = isHardwareEnabled ? "LOCAL_MODE" : "CLOUD_MODE";
      setError(`FATAL ERROR [${mode}]: ${err.message || String(err)}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
      zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center',
      pointerEvents: 'all',
      background: 'linear-gradient(135deg, #1a237e 0%, #283593 40%, #1565c0 100%)',
    }}>
      {/* Decorative blobs */}
      <div style={{ position:'absolute', top:-80, right:-80, width:320, height:320, borderRadius:'50%', background:'rgba(255,255,255,0.05)', pointerEvents:'none' }} />
      <div style={{ position:'absolute', bottom:-100, left:-60, width:400, height:400, borderRadius:'50%', background:'rgba(255,255,255,0.04)', pointerEvents:'none' }} />

      <div className="w-[92%] max-w-[460px] bg-white rounded-[20px] p-8 sm:p-12 relative pointer-events-auto" style={{
        boxShadow: '0 50px 100px rgba(50,50,93,.25), 0 30px 60px rgba(0,0,0,.3)',
      }}>
        {/* Logo / brand */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 64, height: 64, borderRadius: 16,
            background: 'linear-gradient(135deg, #af2830, #825ee4)',
            boxShadow: '0 4px 15px rgba(94,114,228,.4)',
            marginBottom: 20,
          }}>
            <span style={{ fontSize: 28 }}>⚙️</span>
          </div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#32325d', letterSpacing: 1 }}>
            RAMNATH MINING
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: '#8898aa', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 2 }}>
            Gate Control Terminal
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Username */}
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#525f7f', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
              Gate Control ID
            </label>
            <input
              type="text"
              required
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={isLoading}
              placeholder="Enter username"
              style={{
                width: '100%', boxSizing: 'border-box',
                background: '#ffffff',
                border: '1px solid #dee2e6',
                borderRadius: 10,
                padding: '14px 18px',
                fontSize: 16, fontWeight: 600, color: '#32325d',
                outline: 'none',
                transition: 'border-color 0.2s, box-shadow 0.2s',
                pointerEvents: 'auto', cursor: 'text',
              }}
              onFocus={e => { e.target.style.borderColor = '#af2830'; e.target.style.boxShadow = '0 0 0 3px rgba(94,114,228,.15)'; }}
              onBlur={e => { e.target.style.borderColor = '#dee2e6'; e.target.style.boxShadow = 'none'; }}
            />
          </div>

          {/* Password */}
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#525f7f', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
              Access Key
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                placeholder="••••••••"
                style={{
                  width: '100%', boxSizing: 'border-box',
                  background: '#ffffff',
                  border: '1px solid #dee2e6',
                  borderRadius: 10,
                  padding: '14px 46px 14px 18px',
                  fontSize: 16, fontWeight: 600, color: '#32325d',
                  outline: 'none',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  pointerEvents: 'auto', cursor: 'text',
                }}
                onFocus={e => { e.target.style.borderColor = '#af2830'; e.target.style.boxShadow = '0 0 0 3px rgba(94,114,228,.15)'; }}
                onBlur={e => { e.target.style.borderColor = '#dee2e6'; e.target.style.boxShadow = 'none'; }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', padding: 0, margin: 0,
                  cursor: 'pointer', outline: 'none', color: '#8898aa', fontSize: 18,
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}
                tabIndex={-1}
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>
          </div>

          {error && (
            <div style={{ background: '#fff5f5', border: '1px solid #fed7d7', borderRadius: 10, padding: '12px 16px' }}>
              <p style={{ margin: 0, color: '#f5365c', fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            style={{
              width: '100%',
              padding: '16px',
              borderRadius: 10,
              border: 'none',
              background: 'linear-gradient(135deg, #af2830, #825ee4)',
              color: '#ffffff',
              fontSize: 15,
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: 2,
              cursor: isLoading ? 'not-allowed' : 'pointer',
              opacity: isLoading ? 0.7 : 1,
              boxShadow: '0 4px 15px rgba(94,114,228,.4)',
              transition: 'all 0.2s',
              pointerEvents: 'auto',
            }}
            onMouseEnter={e => { if (!isLoading) (e.target as HTMLButtonElement).style.boxShadow = '0 7px 20px rgba(94,114,228,.5)'; }}
            onMouseLeave={e => { (e.target as HTMLButtonElement).style.boxShadow = '0 4px 15px rgba(94,114,228,.4)'; }}
          >
            {isLoading ? "VERIFYING..." : "AUTHORIZE ACCESS"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;
