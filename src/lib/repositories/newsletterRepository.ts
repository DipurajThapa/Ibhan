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
  status: "subscribed" | "resubscribed" | "already-subscribed";
  email: string;
  unsubscribeToken: string;
  unsubscribePath: string;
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
        SELECT id, status, unsubscribe_token
        FROM newsletter_subscribers
        WHERE email = ?
        LIMIT 1
      `
      )
      .get(email);

    if (existing) {
      const token = String(existing.unsubscribe_token);
      const currentStatus = String(existing.status);

      if (currentStatus === "active") {
        db.prepare(
          `
          UPDATE newsletter_subscribers
          SET full_name = CASE WHEN ? != '' THEN ? ELSE full_name END,
              topic_interest = ?
          WHERE id = ?
        `
        ).run(fullName, fullName, topicInterest, Number(existing.id));

        return {
          ok: true,
          status: "already-subscribed",
          email,
          unsubscribeToken: token,
          unsubscribePath: `/newsletter/unsubscribe?token=${encodeURIComponent(token)}`,
          message:
            "You are already on Owner Notes. Your preferences have been updated.",
        };
      }

      const newToken = randomUUID();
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
        newToken,
        sourcePage,
        now,
        Number(existing.id)
      );

      return {
        ok: true,
        status: "resubscribed",
        email,
        unsubscribeToken: newToken,
        unsubscribePath: `/newsletter/unsubscribe?token=${encodeURIComponent(newToken)}`,
        message:
          "Welcome back to Owner Notes. You will receive our next monthly note for Joka homeowners.",
      };
    }

    const token = randomUUID();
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
      token,
      sourcePage,
      now
    );

    return {
      ok: true,
      status: "subscribed",
      email,
      unsubscribeToken: token,
      unsubscribePath: `/newsletter/unsubscribe?token=${encodeURIComponent(token)}`,
      message:
        "You are subscribed to Owner Notes. One calm monthly note on Joka home care, monsoon prep, and society updates.",
    };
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

  unsubscribeByEmail(email: string): NewsletterUnsubscribeResult {
    const db = getDb();
    const normalized = email.trim().toLowerCase();
    const row = db
      .prepare(
        `
        SELECT id, email, status
        FROM newsletter_subscribers
        WHERE email = ?
        LIMIT 1
      `
      )
      .get(normalized);

    if (!row) {
      return {
        ok: true,
        status: "not-found",
        email: normalized,
        message:
          "If that address was subscribed to Owner Notes, it will no longer receive monthly emails.",
      };
    }

    if (String(row.status) === "unsubscribed") {
      return {
        ok: true,
        status: "already-unsubscribed",
        email: normalized,
        message: `${normalized} is already unsubscribed from Owner Notes.`,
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
      email: normalized,
      message: `${normalized} has been unsubscribed from Owner Notes.`,
    };
  },
};
