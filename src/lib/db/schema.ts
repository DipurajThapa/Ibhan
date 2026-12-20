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

    CREATE TABLE IF NOT EXISTS security_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      actor TEXT NOT NULL,
      target TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_security_audit_created_at
      ON security_audit_logs (created_at DESC);

    CREATE TABLE IF NOT EXISTS webhook_deliveries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      reference_id TEXT NOT NULL,
      target_url TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      last_error TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_status
      ON webhook_deliveries (status, updated_at DESC);

    CREATE TABLE IF NOT EXISTS rental_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      society TEXT NOT NULL,
      locality TEXT NOT NULL,
      configuration TEXT NOT NULL,
      area_sqft INTEGER NOT NULL DEFAULT 0,
      furnishing TEXT NOT NULL DEFAULT 'semi-furnished',
      monthly_rent INTEGER NOT NULL,
      security_deposit INTEGER NOT NULL DEFAULT 0,
      maintenance_charges TEXT NOT NULL DEFAULT '',
      available_from TEXT NOT NULL DEFAULT '',
      eligibility TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      amenities_json TEXT NOT NULL DEFAULT '[]',
      nearby_json TEXT NOT NULL DEFAULT '[]',
      photos_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'draft',
      verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_rental_listings_status
      ON rental_listings (status, verified, updated_at DESC);

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      lead_id INTEGER REFERENCES crm_leads(id) ON DELETE SET NULL,
      appointment_type TEXT NOT NULL,
      listing_slug TEXT NOT NULL DEFAULT '',
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      locality TEXT NOT NULL,
      scheduled_date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'scheduled',
      reminder_status TEXT NOT NULL DEFAULT 'pending',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_appointments_slot
      ON appointments (scheduled_date, time_slot, status);

    CREATE TABLE IF NOT EXISTS funnel_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_name TEXT NOT NULL,
      page_path TEXT NOT NULL,
      entity_slug TEXT NOT NULL DEFAULT '',
      utm_source TEXT NOT NULL DEFAULT '',
      utm_medium TEXT NOT NULL DEFAULT '',
      utm_campaign TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_funnel_events_name_date
      ON funnel_events (event_name, created_at DESC);

    CREATE TABLE IF NOT EXISTS properties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      society TEXT NOT NULL,
      locality TEXT NOT NULL,
      unit_number TEXT NOT NULL DEFAULT '',
      configuration TEXT NOT NULL DEFAULT '',
      service_package TEXT NOT NULL DEFAULT 'vacant_care',
      visit_frequency TEXT NOT NULL DEFAULT 'monthly',
      status TEXT NOT NULL DEFAULT 'onboarding',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_properties_status
      ON properties (status, locality);

    CREATE TABLE IF NOT EXISTS property_stakeholders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      stakeholder_role TEXT NOT NULL,
      can_approve_expenses INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      UNIQUE(property_id, user_id, stakeholder_role)
    );

    CREATE INDEX IF NOT EXISTS idx_stakeholders_user
      ON property_stakeholders (user_id, active);

    CREATE TABLE IF NOT EXISTS tenancies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      tenant_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      monthly_rent INTEGER NOT NULL DEFAULT 0,
      security_deposit INTEGER NOT NULL DEFAULT 0,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tenancies_property_status
      ON tenancies (property_id, status, end_date);

    CREATE TABLE IF NOT EXISTS automation_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      idempotency_key TEXT NOT NULL UNIQUE,
      event_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'email',
      recipient TEXT NOT NULL DEFAULT '',
      payload_json TEXT NOT NULL DEFAULT '{}',
      attempts INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      last_error TEXT NOT NULL DEFAULT '',
      scheduled_for TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_automation_jobs_status_sched
      ON automation_jobs (status, scheduled_for ASC);

    CREATE TABLE IF NOT EXISTS agent_routing_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      locality_pattern TEXT NOT NULL,
      service_type TEXT NOT NULL DEFAULT 'all',
      agent_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      priority_order INTEGER NOT NULL DEFAULT 10,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS consultations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
      appointment_id INTEGER REFERENCES appointments(id) ON DELETE SET NULL,
      agent_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      outcome TEXT NOT NULL,
      requirements TEXT NOT NULL DEFAULT '',
      objections TEXT NOT NULL DEFAULT '',
      quoted_package TEXT NOT NULL DEFAULT '',
      next_action TEXT NOT NULL DEFAULT '',
      follow_up_date TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_consultations_lead_date
      ON consultations (lead_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS agreements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      lead_id INTEGER REFERENCES crm_leads(id) ON DELETE SET NULL,
      property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
      template_type TEXT NOT NULL,
      template_version TEXT NOT NULL DEFAULT 'v1.0',
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      customer_phone TEXT NOT NULL,
      property_summary TEXT NOT NULL,
      monthly_fee INTEGER NOT NULL DEFAULT 0,
      rendered_body TEXT NOT NULL,
      document_hash TEXT NOT NULL,
      sign_token TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'issued',
      signed_by_name TEXT NOT NULL DEFAULT '',
      signed_ip TEXT NOT NULL DEFAULT '',
      signed_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_agreements_lead
      ON agreements (lead_id, status);

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      agreement_id INTEGER REFERENCES agreements(id) ON DELETE SET NULL,
      lead_id INTEGER REFERENCES crm_leads(id) ON DELETE SET NULL,
      property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
      purpose TEXT NOT NULL DEFAULT 'onboarding_fee',
      amount_inr INTEGER NOT NULL,
      upi_vpa TEXT NOT NULL,
      upi_uri TEXT NOT NULL,
      customer_utr TEXT NOT NULL DEFAULT '',
      payment_token TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'requested',
      verified_by TEXT NOT NULL DEFAULT '',
      verified_at TEXT NOT NULL DEFAULT '',
      receipt_number TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_payments_lead_status
      ON payments (lead_id, status);

    CREATE TABLE IF NOT EXISTS onboarding_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      lead_id INTEGER REFERENCES crm_leads(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      completed_by TEXT NOT NULL DEFAULT '',
      completed_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_onboarding_tasks_property
      ON onboarding_tasks (property_id, status);

    CREATE TABLE IF NOT EXISTS rental_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      listing_id INTEGER NOT NULL REFERENCES rental_listings(id) ON DELETE CASCADE,
      property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
      applicant_name TEXT NOT NULL,
      applicant_email TEXT NOT NULL DEFAULT '',
      applicant_phone TEXT NOT NULL,
      occupant_count INTEGER NOT NULL DEFAULT 1,
      occupation TEXT NOT NULL DEFAULT '',
      desired_move_in TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted',
      owner_decision_by TEXT NOT NULL DEFAULT '',
      owner_decision_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_rental_apps_listing_status
      ON rental_applications (listing_id, status);

    CREATE TABLE IF NOT EXISTS inspections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      agent_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      visit_date TEXT NOT NULL,
      meter_reading TEXT NOT NULL DEFAULT '',
      checklist_json TEXT NOT NULL DEFAULT '{}',
      summary TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'published',
      published_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_inspections_property_date
      ON inspections (property_id, visit_date DESC);

    CREATE TABLE IF NOT EXISTS owner_approvals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      tenant_request_id INTEGER REFERENCES tenant_requests(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      quoted_amount_inr INTEGER NOT NULL,
      vendor_name TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      decided_by TEXT NOT NULL DEFAULT '',
      decided_at TEXT NOT NULL DEFAULT '',
      decision_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_owner_approvals_property_status
      ON owner_approvals (property_id, status);

    CREATE TABLE IF NOT EXISTS monthly_statements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      period_month TEXT NOT NULL,
      rent_received_inr INTEGER NOT NULL DEFAULT 0,
      management_fee_inr INTEGER NOT NULL DEFAULT 0,
      approved_repairs_inr INTEGER NOT NULL DEFAULT 0,
      inspections_count INTEGER NOT NULL DEFAULT 0,
      summary_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'published',
      published_by TEXT NOT NULL DEFAULT '',
      published_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      UNIQUE(property_id, period_month)
    );

    CREATE TABLE IF NOT EXISTS rental_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
      listing_id INTEGER NOT NULL REFERENCES rental_listings(id) ON DELETE CASCADE,
      offered_by TEXT NOT NULL DEFAULT 'tenant',
      proposed_rent INTEGER NOT NULL,
      proposed_deposit INTEGER NOT NULL DEFAULT 0,
      proposed_move_in TEXT NOT NULL DEFAULT '',
      conditions TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      decided_by TEXT NOT NULL DEFAULT '',
      decided_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_rental_offers_listing
      ON rental_offers (listing_id, lead_id, id DESC);

    CREATE TABLE IF NOT EXISTS property_reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL REFERENCES rental_listings(id) ON DELETE CASCADE,
      application_id INTEGER REFERENCES rental_applications(id) ON DELETE SET NULL,
      lead_id INTEGER REFERENCES crm_leads(id) ON DELETE SET NULL,
      reserved_by TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_reservations_listing_status
      ON property_reservations (listing_id, status, expires_at);

    CREATE TABLE IF NOT EXISTS handover_checklists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenancy_id INTEGER NOT NULL UNIQUE REFERENCES tenancies(id) ON DELETE CASCADE,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      inspection_done INTEGER NOT NULL DEFAULT 0,
      inventory_recorded INTEGER NOT NULL DEFAULT 0,
      keys_handed_over INTEGER NOT NULL DEFAULT 0,
      meter_reading TEXT NOT NULL DEFAULT '',
      documents_verified INTEGER NOT NULL DEFAULT 0,
      tenant_acknowledged INTEGER NOT NULL DEFAULT 0,
      outstanding_actions TEXT NOT NULL DEFAULT '',
      completed_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS crm_contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone_tail TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      full_name TEXT NOT NULL DEFAULT '',
      preferred_locality TEXT NOT NULL DEFAULT '',
      budget_inr INTEGER NOT NULL DEFAULT 0,
      move_in_window TEXT NOT NULL DEFAULT '',
      first_utm_source TEXT NOT NULL DEFAULT '',
      first_utm_campaign TEXT NOT NULL DEFAULT '',
      last_utm_source TEXT NOT NULL DEFAULT '',
      last_utm_campaign TEXT NOT NULL DEFAULT '',
      journey_id TEXT NOT NULL DEFAULT '',
      interaction_count INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_crm_contacts_phone_tail
      ON crm_contacts (phone_tail);
    CREATE INDEX IF NOT EXISTS idx_crm_contacts_email
      ON crm_contacts (email);

    CREATE TABLE IF NOT EXISTS crm_sync_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      idempotency_key TEXT NOT NULL UNIQUE,
      entity_type TEXT NOT NULL,
      entity_ref TEXT NOT NULL,
      operation TEXT NOT NULL DEFAULT 'upsert',
      payload_json TEXT NOT NULL DEFAULT '{}',
      attempts INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      next_retry_at TEXT NOT NULL,
      last_error TEXT NOT NULL DEFAULT '',
      remote_id TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_crm_sync_outbox_status_retry
      ON crm_sync_outbox (status, next_retry_at ASC);

    CREATE TABLE IF NOT EXISTS inbound_webhook_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL,
      event_id TEXT NOT NULL UNIQUE,
      event_type TEXT NOT NULL DEFAULT '',
      payload_hash TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'processed',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_chat_sessions (
      id TEXT PRIMARY KEY,
      channel TEXT NOT NULL DEFAULT 'web',
      visitor_name TEXT NOT NULL DEFAULT '',
      visitor_phone TEXT NOT NULL DEFAULT '',
      visitor_email TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT 'en',
      lead_id INTEGER REFERENCES crm_leads(id) ON DELETE SET NULL,
      handoff_requested INTEGER NOT NULL DEFAULT 0,
      handoff_reason TEXT NOT NULL DEFAULT '',
      ai_paused_until TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_ai_chat_sessions_phone
      ON ai_chat_sessions (visitor_phone, updated_at DESC);

    CREATE TABLE IF NOT EXISTS ai_chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL REFERENCES ai_chat_sessions(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      tool_calls_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_session
      ON ai_chat_messages (session_id, id ASC);

    CREATE TABLE IF NOT EXISTS vendors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      trade TEXT NOT NULL,
      phone TEXT NOT NULL,
      corridors TEXT NOT NULL DEFAULT 'Joka',
      verified INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS property_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      tenancy_id INTEGER REFERENCES tenancies(id) ON DELETE SET NULL,
      category TEXT NOT NULL,
      display_name TEXT NOT NULL,
      masked_id_ref TEXT NOT NULL DEFAULT '',
      storage_key TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_property_documents_property
      ON property_documents (property_id, category, created_at DESC);

    CREATE TABLE IF NOT EXISTS whatsapp_opt_outs (
      phone_tail TEXT PRIMARY KEY,
      opted_out_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS erased_recipients (
      email_hash TEXT PRIMARY KEY,
      erased_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS account_activation_tokens (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      used_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_activation_tokens_user
      ON account_activation_tokens (user_id);

    CREATE TABLE IF NOT EXISTS owner_consents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      consent_type TEXT NOT NULL,
      property_id INTEGER REFERENCES properties(id) ON DELETE CASCADE,
      listing_id INTEGER REFERENCES rental_listings(id) ON DELETE CASCADE,
      text_version TEXT NOT NULL,
      granted_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      granted_by_name TEXT NOT NULL,
      recorded_by TEXT NOT NULL,
      evidence_note TEXT NOT NULL DEFAULT '',
      ip TEXT NOT NULL DEFAULT '',
      granted_at TEXT NOT NULL,
      withdrawn_at TEXT NOT NULL DEFAULT ''
    );

    CREATE INDEX IF NOT EXISTS idx_owner_consents_listing
      ON owner_consents (consent_type, listing_id, withdrawn_at);
    CREATE INDEX IF NOT EXISTS idx_owner_consents_property
      ON owner_consents (consent_type, property_id, withdrawn_at);

    CREATE TABLE IF NOT EXISTS property_change_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      field TEXT NOT NULL,
      old_value TEXT NOT NULL DEFAULT '',
      new_value TEXT NOT NULL DEFAULT '',
      changed_by TEXT NOT NULL,
      changed_by_role TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'applied',
      decided_by TEXT NOT NULL DEFAULT '',
      decided_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_property_change_log_property
      ON property_change_log (property_id, status, id DESC);

    CREATE TABLE IF NOT EXISTS lead_flats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
      society TEXT NOT NULL,
      unit_number TEXT NOT NULL,
      floor TEXT NOT NULL DEFAULT '',
      configuration TEXT NOT NULL DEFAULT '',
      carpet_area_sqft INTEGER NOT NULL DEFAULT 0,
      scope TEXT NOT NULL DEFAULT 'care',
      property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_lead_flats_lead ON lead_flats (lead_id);

    CREATE TABLE IF NOT EXISTS agreement_properties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agreement_id INTEGER NOT NULL REFERENCES agreements(id) ON DELETE CASCADE,
      lead_flat_id INTEGER REFERENCES lead_flats(id) ON DELETE SET NULL,
      flat_label TEXT NOT NULL,
      scope TEXT NOT NULL,
      carpet_area_sqft INTEGER NOT NULL,
      fee_inr INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_agreement_properties_agreement
      ON agreement_properties (agreement_id);

    CREATE TABLE IF NOT EXISTS agreement_signers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agreement_id INTEGER NOT NULL REFERENCES agreements(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      signer_role TEXT NOT NULL DEFAULT 'co_owner',
      sign_token TEXT NOT NULL UNIQUE,
      signed_name TEXT NOT NULL DEFAULT '',
      signed_ip TEXT NOT NULL DEFAULT '',
      signed_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_agreement_signers_agreement
      ON agreement_signers (agreement_id);

    CREATE TABLE IF NOT EXISTS owner_prospects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      phone_tail TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL DEFAULT '',
      society TEXT NOT NULL,
      tower TEXT NOT NULL DEFAULT '',
      units_estimate INTEGER NOT NULL DEFAULT 1,
      source TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      assigned_to TEXT NOT NULL DEFAULT '',
      do_not_contact INTEGER NOT NULL DEFAULT 0,
      do_not_contact_reason TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      lead_id INTEGER REFERENCES crm_leads(id) ON DELETE SET NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_owner_prospects_society
      ON owner_prospects (society, status);

    CREATE TABLE IF NOT EXISTS prospect_touches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prospect_id INTEGER NOT NULL REFERENCES owner_prospects(id) ON DELETE CASCADE,
      channel TEXT NOT NULL,
      outcome TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      next_touch_at TEXT NOT NULL DEFAULT '',
      actor TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_prospect_touches_prospect
      ON prospect_touches (prospect_id, created_at DESC);
  `);

  ensureColumn(db, "users", "password_set_by_staff", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "tenant_requests", "user_id", "INTEGER");
  ensureColumn(db, "tenant_requests", "assigned_to", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "tenant_requests", "staff_notes", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "tenant_requests", "updated_at", "TEXT NOT NULL DEFAULT ''");

  ensureColumn(db, "owner_enquiries", "staff_notes", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "owner_enquiries", "updated_at", "TEXT NOT NULL DEFAULT ''");

  ensureColumn(db, "callback_requests", "staff_notes", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "callback_requests", "updated_at", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "webhook_deliveries", "payload_json", "TEXT NOT NULL DEFAULT '{}'");
  ensureColumn(db, "crm_leads", "assigned_agent_id", "INTEGER");
  ensureColumn(db, "crm_leads", "converted_user_id", "INTEGER");
  ensureColumn(db, "crm_leads", "converted_property_id", "INTEGER");
  ensureColumn(db, "appointments", "agent_id", "INTEGER");
  ensureColumn(db, "appointments", "manage_token", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "rental_listings", "property_id", "INTEGER");
  ensureColumn(db, "rental_listings", "owner_auth_confirmed", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "rental_listings", "confidential_owner_json", "TEXT NOT NULL DEFAULT '{}'");
  ensureColumn(db, "rental_listings", "brokerage_terms", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "rental_listings", "video_tour_url", "TEXT NOT NULL DEFAULT ''");

  ensureColumn(db, "crm_leads", "lost_reason", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "crm_leads", "listing_id", "INTEGER");
  ensureColumn(db, "crm_leads", "rental_stage", "TEXT NOT NULL DEFAULT ''");

  ensureColumn(db, "appointments", "attended", "INTEGER");
  ensureColumn(db, "appointments", "visit_feedback_json", "TEXT NOT NULL DEFAULT '{}'");

  ensureColumn(db, "rental_applications", "verification_status", "TEXT NOT NULL DEFAULT 'pending'");
  ensureColumn(db, "rental_applications", "verification_notes", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "rental_applications", "lead_id", "INTEGER");

  ensureColumn(db, "payments", "recipient_type", "TEXT NOT NULL DEFAULT 'ibhan'");
  ensureColumn(db, "agreements", "security_deposit", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "agreements", "application_id", "INTEGER");
  ensureColumn(db, "agreements", "token_expires_at", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "payments", "token_expires_at", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "tenant_requests", "property_id", "INTEGER");
  ensureColumn(db, "tenant_requests", "tenancy_id", "INTEGER");
  ensureColumn(db, "owner_approvals", "expense_status", "TEXT NOT NULL DEFAULT 'quoted'");
  ensureColumn(db, "owner_approvals", "paid_amount_inr", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "owner_approvals", "completion_notes", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "crm_leads", "contact_id", "INTEGER");
  ensureColumn(db, "crm_leads", "frappe_lead_id", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "crm_leads", "frappe_deal_id", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "crm_leads", "frappe_synced_at", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "crm_leads", "sla_due_at", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "crm_leads", "ai_paused_until", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "crm_leads", "do_not_contact", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "funnel_events", "utm_content", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "funnel_events", "click_id", "TEXT NOT NULL DEFAULT ''");

  // IBHAN-02 WP3: one property profile shared by owner, property manager and listings.
  ensureColumn(db, "properties", "floor", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "properties", "carpet_area_sqft", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "properties", "furnishing", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "properties", "parking", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "properties", "pets_allowed", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "properties", "preferred_tenant", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "properties", "expected_rent_inr", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "properties", "expected_deposit_inr", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "properties", "available_from", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "properties", "rental_scope", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "properties", "profile_completed_at", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "agreements", "onboarding_fee_inr", "INTEGER NOT NULL DEFAULT 0");
  // IBHAN-02 WP5: a checklist item closes only with the evidence it asks for.
  ensureColumn(db, "onboarding_tasks", "task_key", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "onboarding_tasks", "required_evidence", "TEXT NOT NULL DEFAULT 'note'");
  ensureColumn(db, "onboarding_tasks", "evidence_category", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "onboarding_tasks", "evidence_document_id", "INTEGER");
  ensureColumn(db, "onboarding_tasks", "evidence_note", "TEXT NOT NULL DEFAULT ''");
  // Repairs at or under this amount go ahead without a per-quote approval, only where the
  // owner's signed mandate states the limit. 0 means every paid repair needs approval.
  ensureColumn(db, "agreements", "repair_approval_limit_inr", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "properties", "repair_approval_limit_inr", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "properties", "repair_limit_agreement_ref", "TEXT NOT NULL DEFAULT ''");

  // Scrub any legacy private bearer paths accidentally recorded prior to publicPath guard
  db.exec(`
    UPDATE funnel_events
    SET page_path = '[redacted]', entity_slug = ''
    WHERE page_path LIKE '/agreements/%' OR page_path LIKE '/payments/%'
       OR entity_slug LIKE '/agreements/%' OR entity_slug LIKE '/payments/%';
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_tenant_requests_user_id ON tenant_requests (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_crm_leads_stage_created ON crm_leads (stage, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_crm_leads_type_priority ON crm_leads (lead_type, priority, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_crm_leads_contact_id ON crm_leads (contact_id);
    CREATE INDEX IF NOT EXISTS idx_crm_tasks_status_due ON crm_follow_up_tasks (status, due_at);
    CREATE INDEX IF NOT EXISTS idx_funnel_events_campaign ON funnel_events (utm_source, utm_campaign, event_name);
  `);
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
