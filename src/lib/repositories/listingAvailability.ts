import { getDb } from "@/lib/db/client";

// Releasing one hold must not undo a newer reservation or an owner decision.
export function releaseUnusedHold(listingId: number, now: string) {
  getDb().prepare(`
    UPDATE rental_listings SET status = CASE WHEN verified = 1 THEN 'published' ELSE 'draft' END,
      updated_at = ? WHERE id = ? AND status = 'hold_pending_approval'
      AND NOT EXISTS (SELECT 1 FROM property_reservations WHERE listing_id = rental_listings.id
                      AND status = 'active' AND expires_at > ?)
      AND NOT EXISTS (SELECT 1 FROM rental_applications WHERE listing_id = rental_listings.id
                      AND status IN ('owner_approved','onboarded'))
  `).run(now, listingId, now);
}

export function hasCommitment(listingId: number) {
  return Boolean(getDb().prepare(`
    SELECT 1 FROM rental_applications WHERE listing_id = ? AND status IN ('owner_approved','onboarded')
    UNION ALL SELECT 1 FROM property_reservations WHERE listing_id = ? AND status = 'active'
    LIMIT 1
  `).get(listingId, listingId));
}
