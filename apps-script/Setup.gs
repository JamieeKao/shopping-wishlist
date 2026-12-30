/**
 * 第一次部署前，在編輯器選擇 setup 並按「執行」。
 * 會檢查工作表與欄位、補上缺少的工作表、設定時區，並完成授權。可以重複執行，不會刪除資料。
 */
function setup() {
  var ss = getSpreadsheet_();
  ss.setSpreadsheetTimeZone(CONFIG.TIME_ZONE);
  Object.keys(SCHEMA).forEach(function (name) {
    if (ss.getSheetByName(name)) return;
    var sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]);
    sheet.setFrozenRows(1);
  });
  Object.keys(SCHEMA).forEach(readTable_);
  UrlFetchApp.fetch('https://api.line.me/oauth2/v2.1/verify?access_token=check', { muteHttpExceptions: true });
  console.log('設定完成，可以部署了。試算表：' + ss.getName());
}
