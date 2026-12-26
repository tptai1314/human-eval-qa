/**
 * SplitSecret Blind Human Evaluation — Google Apps Script Backend
 *
 * Huong dan nhanh:
 * 1. Tao 1 Google Sheet moi (sheets.new)
 * 2. Vao menu: Tien ich mo rong (Extensions) -> Apps Script
 * 3. Xoa code mac dinh, dan toan bo file nay vao va Luu (Ctrl+S)
 * 4. Bam Trien khai (Deploy) -> Tuy chon trien khai moi (New deployment)
 *    - Loai: Ung dung web (Web app)
 *    - Thuc thi voi tu cach: Toi (Me)
 *    - Nguoi co quyen truy cap: Bat ky ai (Anyone)
 * 5. Copy URL Web App (.../exec) va dan vao bien SUBMIT_ENDPOINT trong file index.html
 * 6. Tai lai trang Google Sheet -> se co menu "SplitSecret Export" de tai file
 *    human_ratings.json / human_ratings_<rater_id>.json y chang mau ban dau!
 */

const SHEET_NAME = "KetQuaDanhGia_HE2_101";
const ITEM_PREFIX = "HE2-";
const TOTAL_ITEMS = 101;

function getItemIds_() {
  const ids = [];
  for (let i = 1; i <= TOTAL_ITEMS; i++) {
    ids.push(ITEM_PREFIX + String(i).padStart(3, "0"));
  }
  return ids;
}

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    const headers = [
      "ThoiGianGui (VN)",
      "Session ID",
      "TenNguoiCham",
      "Rater ID",
      "SoCauDaCham",
      "TongSoCau"
    ].concat(getItemIds_()).concat(["Raw JSON"]);

    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight("bold")
      .setBackground("#e8f0fe");
  }

  return sheet;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Them menu "SplitSecret Export" ngay tren thanh cong cu Google Sheets
 * de bam 1 nut tai ve cac file human_ratings*.json y chang mau annotate.html.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("SplitSecret Export")
    .addItem("Tai file human_ratings*.json (y chang mau goc)", "showExportDialog")
    .addToUi();
}

/**
 * Kiem tra nhanh: Mo URL Web App tren trinh duyet se thay thong bao hoat dong.
 */
function doGet() {
  return jsonResponse_({
    ok: true,
    service: "SplitSecret Human Evaluation Receiver",
    sheet: SHEET_NAME,
    item_prefix: ITEM_PREFIX,
    total_items: TOTAL_ITEMS
  });
}

/**
 * Nhan du lieu JSON tu trang web index.html va ghi vao Google Sheet.
 * Neu cung 1 nguoi cham sua diem va gui lai (cung session_id), se tu cap nhat dung dong cu.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: "Empty request body" });
    }

    const data = JSON.parse(e.postData.contents);
    const ratings = data.ratings || {};
    const itemIds = getItemIds_();

    const sessionId = String(data.session_id || ("ss_" + Date.now()));
    const raterName = String(data.rater_name || data.rater_id || "unknown");
    const raterId = String(data.rater_id || "rater_1");
    const totalItems = Number(data.total_items || TOTAL_ITEMS);
    const exportedAt = data.exported_at || new Date().toISOString();

    const cleanRatings = {};
    const scoreCols = itemIds.map(function (id) {
      const v = Number(ratings[id]);
      if (v >= 1 && v <= 5) {
        cleanRatings[id] = v;
        return v;
      }
      return "";
    });
    const ratedCount = Object.keys(cleanRatings).length;

    // Luu JSON dung CHINH XAC 5 truong cua file annotate.html ban dau
    const exactOriginalObj = {
      rater_id: raterId,
      exported_at: exportedAt,
      total_items: totalItems,
      rated_count: ratedCount,
      ratings: cleanRatings
    };
    const cleanJson = JSON.stringify(exactOriginalObj);

    const timestampVN = Utilities.formatDate(
      new Date(),
      "Asia/Ho_Chi_Minh",
      "yyyy-MM-dd HH:mm:ss"
    );

    const rowValues = [
      timestampVN,
      sessionId,
      raterName,
      raterId,
      ratedCount,
      totalItems
    ].concat(scoreCols).concat([cleanJson]);

    const sheet = getOrCreateSheet_();
    const lastRow = sheet.getLastRow();

    // Tim xem session_id nay da nop truoc do chua -> cap nhat thay vi tao dong trung
    let existingRow = -1;
    if (lastRow >= 2) {
      const sessionCol = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
      for (let r = 0; r < sessionCol.length; r++) {
        if (String(sessionCol[r][0]) === sessionId) {
          existingRow = r + 2;
          break;
        }
      }
    }

    let action = "inserted";
    let targetRow = lastRow + 1;
    if (existingRow !== -1) {
      sheet.getRange(existingRow, 1, 1, rowValues.length).setValues([rowValues]);
      action = "updated";
      targetRow = existingRow;
    } else {
      sheet.appendRow(rowValues);
    }

    return jsonResponse_({
      ok: true,
      action: action,
      row: targetRow,
      rated_count: ratedCount,
      received_at: timestampVN
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Doc du lieu tu sheet va tao danh sach file JSON dung chuan annotate.html:
 * {
 *   "rater_id": "...",
 *   "exported_at": "...",
 *   "total_items": 101,
 *   "rated_count": 101,
 *   "ratings": { "HE2-001": 5, ... }
 * }
 */
