import { apiFetch, publicFetch } from "@/lib/api";

export type NewsletterSubscriber = { id: string; email: string; createdAt: string };
export type NewsletterSubscribersResponse = { items: NewsletterSubscriber[]; total: number; page: number; pageSize: number; totalPages: number };

export function subscribeToNewsletter(email: string) {
  return publicFetch<{ success: true }>("/api/newsletter-subscriptions", {
    method: "POST",
    body: JSON.stringify({ email })
  });
}

export function listNewsletterSubscribers(params: { q?: string; page?: number; pageSize?: number }) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => value !== undefined && value !== "" && query.set(key, String(value)));
  return apiFetch<NewsletterSubscribersResponse>(`/api/admin/newsletter-subscriptions?${query.toString()}`);
}
