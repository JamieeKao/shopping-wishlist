/** 許願項目。 */
function createWishlistItem_(user, p) {
  var list = requireList_(p.listId);
  requireActive_(list);
  var input = itemInput_(p);
  requireDuplicateConfirmed_(list, input.ITEM_NAME, '', p.confirmedDuplicateIds);
  var item = {
    ITEM_ID: newId_('I'), LIST_ID: list.LIST_ID, ITEM_NAME: input.ITEM_NAME, QUANTITY: input.QUANTITY, NOTE: input.NOTE,
    USER_ID: user.USER_ID, USER_NAME: String(user.USER_NAME), CREATED_AT: now_(), UPDATED_AT: now_(), IS_DELETED: false
  };
  insertRecord_('Wishlist', item);
  logActivity_(user, 'CREATE_ITEM', list.LIST_ID, item.ITEM_ID, item.ITEM_NAME);
  return { itemId: item.ITEM_ID };
}

function updateWishlistItem_(user, p) {
  var item = requireItem_(p.itemId, user);
  var list = requireList_(item.LIST_ID);
  requireActive_(list);
  requireUnchanged_(item, p.updatedAt);
  var input = itemInput_(p);
  if (normalizeName_(input.ITEM_NAME) !== normalizeName_(item.ITEM_NAME)) {
    requireDuplicateConfirmed_(list, input.ITEM_NAME, item.ITEM_ID, p.confirmedDuplicateIds);
  }
  input.UPDATED_AT = now_();
  updateRecord_('Wishlist', item, input);
  logActivity_(user, 'UPDATE_ITEM', list.LIST_ID, item.ITEM_ID, input.ITEM_NAME);
  return {};
}

function deleteWishlistItem_(user, p) {
  var item = requireItem_(p.itemId, user);
  var list = requireList_(item.LIST_ID);
  requireActive_(list);
  updateRecord_('Wishlist', item, { IS_DELETED: true, UPDATED_AT: now_() });
  logActivity_(user, 'DELETE_ITEM', list.LIST_ID, item.ITEM_ID, String(item.ITEM_NAME));
  return {};
}

function itemInput_(p) {
  var name = cleanText_(p.name, CONFIG.MAX.ITEM_NAME, '物品名稱');
  if (!name) fail_('NAME_REQUIRED', '請輸入物品名稱。');
  return {
    ITEM_NAME: name,
    QUANTITY: cleanText_(p.quantity, CONFIG.MAX.QUANTITY, '數量或規格'),
    NOTE: cleanText_(p.note, CONFIG.MAX.NOTE, '備註')
  };
}

function publicItem_(i, user, users) {
  var owner = users[i.USER_ID];
  return {
    id: String(i.ITEM_ID), name: String(i.ITEM_NAME), quantity: String(i.QUANTITY), note: String(i.NOTE),
    userName: String(i.USER_NAME), picture: owner ? owner.PICTURE_URL : '',
    isMine: i.USER_ID === user.USER_ID, updatedAt: iso_(i.UPDATED_AT)
  };
}
