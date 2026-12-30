/** 可以安全顯示給使用者的錯誤。其他錯誤一律轉成通用訊息。 */
function AppError(code, message, data) {
  this.name = 'AppError';
  this.code = code;
  this.message = message;
  this.data = data;
}

function fail_(code, message, data) {
  throw new AppError(code, message, data);
}

function newId_(prefix) {
  return prefix + Utilities.getUuid().replace(/-/g, '').slice(0, 12).toUpperCase();
}

/** 目前時間，去掉毫秒，確保寫入試算表後讀回來仍然相同。 */
function now_() {
  return new Date(Math.floor(Date.now() / 1000) * 1000);
}

function iso_(value) {
  var d = value instanceof Date ? value : new Date(value);
  return isNaN(d.getTime()) ? '' : d.toISOString();
}

function isTrue_(value) {
  return value === true || String(value).toUpperCase() === 'TRUE';
}

function sha256_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

/** 清理使用者輸入。開頭的 = 會被試算表當成公式，改用全形等號。 */
function cleanText_(value, max, label) {
  var text = value === undefined || value === null ? '' : String(value);
  text = text.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim();
  if (text.length > max) fail_('TOO_LONG', label + '最多 ' + max + ' 個字。');
  return text.replace(/^=/, '＝');
}

/** 重複比對用：去前後空白、合併連續空白、忽略英文大小寫。 */
function normalizeName_(name) {
  return String(name).trim().replace(/\s+/g, ' ').toLowerCase();
}
