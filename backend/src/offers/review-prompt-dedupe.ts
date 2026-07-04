// The idempotency fingerprint for a "leave a review" prompt — one per deal per
// party. The cron sweep builds the same string inside its SQL anti-join
// (`'review_prompt:' || deal_id || ':' || user_id`) and passes this JS value to
// notifications.createAndEmit. Keep the two in lockstep: if this format drifts
// from the SQL, the anti-join stops matching and the prompt fires twice. The
// unique constraint on notifications.dedupe_key is the ultimate guard.
export function reviewPromptDedupeKey(dealId: string, userId: string): string {
  return `review_prompt:${dealId}:${userId}`;
}
