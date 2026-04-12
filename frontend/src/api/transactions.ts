import { supabase } from "./supabaseClient";

export async function fetchTransactions() {
  const isHardwareEnabled = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  if (!isHardwareEnabled) {
      // Fetch directly from Supabase for the Web UI
      const { data, error } = await supabase
          .from('transactions')
          .select('*, vehicles(*)')
          .order('transaction_id', { ascending: false });
      
      if (error) {
          throw new Error("Failed to fetch transactions from Supabase: " + error.message);
      }
      
      // Remap vehicles joined data to match local API response flattening
      return data.map(txn => ({
          ...txn,
          plate_number: txn.vehicles?.plate_number || txn.plate_number,
          transporter_name: txn.vehicles?.transporter_name,
          owner_name: txn.vehicles?.owner_name,
          owner_mobile: txn.vehicles?.owner_mobile,
          truck_type: txn.vehicles ? String(txn.vehicles.number_of_tyres) : "NOT REGISTERED",
          is_registered: txn.vehicles?.is_registered ?? false,
          number_of_tyres: txn.vehicles?.number_of_tyres
      }));
  }

  // Fetch via Local Python Backend
  const response = await fetch(`${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}/transactions`, {
    headers: { "ngrok-skip-browser-warning": "69420" }
  });
  if (!response.ok) {
    throw new Error("Failed to fetch transactions");
  }
  return response.json();
}
