/**
 * Ibhan Property Management — Google Apps Script Webhook (S06)
 *
 * Deploy as a Web App ("Execute as: Me", "Who has access: Anyone")
 * and configure Script Properties:
 *   - SPREADSHEET_ID: Target Google Sheet ID
 *   - DRIVE_FOLDER_ID: Target Google Drive Folder ID for tenant issue photos
 *   - WEBHOOK_SECRET: Must match SUBMISSION_WEBHOOK_SECRET in Next.js
 *   - ALERT_EMAIL: Address(es) to notify about new enquiries, comma separated
 */

function doPost(e) {
  try {
    var props = PropertiesService.getScriptProperties();
    var expectedSecret = props.getProperty("WEBHOOK_SECRET") || "";
    var spreadsheetId = props.getProperty("SPREADSHEET_ID");
    var driveFolderId = props.getProperty("DRIVE_FOLDER_ID");

    var data = JSON.parse(e.postData.contents);
    if (expectedSecret && data.secret !== expectedSecret) {
      return jsonResponse({ ok: false, error: "Unauthorized" }, 401);
    }

    var ss = SpreadsheetApp.openById(spreadsheetId);

    if (data.kind === "owner_enquiry") {
      var ownerSheet = getOrCreateSheet(ss, "OwnerEnquiries", [
        "Reference ID",
        "Received At",
        "Full Name",
        "Phone",
        "Email",
        "Locality",
        "Property Status",
        "Property Type",
        "Service Scope",
        "Configuration",
        "Owner Location",
        "Preferred Window",
        "Notes",
      ]);

      var p = data.payload || {};
      appendSafeRow(ownerSheet, [
        data.referenceId,
        data.receivedAt,
        p.fullName || "",
        p.phone || "",
        p.email || "",
        p.locality || "",
        p.propertyStatus || "",
        p.propertyType || "",
        p.serviceScope || "",
        p.configuration || "",
        p.ownerLocation || "",
        p.preferredContactTime || "",
        p.notes || "",
      ]);
      sendAlert("New owner enquiry", data.referenceId, [
        ["Name", p.fullName],
        ["Phone", p.phone],
        ["Email", p.email],
        ["Locality", p.locality],
        ["Service", p.serviceScope],
        ["Best time", p.preferredContactTime],
        ["Notes", p.notes],
      ]);

      return jsonResponse({ ok: true, referenceId: data.referenceId }, 200);
    }

    if (data.kind === "tenant_request") {
      var tenantSheet = getOrCreateSheet(ss, "TenantRequests", [
        "Reference ID",
        "Received At",
        "Tenant Name",
        "Phone",
        "Property Reference",
        "Issue Category",
        "Urgency",
        "Preferred Window",
        "Description",
        "Photo Drive URL",
      ]);

      var t = data.payload || {};
      var driveUrl = "";

      if (t.attachment && t.attachment.base64Content && driveFolderId) {
        var folder = DriveApp.getFolderById(driveFolderId);
        var bytes = Utilities.base64Decode(t.attachment.base64Content);
        var blob = Utilities.newBlob(
          bytes,
          t.attachment.mimeType || "image/jpeg",
          data.referenceId + "-" + (t.attachment.fileName || "photo.jpg")
        );
        var file = folder.createFile(blob);
        driveUrl = file.getUrl();
      }

      appendSafeRow(tenantSheet, [
        data.referenceId,
        data.receivedAt,
        t.tenantName || "",
        t.phone || "",
        t.propertyReference || "",
        t.issueCategory || "",
        t.urgency || "",
        t.preferredWindow || "",
        t.description || "",
        driveUrl,
      ]);
      sendAlert(
        t.urgency === "urgent" ? "URGENT repair request" : "New repair request",
        data.referenceId,
        [
          ["Resident", t.tenantName],
          ["Phone", t.phone],
          ["Flat", t.propertyReference],
          ["Issue", t.issueCategory],
          ["Details", t.description],
          ["Best time", t.preferredWindow],
          ["Photo", driveUrl],
        ]
      );

      return jsonResponse({ ok: true, referenceId: data.referenceId }, 200);
    }

    if (data.kind === "callback_request") {
      var callbackSheet = getOrCreateSheet(ss, "CallbackRequests", [
        "Reference ID",
        "Received At",
        "Full Name",
        "Phone",
        "Locality",
        "WhatsApp Consent",
        "Source Page",
      ]);

      var c = data.payload || {};
      appendSafeRow(callbackSheet, [
        data.referenceId,
        data.receivedAt,
        c.fullName || "",
        c.phone || "",
        c.locality || "",
        c.whatsappConsent ? "Yes" : "No",
        c.sourcePage || "",
      ]);
      sendAlert("New callback request", data.referenceId, [
        ["Name", c.fullName],
        ["Phone", c.phone],
        ["Locality", c.locality],
      ]);

      return jsonResponse({ ok: true, referenceId: data.referenceId }, 200);
    }

    if (data.kind === "crm_lead") {
      var leadSheet = getOrCreateSheet(ss, "Leads", [
        "Reference ID",
        "Received At",
        "Lead Type",
        "Full Name",
        "Phone",
        "Email",
        "Locality",
        "Configuration",
        "Owner Location",
        "Urgency",
        "Priority",
        "Score",
        "Coordinator",
        "Source Page",
        "Notes",
        "Details",
      ]);

      var l = data.input || {};
      appendSafeRow(leadSheet, [
        data.referenceId,
        data.receivedAt,
        l.leadType || "",
        l.fullName || "",
        l.phone || "",
        l.email || "",
        l.locality || "",
        l.configuration || "",
        l.ownerLocation || "",
        l.urgency || "",
        data.priority || "",
        data.score || "",
        data.coordinator || "",
        l.sourcePage || "",
        l.notes || "",
        JSON.stringify(l.metadata || {}),
      ]);
      // Owner enquiries and callbacks also arrive as their own kind, which sends the alert.
      if (l.leadType !== "owner_enquiry" && l.leadType !== "quick_callback") {
        sendAlert("New lead (" + data.priority + " priority)", data.referenceId, [
          ["Form", l.leadType],
          ["Name", l.fullName],
          ["Phone", l.phone],
          ["Email", l.email],
          ["Locality", l.locality],
          ["Urgency", l.urgency],
          ["Notes", l.notes],
          ["Assigned to", data.coordinator],
        ]);
      }

      return jsonResponse({ ok: true, referenceId: data.referenceId }, 200);
    }

    return jsonResponse({ ok: false, error: "Unsupported kind" }, 400);
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) }, 500);
  }
}

/** Stores customer text as plain text, so "+91..." or "=..." is never run as a formula. */
function appendSafeRow(sheet, values) {
  sheet.appendRow(
    values.map(function (value) {
      return typeof value === "string" && /^[=+\-@\t\r]/.test(value)
        ? "'" + value
        : value;
    })
  );
}

/** Emails ALERT_EMAIL. The row is already saved, so a mail failure must not reject it. */
function sendAlert(title, referenceId, fields) {
  var recipient =
    PropertiesService.getScriptProperties().getProperty("ALERT_EMAIL");
  if (!recipient) return;
  var body = fields
    .filter(function (field) {
      return field[1];
    })
    .map(function (field) {
      return field[0] + ": " + field[1];
    })
    .join("\n");
  try {
    MailApp.sendEmail(recipient, "Ibhan: " + title + " " + referenceId, body);
  } catch (err) {
    console.error("Alert email failed for " + referenceId + ": " + err);
  }
}

function getOrCreateSheet(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
