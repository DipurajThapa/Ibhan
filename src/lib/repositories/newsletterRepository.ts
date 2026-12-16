import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db/client";

export interface NewsletterSubscribeInput {
  email: string;
  fullName?: string;
  topicInterest?: string;
  consentText: string;
  sourcePage?: string;
}

export interface NewsletterSubscribeResult {
  ok: true;
  status: "subscribed";
  email: string;
  message: string;
}

export interface NewsletterUnsubscribeResult {
  ok: boolean;
  status: "unsubscribed" | "already-unsubscribed" | "not-found";
  email?: string;
  message: string;
}

export const ALLOWED_TOPICS = new Set([
  "all",
  "vacant-care",
  "rental-management",
  "maintenance",
]);

export const newsletterRepository = {
  subscribe(input: NewsletterSubscribeInput): NewsletterSubscribeResult {
    const db = getDb();
    const email = input.email.trim().toLowerCase();
    const fullName = (input.fullName || "").trim().slice(0, 120);
    const topicInterest = ALLOWED_TOPICS.has(input.topicInterest || "")
      ? String(input.topicInterest)
      : "all";
    const sourcePage = (input.sourcePage || "home").trim().slice(0, 80);
    const now = new Date().toISOString();

    const existing = db
      .prepare(
        `
        SELECT id, status
        FROM newsletter_subscribers
        WHERE email = ?
        LIMIT 1
      `
      )
      .get(email);

    if (existing && String(existing.status) === "active") {
      db.prepare(
        `
        UPDATE newsletter_subscribers
        SET full_name = CASE WHEN ? != '' THEN ? ELSE full_name END,
            topic_interest = ?
        WHERE id = ?
      `
      ).run(fullName, fullName, topicInterest, Number(existing.id));
    } else if (existing) {
      db.prepare(
        `
        UPDATE newsletter_subscribers
        SET full_name = ?,
            topic_interest = ?,
            consent_given = 1,
            consent_text = ?,
            status = 'active',
            unsubscribe_token = ?,
            source_page = ?,
            subscribed_at = ?,
            unsubscribed_at = NULL
        WHERE id = ?
      `
      ).run(
        fullName,
        topicInterest,
        input.consentText,
        randomUUID(),
        sourcePage,
        now,
        Number(existing.id)
      );
    } else {
      db.prepare(
        `
        INSERT INTO newsletter_subscribers (
          email, full_name, topic_interest, consent_given, consent_text,
          status, unsubscribe_token, source_page, subscribed_at
        ) VALUES (?, ?, ?, 1, ?, 'active', ?, ?, ?)
      `
      ).run(
        email,
        fullName,
        topicInterest,
        input.consentText,
        randomUUID(),
        sourcePage,
        now
      );
    }

    // Same reply in every case, without the unsubscribe token: whoever typed the
    // address may not own it.
    return {
      ok: true,
      status: "subscribed",
      email,
      message: `${email} is on the Owner Notes list: one calm monthly note on Joka home care, monsoon prep, and society updates.`,
    };
  },

  /** Personal unsubscribe links, for the staff mailing export only. */
  unsubscribePathsById(): Map<number, string> {
    const rows = getDb()
      .prepare("SELECT id, unsubscribe_token FROM newsletter_subscribers")
      .all();
    return new Map(
      rows.map((row) => [
        Number(row.id),
        `/newsletter/unsubscribe?token=${encodeURIComponent(String(row.unsubscribe_token))}`,
      ])
    );
  },

  unsubscribeByToken(token: string): NewsletterUnsubscribeResult {
    const db = getDb();
    const row = db
      .prepare(
        `
        SELECT id, email, status
        FROM newsletter_subscribers
        WHERE unsubscribe_token = ?
        LIMIT 1
      `
      )
      .get(token.trim());

    if (!row) {
      return {
        ok: false,
        status: "not-found",
        message: "We could not match that unsubscribe link.",
      };
    }

    const email = String(row.email);
    if (String(row.status) === "unsubscribed") {
      return {
        ok: true,
        status: "already-unsubscribed",
        email,
        message: `${email} is already unsubscribed from Owner Notes.`,
      };
    }

    db.prepare(
      `
      UPDATE newsletter_subscribers
      SET status = 'unsubscribed', unsubscribed_at = ?
      WHERE id = ?
    `
    ).run(new Date().toISOString(), Number(row.id));

    return {
      ok: true,
      status: "unsubscribed",
      email,
      message: `${email} has been unsubscribed from Owner Notes.`,
    };
  },

  /** Gives the same reply whether or not the address was subscribed. */
  unsubscribeByEmail(email: string): NewsletterUnsubscribeResult {
    const normalized = email.trim().toLowerCase();
    getDb()
      .prepare(
        `
        UPDATE newsletter_subscribers
        SET status = 'unsubscribed', unsubscribed_at = ?
        WHERE email = ? AND status = 'active'
      `
      )
      .run(new Date().toISOString(), normalized);

    return {
      ok: true,
      status: "unsubscribed",
      email: normalized,
      message: `${normalized} will not receive Owner Notes.`,
    };
  },
};
