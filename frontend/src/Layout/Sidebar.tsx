import { useState, useEffect } from "react";

interface SidebarProps {
  activePage: string;
  setActivePage: (page: string) => void;
  userRole: "admin" | "operator" | "client";
  isOpen: boolean;
  onClose: () => void;
}

const NAV_ITEMS = [
  { id:"dashboard", label:"Live Monitor",    icon:"📡", roles:["admin","operator"],          bg:"#af2830", color:"#ffffff" },
  { id:"manual",    label:"Manual Entry",    icon:"⌨️",  roles:["admin","operator"],          bg:"#af2830", color:"#ffffff" },
  { id:"rates",     label:"Material Rates",       icon:"💰", roles:["admin"],                              bg:"#af2830", color:"#ffffff" },
  { id:"fleet",     label:"Fleet Register",       icon:"🚛", roles:["admin","operator"],                   bg:"#af2830", color:"#ffffff" },
  { id:"reports",   label:"Report Center",        icon:"📊", roles:["admin","operator","client"],          bg:"#af2830", color:"#ffffff" },
  { id:"pending",   label:"Pending Payments",     icon:"💸", roles:["admin","operator"],                   bg:"#af2830", color:"#ffffff" },
  { id:"history",   label:"Vehicle History",      icon:"🔍", roles:["admin","operator"],                   bg:"#af2830", color:"#ffffff" },
  { id:"users",     label:"New User Registration",icon:"👥", roles:["admin","operator"],                   bg:"#af2830", color:"#ffffff" },
];

export default function Sidebar({ activePage, setActivePage, userRole, isOpen, onClose }: SidebarProps) {
  const visible = NAV_ITEMS.filter(i => i.roles.includes(userRole));
  const [clock, setClock] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          style={{ position:"fixed", inset:0, zIndex:998, background:"rgba(0,0,0,0.75)" }}
        />
      )}

      {/* Drawer */}
      <div style={{
        position:"fixed", top:0, left:0, zIndex:999,
        width:300, height:"100vh",
        background:"#ffffff", borderRight:"1px solid #e9ecef",
        boxShadow:"0 0 2rem 0 rgba(136,152,170,.15)",
        display:"flex", flexDirection:"column",
        transform: isOpen ? "translateX(0)" : "translateX(-100%)",
        transition:"transform 0.22s ease",
      }}>

        {/* Header */}
        <div style={{ padding:"20px 22px", borderBottom:"1px solid #e9ecef", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <div>
            <div style={{ color:"#af2830", fontSize:20, fontWeight:900, textTransform:"uppercase", letterSpacing:1 }}>
              Ramnath Mining
            </div>
            <div style={{ color:"#8898aa", fontSize:13, fontWeight:700, textTransform:"uppercase", letterSpacing:2, marginTop:4 }}>
              Gate Control
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ width:40, height:40, borderRadius:10, background:"#f8f9fa", border:"none", color:"#525f7f", fontSize:18, fontWeight:900, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}
          >
            ✕
          </button>
        </div>

        {/* Role Badge */}
        <div style={{ padding:"14px 22px", borderBottom:"1px solid #e9ecef" }}>
          <div style={{ background:"#f6f9fc", borderRadius:12, padding:"12px 16px", border:"1px solid #e9ecef" }}>
            <div style={{ color:"#8898aa", fontSize:13, fontWeight:900, letterSpacing:2, marginBottom:6, fontFamily:"monospace" }}>
              🕐 {clock.toLocaleTimeString('en-IN', {hour:'2-digit', minute:'2-digit', second:'2-digit'})}
            </div>
            <div style={{ color:"#8898aa", fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:3, marginBottom:4 }}>
              Access Level
            </div>
            <div style={{ color:"#32325d", fontSize:16, fontWeight:900, textTransform:"uppercase" }}>
              {userRole}
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex:1, padding:"12px 12px", display:"flex", flexDirection:"column", gap:6, overflowY:"auto" }}>
          {visible.map(item => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setActivePage(item.id); onClose(); }}
                style={{
                  display:"flex", alignItems:"center", gap:14,
                  padding:"14px 18px", borderRadius:12, border:"none",
                  cursor:"pointer", width:"100%", textAlign:"left",
                  background: active ? item.bg : "transparent",
                  color: active ? item.color : "#525f7f",
                  fontSize:16, fontWeight:800,
                  textTransform:"uppercase", letterSpacing:1,
                  transition:"background 0.15s",
                }}
                onMouseEnter={e => { if (!active) e.currentTarget.style.background = "#f6f9fc"; }}
                onMouseLeave={e => { if (!active) e.currentTarget.style.background = "transparent"; }}
              >
                <span style={{ fontSize:20 }}>{item.icon}</span>
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Logout */}
        <div style={{ padding:"12px 12px 22px", borderTop:"1px solid #e9ecef" }}>
          <button
            onClick={() => { localStorage.removeItem("mining_session"); window.location.reload(); }}
            style={{ display:"flex", alignItems:"center", gap:14, padding:"14px 18px", borderRadius:12, border:"none", cursor:"pointer", width:"100%", background:"transparent", color:"#f5365c", fontSize:16, fontWeight:800, textTransform:"uppercase", letterSpacing:1 }}
            onMouseEnter={e => { e.currentTarget.style.background="#fff1f3"; e.currentTarget.style.color="#f5365c"; }}
            onMouseLeave={e => { e.currentTarget.style.background="transparent"; e.currentTarget.style.color="#f5365c"; }}
          >
            <span style={{ fontSize:20 }}>🔌</span>Exit System
          </button>
        </div>
      </div>
    </>
  );
}
