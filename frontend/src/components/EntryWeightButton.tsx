import React from "react";

type Props = {
  transactionId: number;
  onSuccess?: () => void;
};

export default function EntryWeightButton({ transactionId, onSuccess }: Props) {
  const captureEntryWeight = async () => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`}/weighbridge/record?transaction_id=${transactionId}&mode=ENTRY`,
        {
          method: "POST",
          headers: { "ngrok-skip-browser-warning": "69420",
            "Content-Type": "application/json",
          },
        }
      );

      const data = await res.json();

      if (!res.ok) {
        alert(data.detail || "Failed to capture entry weight");
        return;
      }

      // Optional: You can keep the alert or remove it for a smoother experience
      console.log(`Weight captured: ${data.captured_weight} tonne`);
      
      if (onSuccess) {
        onSuccess();
      }
    } catch (error) {
      console.error("Weight Capture Error:", error);
      alert("Server error: Check if backend is running.");
    }
  };

  return (
    <button 
      onClick={captureEntryWeight}
      className="bg-yellow-500 hover:bg-yellow-600 active:scale-95 text-slate-900 text-[10px] font-black py-1.5 px-3 rounded uppercase tracking-wider transition-all shadow-lg border border-yellow-400"
    >
      Capture Entry
    </button>
  );
}