/**
 * 系統設定。
 * LINE Channel ID 與 LIFF ID 本來就會出現在網頁中，可以公開。
 * 試算表 ID 不寫在這裡：從試算表的「擴充功能 → Apps Script」建立專案時會自動取得；
 * 若使用獨立專案，請在「專案設定 → 指令碼屬性」新增 SPREADSHEET_ID。
 */
var CONFIG = {
  LINE_CHANNEL_ID: '2013500110',
  LIFF_ID: '2013500110-5JqmKZxE',
  TIME_ZONE: 'Asia/Taipei',
  SESSION_SECONDS: 21600, // 6 小時，每次使用會延長
  LOCK_WAIT_MS: 15000,
  MAX: { LIST_NAME: 60, DESCRIPTION: 200, ITEM_NAME: 80, QUANTITY: 60, NOTE: 200 },
  ICONS: ['cart', 'cup', 'plane', 'gift', 'food']
};

var SCHEMA = {
  Lists: ['LIST_ID', 'LIST_NAME', 'DESCRIPTION', 'ICON', 'CREATED_BY', 'CREATED_AT', 'UPDATED_AT', 'STATUS', 'DUPLICATE_CHECK'],
  Wishlist: ['ITEM_ID', 'LIST_ID', 'ITEM_NAME', 'QUANTITY', 'NOTE', 'USER_ID', 'USER_NAME', 'CREATED_AT', 'UPDATED_AT', 'IS_DELETED'],
  Users: ['USER_ID', 'LINE_USER_ID', 'USER_NAME', 'PICTURE_URL', 'CREATED_AT', 'UPDATED_AT', 'STATUS'],
  Activity_Log: ['LOG_ID', 'USER_ID', 'LIST_ID', 'ITEM_ID', 'ACTION', 'DETAILS', 'CREATED_AT']
};
