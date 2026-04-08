import React, { useEffect } from "react";

interface SlipProps {
  data: {
    transaction_id: number;
    vehicle_number?: string;
    vehicle_name?: string;
    material_name: string;
    entry_time: string;
    exit_time: string;
    entry_weight: number;
    exit_weight: number;
    net_weight: number;
  } | null;
}

const Slip: React.FC<SlipProps> = ({ data }) => {
  useEffect(() => {
    if (data) {
      const timer = setTimeout(() => {
        window.print();
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [data]);

  if (!data) return null;

  const vehicleDisp = data.vehicle_number || data.vehicle_name || "N/A";

  return (
    <div className="receipt-modal">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .receipt-container, .receipt-container * { visibility: visible; }
          .receipt-container { 
            position: absolute; 
            left: 0; 
            top: 0; 
            width: 100%;
            border: none !important;
          }
          .no-print { display: none; }
        }
        .receipt-container {
          width: 400px;
          padding: 20px;
          border: 1px solid #000;
          font-family: 'Courier New', Courier, monospace;
          background: #fff;
          color: #000;
          margin: 0 auto;
        }
        .text-center { text-align: center; }
        .row { display: flex; justify-content: space-between; margin: 5px 0; }
        .dashed-line { border-top: 1px dashed #000; margin: 10px 0; }
      `}</style>

      <div className="receipt-container">
        <h2 className="text-center" style={{ margin: 0 }}>RAMNATH ENTERPRISE</h2>
        <p className="text-center" style={{ fontSize: "12px", margin: "5px 0" }}>
          SURVEY NO 67 AND 68 VILLAGE RASUPURA<br />
          TA. VADODARA DI. VADODARA
        </p>

        <div className="dashed-line" />

        <div className="row">
          <span>RST NO :</span>
          <span style={{ fontSize: "20px", fontWeight: "bold" }}>{data.transaction_id}</span>
        </div>
        <div className="row">
          <span>VEHICLE NO :</span>
          <span>{vehicleDisp}</span>
        </div>
        <div className="row">
          <span>MATERIAL :</span>
          <span>{data.material_name}</span>
        </div>

        <div className="dashed-line" />

        {/* Weight Section matches the image layout */}
        <div className="row">
          <span>GROSS Wt:</span>
          <span>{data.exit_weight} tonne</span>
          <span>Date: {data.exit_time.split(' ')[0]}</span>
        </div>
        <div className="row">
          <span style={{ visibility: 'hidden' }}>TARE Wt:</span>
          <span style={{ visibility: 'hidden' }}>00000 tonne</span>
          <span>Time: {data.exit_time.split(' ')[1]}</span>
        </div>

        <div className="row">
          <span>TARE Wt:</span>
          <span>{data.entry_weight} tonne</span>
          <span>Date: {data.entry_time.split(' ')[0]}</span>
        </div>
        <div className="row">
          <span style={{ visibility: 'hidden' }}>TARE Wt:</span>
          <span style={{ visibility: 'hidden' }}>00000 tonne</span>
          <span>Time: {data.entry_time.split(' ')[1]}</span>
        </div>

        <div className="dashed-line" />

        <div className="row" style={{ fontSize: "22px", fontWeight: "bold" }}>
          <span>NET Wt :</span>
          <span>{data.net_weight} tonne</span>
        </div>

        <div className="dashed-line" />

        <div style={{ marginTop: "40px", display: "flex", justifyContent: "space-between" }}>
          <div style={{ borderTop: "1px solid #000", width: "150px", textAlign: "center", fontSize: "10px" }}>
            DRIVER SIGNATURE
          </div>
          <div style={{ borderTop: "1px solid #000", width: "150px", textAlign: "center", fontSize: "10px" }}>
            OPERATOR'S SIGNATURE
          </div>
        </div>

        <p className="text-center" style={{ marginTop: "20px", fontSize: "12px" }}>
          THANK YOU <br /> WELCOME
        </p>
      </div>
    </div>
  );
};

export default Slip;