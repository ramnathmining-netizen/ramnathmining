export async function fetchTransactions() {
  const response = await fetch("http://localhost:8000/transactions");

  if (!response.ok) {
    throw new Error("Failed to fetch transactions");
  }

  return response.json();
}
