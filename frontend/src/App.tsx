import { useState } from "react";
import Login             from "./pages/Login";
import Navbar            from "./Layout/Navbar";
import Sidebar           from "./Layout/Sidebar";
import Dashboard         from "./pages/Dashboard";
import ManualEntry       from "./pages/ManualEntry";
import RateManager       from "./pages/RateManager";
import FleetRegistration from "./pages/FleetRegistration";
import Reports           from "./pages/reports";
import History           from "./pages/History";
import UserManagement    from "./pages/UserManagement";
import Receipt           from "./pages/Receipt";
import WeightReceipt     from "./pages/WeightReceipt";
import PendingPayments   from "./pages/PendingPayments";

interface User {
  username:         string;
  role:             'admin' | 'local' | 'client' | 'operator';
  transporter_name?: string;
}

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const s = localStorage.getItem("mining_session");
    if (s) {
      try { return JSON.parse(s); } catch {}
    }
    return null;
  });

  const [activePage,   setActivePage]   = useState(() => {
    const s = localStorage.getItem("mining_session");
    if (s) {
      try {
        const u = JSON.parse(s);
        if (u.role === "client") return "reports";
      } catch {}
    }
    return "dashboard";
  });
  const [slipData,     setSlipData]     = useState<any>(null);
  const [sidebarOpen,  setSidebarOpen]  = useState(false);
  const [prefillPlate, setPrefillPlate] = useState<string | undefined>(undefined);

  const handleLogin = (userData: User) => {
    localStorage.setItem("mining_session", JSON.stringify(userData));
    setUser(userData);
    // Land each role on their home page
    if (userData.role === "client")   setActivePage("reports");
    if (userData.role === "local")    setActivePage("dashboard");
    if (userData.role === "admin")    setActivePage("dashboard");
    if (userData.role === "operator") setActivePage("dashboard");
  };

  if (!user) return <Login onLogin={handleLogin} />;

  const role       = user.role;
  const isAdmin    = role === "admin";
  const isLocal    = role === "local";
  const isClient   = role === "client";
  const isOperator = role === "operator";
  const is = (page: string) => activePage === page;

  return (
    <div className="flex h-screen w-screen bg-white text-gray-800 overflow-hidden">

      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        userRole={role}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar username={user.username} onMenuClick={() => setSidebarOpen(true)} onLogout={() => {
          localStorage.removeItem("mining_session");
          setUser(null);
        }} />

        <main className="flex-1 overflow-y-auto p-4 md:p-10 bg-gray-50 custom-scrollbar">

          {/* ── ADMIN (Online) ── */}
          {is("dashboard")  && isAdmin    && <Dashboard setSlipData={setSlipData} userRole={role} onViewPending={() => setActivePage("pending")} />}
          {is("pending")    && isAdmin    && <PendingPayments />}
          {is("manual")     && isAdmin    && <ManualEntry />}
          {is("fleet")      && isAdmin    && <FleetRegistration prefillPlate={prefillPlate} />}
          {is("rates")      && isAdmin    && <RateManager />}
          {is("reports")    && isAdmin    && <Reports setSlipData={setSlipData} />}
          {is("history")    && isAdmin    && <History />}
          {is("users")      && isAdmin    && <UserManagement />}

          {/* ── LOCAL (Offline - Full Functionality) ── */}
          {is("dashboard")  && isLocal    && <Dashboard setSlipData={setSlipData} userRole={role} onRegisterPlate={(plate) => { setPrefillPlate(plate); setActivePage("fleet"); }} onViewPending={() => setActivePage("pending")} />}
          {is("pending")    && isLocal    && <PendingPayments />}
          {is("manual")     && isLocal    && <ManualEntry />}
          {is("fleet")      && isLocal    && <FleetRegistration prefillPlate={prefillPlate} />}
          {is("rates")      && isLocal    && <RateManager />}
          {is("reports")    && isLocal    && <Reports setSlipData={setSlipData} />}
          {is("history")    && isLocal    && <History />}
          {is("users")      && isLocal    && <UserManagement />}

          {/* ── OPERATOR (Online - No Rates) ── */}
          {is("dashboard")  && isOperator && <Dashboard setSlipData={setSlipData} userRole={role} onViewPending={() => setActivePage("pending")} />}
          {is("pending")    && isOperator && <PendingPayments />}
          {is("reports")    && isOperator && <Reports setSlipData={setSlipData} />}
          {is("history")    && isOperator && <History />}
          {is("users")      && isOperator && <UserManagement />}

          {/* ── CLIENT — reports filtered to their transporter only ── */}
          {is("reports")    && isClient   && (
            <Reports transporterFilter={user.transporter_name} setSlipData={setSlipData} />
          )}

        </main>
      </div>

      {slipData && (
        slipData.is_registered === false || slipData.truck_type === "NOT REGISTERED" 
          ? <WeightReceipt slipData={slipData} onClose={() => setSlipData(null)} />
          : <Receipt slipData={slipData} onClose={() => setSlipData(null)} />
      )}
    </div>
  );
}
