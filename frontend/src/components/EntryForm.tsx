import React, { useState } from "react";

export default function EntryForm() {
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [material, setMaterial] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}`}/transactions`, {
        method: "POST",
        headers: { "ngrok-skip-browser-warning": "69420", "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicle_number: vehicleNumber.toUpperCase(),
          material_name: material,
          status: "IN"
        }),
      });
      if (response.ok) {
        setVehicleNumber("");
        setMaterial("");
      }
    } catch (error) {
      console.error("Submission Error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* VEHICLE REGISTRATION */}
      <div>
        <label className="block text-xl font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">
          Vehicle Registration
        </label>
        <input
          type="text"
          required
          value={vehicleNumber}
          onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
          placeholder="GJ 16 XX 0000"
          className="w-full bg-slate-900 border-2 border-slate-700 rounded-xl px-6 py-5 text-2xl font-black text-white placeholder:text-slate-600 outline-none focus:border-yellow-500 focus:ring-4 focus:ring-yellow-500/10 transition-all uppercase tracking-tighter"
        />
      </div>

      {/* MATERIAL SELECT */}
      <div>
        <label className="block text-xl font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">
          Cargo Material
        </label>
        <select
          required
          value={material}
          onChange={(e) => setMaterial(e.target.value)}
          className="w-full bg-slate-900 border-2 border-slate-700 rounded-xl px-6 py-5 text-xl font-black text-white outline-none focus:border-yellow-500 focus:ring-4 focus:ring-yellow-500/10 transition-all appearance-none"
        >
          <option value="" disabled className="text-slate-600">Select Material</option>
          <option value="Lignite" className="bg-slate-800">Lignite Coal</option>
          <option value="Sand" className="bg-slate-800">Fine Sand</option>
          <option value="Stone" className="bg-slate-800">Crushed Stone</option>
        </select>
      </div>

      {/* SUBMIT BUTTON */}
      <button
        type="submit"
        disabled={isLoading}
        className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-slate-950 font-black py-6 rounded-2xl uppercase text-lg tracking-[0.2em] shadow-[0_10px_30px_rgba(234,179,8,0.2)] transition-all active:scale-95 mt-4"
      >
        {isLoading ? "Registering..." : "Register Entry"}
      </button>
    </form>
  );
}