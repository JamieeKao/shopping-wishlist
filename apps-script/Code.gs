/** Web App 入口。前端以 POST 傳送 JSON：{ action, session, params, requestId } */
var READ_ACTIONS = {
  getUser: function (user) { return publicUser_(user); },
  getLists: function (user) { return { lists: getLists_(user) }; },
  getListById: function (user, p) { return getListDetail_(user, p.listId); },
  getWishlist: function (user, p) { return { items: getListDetail_(user, p.listId).items }; },
  getListShareUrl: function (user, p) { return getListShareUrl_(p.listId); },
  checkDuplicateItem: function (user, p) {
    return { duplicates: findDuplicates_(requireList_(p.listId), String(p.name || ''), p.itemId || '') };
  }
};

// 用函式包起來，避免 Apps Script 依檔案順序載入時找不到其他檔案的函式。
var WRITE_ACTIONS = {
  createList: function (user, p) { return createList_(user, p); },
  updateList: function (user, p) { return updateList_(user, p); },
  updateListStatus: function (user, p) { return updateListStatus_(user, p); },
  deleteList: function (user, p) { return deleteList_(user, p); },
  createWishlistItem: function (user, p) { return createWishlistItem_(user, p); },
  updateWishlistItem: function (user, p) { return updateWishlistItem_(user, p); },
  deleteWishlistItem: function (user, p) { return deleteWishlistItem_(user, p); }
};

function doGet() {
  return json_(handle_({ action: 'healthCheck' }));
}

function doPost(e) {
  var request;
  try {
    request = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ success: false, message: '請求格式不正確。', errorCode: 'BAD_REQUEST' });
  }
  return json_(handle_(request || {}));
}

function handle_(request) {
  tableCache_ = {};
  try {
    return { success: true, message: '操作成功', data: dispatch_(request) };
  } catch (err) {
    if (err instanceof AppError) {
      var out = { success: false, message: err.message, errorCode: err.code };
      if (err.data) out.data = err.data;
      return out;
    }
    console.error(err && err.stack ? err.stack : err); // 細節只留在 Apps Script 執行紀錄
    return { success: false, message: '系統暫時無法處理，請稍後再試一次。', errorCode: 'SERVER_ERROR' };
  }
}

function dispatch_(request) {
  var action = String(request.action || '');
  var p = request.params || {};
  if (action === 'healthCheck') {
    Object.keys(SCHEMA).forEach(readTable_);
    return { status: 'ok' };
  }
  if (action === 'login') return login_(p);

  var user = requireUser_(request.session);
  if (Object.prototype.hasOwnProperty.call(READ_ACTIONS, action)) {
    var revision = getRevision_();
    if (p.revision && p.revision === revision) return { unchanged: true, revision: revision };
    var data = READ_ACTIONS[action](user, p);
    data.revision = revision;
    return data;
  }
  if (Object.prototype.hasOwnProperty.call(WRITE_ACTIONS, action)) {
    return withLock_(function () { return runOnce_(user, request.requestId, function () { return WRITE_ACTIONS[action](user, p); }); });
  }
  fail_('UNKNOWN_ACTION', '不支援這個操作。');
}

/** 相同的 requestId 只執行一次，避免重複點擊或網路重試造成重複資料。 */
function runOnce_(user, requestId, fn) {
  if (!requestId) return fn();
  var cache = CacheService.getScriptCache();
  var key = 'request_' + sha256_(user.USER_ID + ':' + requestId);
  var saved = cache.get(key);
  if (saved) return JSON.parse(saved);
  var result = fn();
  cache.put(key, JSON.stringify(result), 600);
  return result;
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
