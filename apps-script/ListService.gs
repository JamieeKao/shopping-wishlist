/** 採買清單。 */
function getLists_(user) {
  var stats = {};
  readTable_('Wishlist').rows.forEach(function (i) {
    var s = stats[i.LIST_ID] || (stats[i.LIST_ID] = { count: 0, last: 0 });
    if (!isTrue_(i.IS_DELETED)) s.count++;
    s.last = Math.max(s.last, new Date(i.UPDATED_AT).getTime() || 0);
  });
  var users = usersById_();
  return readTable_('Lists').rows
    .filter(function (l) { return l.STATUS !== 'DELETED'; })
    .map(function (l) { return publicList_(l, user, users, stats[l.LIST_ID]); })
    .sort(function (a, b) { return a.lastActivityAt < b.lastActivityAt ? 1 : -1; });
}

function getListDetail_(user, listId) {
  var list = requireList_(listId);
  var items = readTable_('Wishlist').rows.filter(function (i) { return i.LIST_ID === list.LIST_ID; });
  var visible = items.filter(function (i) { return !isTrue_(i.IS_DELETED); });
  var last = items.reduce(function (t, i) { return Math.max(t, new Date(i.UPDATED_AT).getTime() || 0); }, 0);
  var users = usersById_();
  return {
    list: publicList_(list, user, users, { count: visible.length, last: last }),
    items: visible.map(function (i) { return publicItem_(i, user, users); })
  };
}

function createList_(user, p) {
  var input = listInput_(p);
  var list = {
    LIST_ID: newId_('L'), LIST_NAME: input.LIST_NAME, DESCRIPTION: input.DESCRIPTION, ICON: input.ICON,
    CREATED_BY: user.USER_ID, CREATED_AT: now_(), UPDATED_AT: now_(), STATUS: 'ACTIVE',
    DUPLICATE_CHECK: input.DUPLICATE_CHECK
  };
  insertRecord_('Lists', list);
  logActivity_(user, 'CREATE_LIST', list.LIST_ID, '', list.LIST_NAME);
  return { listId: list.LIST_ID };
}

function updateList_(user, p) {
  var list = requireList_(p.listId);
  requireListOwner_(list, user);
  requireActive_(list);
  requireUnchanged_(list, p.updatedAt);
  var input = listInput_(p);
  input.UPDATED_AT = now_();
  updateRecord_('Lists', list, input);
  logActivity_(user, 'UPDATE_LIST', list.LIST_ID, '', input.LIST_NAME);
  return {};
}

function updateListStatus_(user, p) {
  var list = requireList_(p.listId);
  requireListOwner_(list, user);
  requireActive_(list); // 只允許從 ACTIVE 變更，且不能恢復
  if (p.status !== 'CLOSED' && p.status !== 'CANCELLED') fail_('INVALID_STATUS', '無法變更成這個狀態。');
  updateRecord_('Lists', list, { STATUS: p.status, UPDATED_AT: now_() });
  logActivity_(user, p.status === 'CLOSED' ? 'CLOSE_LIST' : 'CANCEL_LIST', list.LIST_ID, '', '');
  return {};
}

function deleteList_(user, p) {
  var list = requireList_(p.listId);
  requireListOwner_(list, user);
  if (list.STATUS === 'ACTIVE') fail_('LIST_ACTIVE', '進行中的清單不能刪除，請先結單或取消。');
  updateRecord_('Lists', list, { STATUS: 'DELETED', UPDATED_AT: now_() });
  logActivity_(user, 'DELETE_LIST', list.LIST_ID, '', '');
  return {};
}

function getListShareUrl_(listId) {
  return { url: 'https://liff.line.me/' + CONFIG.LIFF_ID + '?list=' + encodeURIComponent(requireList_(listId).LIST_ID) };
}

function listInput_(p) {
  var name = cleanText_(p.name, CONFIG.MAX.LIST_NAME, '清單名稱');
  if (!name) fail_('NAME_REQUIRED', '請輸入清單名稱。');
  return {
    LIST_NAME: name,
    DESCRIPTION: cleanText_(p.description, CONFIG.MAX.DESCRIPTION, '清單描述'),
    ICON: CONFIG.ICONS.indexOf(p.icon) >= 0 ? p.icon : 'cart',
    DUPLICATE_CHECK: p.duplicateCheck !== false
  };
}

function usersById_() {
  var map = {};
  readTable_('Users').rows.forEach(function (u) { map[u.USER_ID] = u; });
  return map;
}

function publicList_(l, user, users, stats) {
  var owner = users[l.CREATED_BY];
  var s = stats || { count: 0, last: 0 };
  return {
    id: String(l.LIST_ID), name: String(l.LIST_NAME), description: String(l.DESCRIPTION), icon: l.ICON || 'cart',
    owner: owner ? publicUser_(owner) : { name: '未知使用者', picture: '' },
    isOwner: l.CREATED_BY === user.USER_ID,
    createdAt: iso_(l.CREATED_AT), updatedAt: iso_(l.UPDATED_AT),
    lastActivityAt: iso_(new Date(Math.max(s.last, new Date(l.UPDATED_AT).getTime() || 0))),
    status: l.STATUS, duplicateCheck: isTrue_(l.DUPLICATE_CHECK), count: s.count
  };
}
