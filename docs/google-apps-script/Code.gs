/**
 * Ibhan Property Management — Google Apps Script Webhook (S06)
 *
 * Deploy as a Web App ("Execute as: Me", "Who has access: Anyone")
 * and configure Script Properties:
 *   - SPREADSHEET_ID: Target Google Sheet ID
 *   - DRIVE_FOLDER_ID: Target Google Drive Folder ID for tenant issue photos
 *   - WEBHOOK_SECRET: Must match SUBMISSION_WEBHOOK_SECRET in Next.js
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
      ownerSheet.appendRow([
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

      tenantSheet.appendRow([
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

      return jsonResponse({ ok: true, referenceId: data.referenceId }, 200);
    }

    return jsonResponse({ ok: false, error: "Unsupported kind" }, 400);
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) }, 500);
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
