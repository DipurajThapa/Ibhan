import type { SqliteDatabase } from "./client";

export function applySchema(db: SqliteDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'tenant',
      property_reference TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id
      ON sessions (user_id);

    CREATE TABLE IF NOT EXISTS owner_enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      property_status TEXT NOT NULL,
      property_type TEXT NOT NULL,
      service_scope TEXT NOT NULL,
      locality TEXT NOT NULL,
      configuration TEXT NOT NULL,
      owner_location TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      preferred_contact_time TEXT NOT NULL,
      whatsapp_consent INTEGER NOT NULL DEFAULT 0,
      source_page TEXT NOT NULL DEFAULT 'contact',
      status TEXT NOT NULL DEFAULT 'received',
      sheets_synced INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_owner_enquiries_created_at
      ON owner_enquiries (created_at DESC);

    CREATE TABLE IF NOT EXISTS callback_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      locality TEXT NOT NULL,
      whatsapp_consent INTEGER NOT NULL DEFAULT 0,
      source_page TEXT NOT NULL DEFAULT 'home',
      status TEXT NOT NULL DEFAULT 'received',
      sheets_synced INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_callback_requests_created_at
      ON callback_requests (created_at DESC);

    CREATE TABLE IF NOT EXISTS tenant_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      tenant_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      property_reference TEXT NOT NULL,
      issue_category TEXT NOT NULL,
      urgency TEXT NOT NULL,
      preferred_window TEXT NOT NULL,
      description TEXT NOT NULL,
      attachment_name TEXT,
      attachment_mime TEXT,
      attachment_size INTEGER,
      attachment_path TEXT,
      status TEXT NOT NULL DEFAULT 'received',
      sheets_synced INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tenant_requests_created_at
      ON tenant_requests (created_at DESC);

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL DEFAULT '',
      topic_interest TEXT NOT NULL DEFAULT 'all',
      consent_given INTEGER NOT NULL DEFAULT 1,
      consent_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      unsubscribe_token TEXT NOT NULL UNIQUE,
      source_page TEXT NOT NULL DEFAULT 'home',
      subscribed_at TEXT NOT NULL,
      unsubscribed_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_newsletter_status
      ON newsletter_subscribers (status);

    CREATE TABLE IF NOT EXISTS guides (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      category TEXT NOT NULL,
      category_label TEXT NOT NULL,
      read_time_minutes INTEGER NOT NULL,
      published_date TEXT NOT NULL,
      published_at TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      cover_image TEXT NOT NULL,
      cover_alt TEXT NOT NULL,
      content_json TEXT NOT NULL,
      featured INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 1
    );

    CREATE INDEX IF NOT EXISTS idx_guides_category_published
      ON guides (published, category, published_at DESC);

    CREATE TABLE IF NOT EXISTS consent_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visitor_id TEXT NOT NULL,
      analytics_accepted INTEGER NOT NULL,
      policy_version TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS blog_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      category TEXT NOT NULL,
      read_time TEXT NOT NULL,
      published_at TEXT NOT NULL,
      featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      cover_image TEXT NOT NULL,
      cover_alt TEXT NOT NULL,
      author_name TEXT NOT NULL DEFAULT 'Ibhan Joka Operations Team',
      body_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_blog_posts_status_date
      ON blog_posts (status, featured DESC, published_at DESC);

    CREATE TABLE IF NOT EXISTS crm_leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      lead_type TEXT NOT NULL,
      persona TEXT NOT NULL,
      source_page TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      locality TEXT NOT NULL,
      property_type TEXT NOT NULL DEFAULT 'apartment',
      configuration TEXT NOT NULL DEFAULT '',
      owner_location TEXT NOT NULL DEFAULT 'kolkata',
      urgency TEXT NOT NULL DEFAULT 'routine',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      notes TEXT NOT NULL DEFAULT '',
      whatsapp_consent INTEGER NOT NULL DEFAULT 0,
      lead_score INTEGER NOT NULL DEFAULT 50,
      priority TEXT NOT NULL DEFAULT 'medium',
      stage TEXT NOT NULL DEFAULT 'new',
      assigned_coordinator TEXT NOT NULL,
      next_action TEXT NOT NULL DEFAULT '',
      next_follow_up_at TEXT NOT NULL,
      staff_notes TEXT NOT NULL DEFAULT '',
      webhook_synced INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_crm_leads_stage_date
      ON crm_leads (stage, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_crm_leads_priority_date
      ON crm_leads (priority, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_crm_leads_phone
      ON crm_leads (phone);

    CREATE TABLE IF NOT EXISTS crm_lead_activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
      actor TEXT NOT NULL,
      activity_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_crm_activities_lead_date
      ON crm_lead_activities (lead_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS crm_follow_up_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      task_type TEXT NOT NULL,
      assigned_to TEXT NOT NULL,
      due_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      completed_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_crm_tasks_status_due
      ON crm_follow_up_tasks (status, due_at ASC);
  `);

  ensureColumn(db, "tenant_requests", "user_id", "INTEGER");
  ensureColumn(db, "tenant_requests", "assigned_to", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "tenant_requests", "staff_notes", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "tenant_requests", "updated_at", "TEXT NOT NULL DEFAULT ''");

  ensureColumn(db, "owner_enquiries", "staff_notes", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "owner_enquiries", "updated_at", "TEXT NOT NULL DEFAULT ''");

  ensureColumn(db, "callback_requests", "staff_notes", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "callback_requests", "updated_at", "TEXT NOT NULL DEFAULT ''");

  db.exec(
    "CREATE INDEX IF NOT EXISTS idx_tenant_requests_user_id ON tenant_requests (user_id, created_at DESC);"
  );
}

function ensureColumn(
  db: SqliteDatabase,
  tableName: string,
  columnName: string,
  columnDef: string
): void {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  const exists = columns.some((col) => col.name === columnName);
  if (!exists) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef};`);
  }
}
