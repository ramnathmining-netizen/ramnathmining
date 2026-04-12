import { supabase } from "./supabaseClient";

/**
 * Supabase Query Helpers
 * Direct database access for web UI (no backend API needed)
 * Used when accessing from different network
 */

// ── VEHICLES ──
export async function getVehicleByPlate(plate: string) {
  const normalizedPlate = plate.trim().toUpperCase().replace(/\s|-/g, "");
  const { data, error } = await supabase
    .from("vehicles")
    .select("*")
    .eq("plate_number", normalizedPlate)
    .single();

  if (error && error.code !== "PGRST116") throw error;
  return data || null;
}

// ── TRANSACTIONS ──
export async function getTransactionsByVehicleId(vehicleId: string, limit = 500) {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("vehicle_id", vehicleId)
    .order("entry_time", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
}

export async function getTransactionsByPlate(plate: string, limit = 500) {
  const normalizedPlate = plate.trim().toUpperCase().replace(/\s|-/g, "");
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("plate_number", normalizedPlate)
    .order("entry_time", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
}

export async function getPendingTransactions(limit = 1000) {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("payment_status", "PENDING")
    .order("entry_time", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
}

export async function updateTransactionPayment(
  transactionId: string,
  paymentStatus: string
) {
  const { data, error } = await supabase
    .from("transactions")
    .update({ payment_status: paymentStatus, last_modified_at: new Date().toISOString() })
    .eq("transaction_id", transactionId)
    .select();

  if (error) throw error;
  return data?.[0] || null;
}

// ── REPORTS ──
export async function getTransactionsInDateRange(
  fromDate: string,
  toDate: string,
  transporterName?: string
) {
  let query = supabase
    .from("transactions")
    .select("*")
    .gte("entry_time", `${fromDate}T00:00:00`)
    .lte("entry_time", `${toDate}T23:59:59`);

  if (transporterName) {
    query = query.eq("transporter_name", transporterName);
  }

  const { data, error } = await query.order("entry_time", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getTransporters() {
  const { data, error } = await supabase
    .from("transactions")
    .select("transporter_name")
    .neq("transporter_name", null)
    .order("transporter_name");

  if (error) throw error;

  // Remove duplicates
  const unique = Array.from(new Set((data || []).map((t: any) => t.transporter_name)));
  return unique;
}

// Calculate report summary for daily report
export function calculateDailyReportSummary(transactions: any[]) {
  const completed = transactions.filter((t) => t.status === "COMPLETED");
  const totalTrips = completed.length;
  const totalWeightKg = completed.reduce((sum, t) => sum + (t.net_weight || 0), 0);
  const totalRevenue = completed.reduce((sum, t) => sum + (t.total_amount || 0), 0);

  return {
    total_trips: totalTrips,
    total_weight_kg: totalWeightKg,
    total_revenue: totalRevenue,
  };
}

// Calculate report summary for transporter report
export function calculateTransporterReportSummary(transactions: any[], transporterName: string) {
  const completed = transactions.filter((t) => t.status === "COMPLETED");
  const totalTrips = completed.length;
  const totalWeightKg = completed.reduce((sum, t) => sum + (t.net_weight || 0), 0);
  const totalRevenue = completed.reduce((sum, t) => sum + (t.total_amount || 0), 0);
  const totalPending = completed
    .filter((t) => t.payment_status !== "PAID")
    .reduce((sum, t) => sum + (t.total_amount || 0), 0);

  return {
    transporter: transporterName,
    total_trips: totalTrips,
    total_weight_kg: totalWeightKg,
    total_revenue: totalRevenue,
    total_pending: totalPending,
  };
}

// Calculate report summary for pending report
export function calculatePendingReportSummary(transactions: any[]) {
  const pending = transactions.filter((t) => t.payment_status === "PENDING");
  const totalPending = pending.length;
  const totalPendingAmount = pending.reduce((sum, t) => sum + (t.total_amount || 0), 0);

  return {
    total_pending: totalPending,
    total_pending_amount: totalPendingAmount,
  };
}

// Format transaction row for report display
export function formatTransactionForReport(t: any) {
  return {
    date: t.entry_time ? new Date(t.entry_time).toLocaleDateString("en-IN") : "—",
    vehicle_number: t.plate_number || "—",
    transporter: t.transporter_name || "—",
    owner_name: t.vehicles?.owner_name || "—",
    mobile: t.vehicles?.owner_mobile || "—",
    royalty_number: t.royalty_number || "—",
    royalty_weight: t.royalty_weight ? (t.royalty_weight / 1000).toFixed(2) : "—",
    net_weight_kg: t.net_weight ? (t.net_weight / 1000).toFixed(2) : "—",
    material: t.material_type || "—",
    material_rate: t.rate_per_kg || "—",
    total_amount: t.total_amount || 0,
    lease: t.lease_name || "—",
    site: t.destination_place || "—",
    payment_status: t.payment_status || "—",
    transaction_id: t.transaction_id,
  };
}

// ── USERS ──
export async function getUsers() {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function createUser(userData: {
  username: string;
  password_hash: string;
  full_name: string;
  transporter_name?: string;
  mobile_number?: string;
  role_id?: string;
}) {
  const { data, error } = await supabase
    .from("users")
    .insert([
      {
        username: userData.username,
        password_hash: userData.password_hash, // Note: This should be hashed by backend
        full_name: userData.full_name,
        transporter_name: userData.transporter_name,
        mobile_number: userData.mobile_number,
        role_id: userData.role_id,
      },
    ])
    .select();

  if (error) throw error;
  return data?.[0] || null;
}

export async function deleteUser(userId: string) {
  const { error } = await supabase
    .from("users")
    .delete()
    .eq("id", userId);

  if (error) throw error;
  return true;
}

export async function updateUserPassword(userId: string, newPasswordHash: string) {
  const { data, error } = await supabase
    .from("users")
    .update({ password_hash: newPasswordHash, last_modified_at: new Date().toISOString() })
    .eq("id", userId)
    .select();

  if (error) throw error;
  return data?.[0] || null;
}

// Get user by username (for validation)
export async function getUserByUsername(username: string) {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("username", username)
    .single();

  if (error && error.code !== "PGRST116") throw error;
  return data || null;
}
