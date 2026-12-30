/** 登入、擁有者與清單狀態檢查。 */
function requireUser_(session) {
  if (!session) fail_('AUTH_REQUIRED', '登入已過期，請重新登入。');
  var cache = CacheService.getScriptCache();
  var key = 'session_' + sha256_(String(session));
  var userId = cache.get(key);
  if (!userId) fail_('AUTH_REQUIRED', '登入已過期，請重新登入。');
  var user = readTable_('Users').rows.filter(function (u) { return u.USER_ID === userId; })[0];
  if (!user) fail_('AUTH_REQUIRED', '登入已過期，請重新登入。');
  if (user.STATUS === 'INACTIVE') fail_('USER_INACTIVE', '這個帳號已停用，請聯絡系統管理者。');
  cache.put(key, userId, CONFIG.SESSION_SECONDS);
  return user;
}

function requireList_(listId) {
  var list = readTable_('Lists').rows.filter(function (l) { return String(l.LIST_ID) === String(listId); })[0];
  if (!list || list.STATUS === 'DELETED') fail_('LIST_NOT_FOUND', '找不到這張清單，可能已經被刪除。');
  return list;
}

function requireActive_(list) {
  if (list.STATUS === 'CLOSED') fail_('LIST_CLOSED', '這張清單已經結單，只能查看。');
  if (list.STATUS !== 'ACTIVE') fail_('LIST_CANCELLED', '這張清單已經取消，只能查看。');
}

function requireListOwner_(list, user) {
  if (list.CREATED_BY !== user.USER_ID) fail_('FORBIDDEN', '只有清單建立者可以這樣做。');
}

function requireItem_(itemId, user) {
  var item = readTable_('Wishlist').rows.filter(function (i) { return String(i.ITEM_ID) === String(itemId); })[0];
  if (!item || isTrue_(item.IS_DELETED)) fail_('ITEM_NOT_FOUND', '找不到這筆許願，可能已經被刪除。');
  if (item.USER_ID !== user.USER_ID) fail_('FORBIDDEN', '只能修改或刪除自己的許願。');
  return item;
}

/** 同一筆資料在別的裝置改過時，避免互相覆蓋。 */
function requireUnchanged_(record, updatedAt) {
  if (updatedAt && iso_(record.UPDATED_AT) !== updatedAt) {
    fail_('CONFLICT', '這筆資料剛剛在其他地方改過，請確認最新內容後再修改。');
  }
}
