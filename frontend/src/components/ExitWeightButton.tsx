import React from "react";

type Props = {
  transactionId: number;
  onSuccess: (data: any) => void;
};

export default function ExitWeightButton({ transactionId, onSuccess }: Props) {
  const captureExitWeight = async () => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`}/weighbridge/record?transaction_id=${transactionId}&mode=EXIT`,
        {
          method: "POST",
          headers: { "ngrok-skip-browser-warning": "69420",
            "Content-Type": "application/json",
          },
        }
      );

      const data = await res.json();

      if (!res.ok) {
        alert(data.detail || "Failed to capture exit weight");
        return;
      }

      // We remove the alert for a more professional "Silent" success 
      // since the Slip will pop up immediately anyway.
      console.log("Exit Capture Successful:", data);

      // ✅ Trigger the Slip modal and Dashboard refresh
      onSuccess(data);

    } catch (error) {
      console.error("Connection Error:", error);
      alert("Server error: Check if the backend is running.");
    }
  };

  return (
    <button 
      onClick={captureExitWeight}
      className="bg-green-600 hover:bg-green-700 active:scale-95 text-white text-[10px] font-black py-1.5 px-3 rounded uppercase tracking-wider transition-all shadow-lg border border-green-500 shadow-green-900/20"
    >
      Capture Exit
    </button>
  );
}