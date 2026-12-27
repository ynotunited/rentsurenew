import { apiFetch } from "@/lib/api";

export type RefundRequestStatus = "REQUESTED" | "PROCESSING" | "REFUNDED" | "FAILED" | "DECLINED";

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
  refundRequest: {
    id: string;
    status: RefundRequestStatus;
    reason: string;
    providerReference: string | null;
    requestedAt: string;
    refundedAt: string | null;
  } | null;
};

export type AdminRefundRequest = {
  id: string;
  status: RefundRequestStatus;
  reason: string;
  adminNote: string | null;
  providerReference: string | null;
  requestedAt: string;
  reviewedAt: string | null;
  refundedAt: string | null;
  requestedBy: { id: string; type: string; name: string; email: string };
  payment: PaymentTransaction;
};

export function listPaymentTransactions(scope: "renter" | "workspace") {
  const path = scope === "renter" ? "/api/renter/rent-score/payments" : "/api/workspace/score-payments";
  return apiFetch<{ items: PaymentTransaction[] }>(path);
}

export function getPaymentReceipt(scope: "renter" | "workspace", paymentId: string) {
  const path = scope === "renter" ? "/api/renter/rent-score/payments" : "/api/workspace/score-payments";
  return apiFetch<PaymentTransaction>(`${path}/${encodeURIComponent(paymentId)}/receipt`);
}

export function requestPaymentRefund(scope: "renter" | "workspace", paymentId: string, reason: string) {
  const path = scope === "renter" ? "/api/renter/rent-score/payments" : "/api/workspace/score-payments";
  return apiFetch<{ refundRequest: { id: string; status: string; reason: string; requestedAt: string } }>(`${path}/${encodeURIComponent(paymentId)}/refund-requests`, {
    method: "POST",
    body: JSON.stringify({ reason })
  });
}

export function listAdminRefundRequests() {
  return apiFetch<{ items: AdminRefundRequest[] }>("/api/admin/payment-refunds");
}

export function updateAdminRefundRequest(input: {
  id: string;
  action: "PROCESSING" | "REFUNDED" | "FAILED" | "DECLINED";
  providerReference?: string;
  adminNote?: string;
}) {
  return apiFetch(`/api/admin/payment-refunds/${encodeURIComponent(input.id)}`, {
    method: "PATCH",
    body: JSON.stringify({ action: input.action, providerReference: input.providerReference, adminNote: input.adminNote })
  });
}

export function listAdminPaymentTransactions() {
  return apiFetch<{ items: PaymentTransaction[] }>("/api/admin/payment-transactions");
}