function getExportRecords_() {
  const sheet = getOrCreateSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const itemIds = getItemIds_();
  const totalCols = 6 + TOTAL_ITEMS + 1;
  const rows = sheet.getRange(2, 1, lastRow - 1, totalCols).getValues();

  const usedFilenames = {};
  return rows.map(function (row) {
    const raterName = String(row[2] || "");
    const raterId = String(row[3] || "rater_1").trim() || "rater_1";
    const totalItems = Number(row[5] || TOTAL_ITEMS);
    const rawJsonStr = String(row[6 + TOTAL_ITEMS] || "");

    let exportedAt = new Date().toISOString();
    try {
      const parsed = JSON.parse(rawJsonStr);
      if (parsed && parsed.exported_at) exportedAt = parsed.exported_at;
    } catch (_) {}

    // Doc truc tiep tu cac cot diem HE2-001..HE2-101 (neu ban sua tay tren Sheet cung tu dong cap nhat)
    const ratings = {};
    for (let i = 0; i < itemIds.length; i++) {
      const v = Number(row[6 + i]);
      if (v >= 1 && v <= 5) {
        ratings[itemIds[i]] = v;
      }
    }

    const exactObj = {
      rater_id: raterId,
      exported_at: exportedAt,
      total_items: totalItems,
      rated_count: Object.keys(ratings).length,
      ratings: ratings
    };

    let baseName = raterId === "rater_1" ? "human_ratings" : ("human_ratings_" + raterId);
    let filename = baseName + ".json";
    if (usedFilenames[filename]) {
      usedFilenames[filename] += 1;
      filename = baseName + "_" + usedFilenames[filename] + ".json";
    } else {
      usedFilenames[filename] = 1;
    }

    return {
      rater_name: raterName || raterId,
      rater_id: raterId,
      rated_count: exactObj.rated_count,
      total_items: exactObj.total_items,
      filename: filename,
      content: JSON.stringify(exactObj, null, 2)
    };
  });
}

/**
 * Mo hop thoai ngay trong Google Sheets de tai tung file hoac tai tat ca file JSON chuan.
 */
function showExportDialog() {
  const records = getExportRecords_();
  const payloadJson = JSON.stringify(records).replace(/</g, "\\u003c");

  const html = HtmlService.createHtmlOutput(
    '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' +
    'body{font-family:system-ui,-apple-system,sans-serif;margin:16px;color:#0f172a;font-size:14px;}' +
    'h3{margin:0 0 8px 0;}p{margin:0 0 12px 0;color:#475569;font-size:13px;}' +
    'table{width:100%;border-collapse:collapse;margin-bottom:14px;}' +
    'th,td{border:1px solid #dbe3ef;padding:8px;text-align:left;font-size:13px;}' +
    'th{background:#f1f5f9;}' +
    'button{padding:7px 12px;border-radius:7px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-weight:600;}' +
    'button.primary{background:#2563eb;color:#fff;border-color:#2563eb;}' +
    '.top-actions{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;}' +
    '</style></head><body>' +
    '<h3>Xuất file JSON y chang mẫu annotate.html</h3>' +
    '<p>Mỗi file có đúng 5 trường: <code>rater_id</code>, <code>exported_at</code>, <code>total_items</code>, <code>rated_count</code>, <code>ratings</code>.</p>' +
    '<div class="top-actions"><span id="count-info"></span><button class="primary" id="btn-all">Tải tất cả file JSON</button></div>' +
    '<div id="list"></div>' +
    '<script>' +
    'const records=' + payloadJson + ';' +
    'function dl(rec){const b=new Blob([rec.content],{type:"application/json;charset=utf-8"});const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download=rec.filename;a.click();URL.revokeObjectURL(u);}' +
    'document.getElementById("count-info").textContent="Tổng số bài nộp: "+records.length;' +
    'if(!records.length){document.getElementById("list").innerHTML="<p>Chưa có bài đánh giá nào trong sheet ' + SHEET_NAME + '.</p>";document.getElementById("btn-all").disabled=true;}else{' +
    'let h="<table><thead><tr><th>Người chấm</th><th>Số câu</th><th>Tên file xuất</th><th></th></tr></thead><tbody>";' +
    'records.forEach((r,i)=>{h+="<tr><td>"+r.rater_name+"</td><td>"+r.rated_count+"/"+r.total_items+"</td><td><code>"+r.filename+"</code></td><td><button onclick=\\"dl(records["+i+"])\\">Tải</button></td></tr>";});' +
    'h+="</tbody></table>";document.getElementById("list").innerHTML=h;' +
    'document.getElementById("btn-all").onclick=function(){records.forEach((r,i)=>setTimeout(()=>dl(r),i*250));};}' +
    '</script></body></html>'
  ).setWidth(620).setHeight(440);

  SpreadsheetApp.getUi().showModalDialog(html, "SplitSecret — Xuất file JSON chuẩn");
}
