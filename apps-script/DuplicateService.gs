/** 重複許願檢查：只比對同一張清單中沒有刪除的許願。 */
function findDuplicates_(list, itemName, exceptItemId) {
  if (!isTrue_(list.DUPLICATE_CHECK)) return [];
  var target = normalizeName_(itemName);
  return readTable_('Wishlist').rows.filter(function (i) {
    return i.LIST_ID === list.LIST_ID && !isTrue_(i.IS_DELETED) &&
      i.ITEM_ID !== exceptItemId && normalizeName_(i.ITEM_NAME) === target;
  }).map(function (i) {
    return { id: i.ITEM_ID, name: String(i.ITEM_NAME), quantity: String(i.QUANTITY), userName: String(i.USER_NAME) };
  });
}

/** 使用者確認過的重複項目可以通過；確認期間又出現新的重複時，會再問一次。 */
function requireDuplicateConfirmed_(list, itemName, exceptItemId, confirmedIds) {
  var confirmed = Array.isArray(confirmedIds) ? confirmedIds : [];
  var found = findDuplicates_(list, itemName, exceptItemId);
  var isNew = found.some(function (d) { return confirmed.indexOf(d.id) < 0; });
  if (isNew) fail_('DUPLICATE_ITEM', '這個物品已經有人許願！確認還要再許一次嗎？', { duplicates: found });
}
