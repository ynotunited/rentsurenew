import { apiFetch } from "@/lib/api";

export type PaymentTransaction = {
  id: string;
  provider: string;
  status: string;
  amountNgn: number;
  currency: string;
  reference: string;
  gatewayReference: string | null;
  paidAt: string | null;
  verifiedAt: string | null;
  confirmedAt: string | null;
  reportApprovedAt: string | null;
  createdAt: string;
  purpose: "PROFILE_ACTIVATION" | "RENT_SCORE_REPORT";
  account: { id: string; type: string; name: string; email: string };
  renter: { id: string; name: string; email: string } | null;
  property: { id: string; name: string; address: string; city: string; state: string } | null;
  receiptAvailable: boolean;
};

export function listPaymentTransactions(scope: "renter" | "workspace") {
  const path = scope === "renter" ? "/api/renter/rent-score/payments" : "/api/workspace/score-payments";
  return apiFetch<{ items: PaymentTransaction[] }>(path);
}

export function getPaymentReceipt(scope: "renter" | "workspace", paymentId: string) {
  const path = scope === "renter" ? "/api/renter/rent-score/payments" : "/api/workspace/score-payments";
  return apiFetch<PaymentTransaction>(`${path}/${encodeURIComponent(paymentId)}/receipt`);
}

export function listAdminPaymentTransactions() {
  return apiFetch<{ items: PaymentTransaction[] }>("/api/admin/payment-transactions");
}
