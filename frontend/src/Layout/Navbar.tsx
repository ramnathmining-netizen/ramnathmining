interface NavbarProps {
  username: string;
  onMenuClick?: () => void; // optional, kept for compatibility
  onLogout?: () => void;
}

export default function Navbar({ username, onMenuClick, onLogout }: NavbarProps) {
  return (
    <div className="px-4 sm:px-6" style={{
      height: 56,
      background: "#ffffff",
      borderBottom: "1px solid #e9ecef",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      flexShrink: 0,
    }}>
      {/* Hamburger */}
      <button onClick={onMenuClick} style={{ display:"flex", flexDirection:"column", justifyContent:"center", alignItems:"center", gap:5, width:40, height:40, background:"#f8f9fa", border:"1px solid #dee2e6", borderRadius:8, cursor:"pointer", flexShrink:0 }}>
        <span style={{ display:"block", width:18, height:2, background:"#af2830", borderRadius:2 }} />
        <span style={{ display:"block", width:18, height:2, background:"#af2830", borderRadius:2 }} />
        <span style={{ display:"block", width:12, height:2, background:"#af2830", borderRadius:2 }} />
      </button>

      {/* Brand */}
      <span className="hidden sm:inline" style={{ color: "#af2830", fontWeight: 900, fontSize: 15, textTransform: "uppercase", letterSpacing: 3 }}>
        Ramnath Mining — Gate Control
      </span>
      <span className="inline sm:hidden" style={{ color: "#af2830", fontWeight: 900, fontSize: 15, textTransform: "uppercase", letterSpacing: 2 }}>
        Ramnath
      </span>

      {/* User badge */}
      <div style={{
        background: "#f8f9fa", border: "1px solid #dee2e6", borderRadius: 10,
        padding: "6px 16px", display: "flex", alignItems: "center", gap: 8,
      }}>
        <span style={{ fontSize: 16 }}>👤</span>
        <span style={{ color: "#525f7f", fontWeight: 700, fontSize: 14, textTransform: "uppercase", letterSpacing: 1 }}>
          {username}
        </span>
        {onLogout && (
          <button onClick={onLogout} style={{ background:"transparent", border:"none", marginLeft:8, cursor:"pointer", fontSize:14, color:"#af2830", fontWeight:900, textTransform:"uppercase" }}>
            Logout
          </button>
        )}
      </div>
    </div>
  );
}
