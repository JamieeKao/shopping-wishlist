/** 試算表讀寫。欄位依標題名稱對應，不依賴欄位順序。 */
var tableCache_ = {};
var spreadsheet_ = null;

function getSpreadsheet_() {
  if (spreadsheet_) return spreadsheet_;
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  spreadsheet_ = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet_) throw new Error('找不到試算表，請設定 SPREADSHEET_ID');
  return spreadsheet_;
}

function readTable_(name) {
  if (tableCache_[name]) return tableCache_[name];
  var sheet = getSpreadsheet_().getSheetByName(name);
  if (!sheet) throw new Error('缺少工作表：' + name);
  var values = sheet.getDataRange().getValues();
  var headers = values[0].map(String);
  SCHEMA[name].forEach(function (h) {
    if (headers.indexOf(h) < 0) throw new Error('工作表 ' + name + ' 缺少欄位：' + h);
  });
  var idColumn = headers.indexOf(SCHEMA[name][0]);
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    if (values[r][idColumn] === '') continue;
    var row = { _row: r + 1 };
    for (var c = 0; c < headers.length; c++) row[headers[c]] = values[r][c];
    rows.push(row);
  }
  tableCache_[name] = { sheet: sheet, headers: headers, rows: rows };
  return tableCache_[name];
}

function writeRow_(name, rowNumber, record) {
  var table = readTable_(name);
  var values = table.headers.map(function (h) { return record[h] === undefined ? '' : record[h]; });
  var formats = values.map(function (v) {
    return v instanceof Date ? 'yyyy-mm-dd hh:mm:ss' : (typeof v === 'boolean' ? 'General' : '@');
  });
  var range = table.sheet.getRange(rowNumber, 1, 1, values.length);
  range.setNumberFormats([formats]);
  range.setValues([values]);
  delete tableCache_[name];
}

function insertRecord_(name, record) {
  var sheet = readTable_(name).sheet;
  var next = sheet.getLastRow() + 1;
  if (next > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 200);
  writeRow_(name, next, record);
}

function updateRecord_(name, record, changes) {
  Object.keys(changes).forEach(function (k) { record[k] = changes[k]; });
  writeRow_(name, record._row, record);
}

/** 所有寫入都在鎖定中進行，並重新讀取最新資料。 */
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(CONFIG.LOCK_WAIT_MS)) fail_('BUSY', '目前使用的人比較多，請稍後再試一次。');
  try {
    tableCache_ = {};
    var result = fn();
    SpreadsheetApp.flush();
    bumpRevision_();
    return result;
  } finally {
    lock.releaseLock();
  }
}

/** 資料版本。沒有變動時，自動同步不必重讀試算表。 */
function getRevision_() {
  return CacheService.getScriptCache().get('revision') || bumpRevision_();
}

function bumpRevision_() {
  var revision = Utilities.getUuid();
  CacheService.getScriptCache().put('revision', revision, 21600);
  return revision;
}

function logActivity_(user, action, listId, itemId, details) {
  insertRecord_('Activity_Log', {
    LOG_ID: newId_('G'), USER_ID: user.USER_ID, LIST_ID: listId || '', ITEM_ID: itemId || '',
    ACTION: action, DETAILS: details || '', CREATED_AT: now_()
  });
}
