# API 設計

前端以 `POST` 把 JSON 傳到 Apps Script 的 `/exec`。Content-Type 用 `text/plain`，因為 Apps Script 不支援瀏覽器的預檢請求。

```json
{ "action": "createWishlistItem", "session": "…", "params": { }, "requestId": "…" }
```

成功：`{ "success": true, "message": "操作成功", "data": {} }`
失敗：`{ "success": false, "message": "…", "errorCode": "LIST_CLOSED" }`

## 身分
`login` 接收 LINE 的 ID token（過期時改用 access token），由後端向 LINE 驗證並確認屬於本 channel，再發出 6 小時的 session，使用中會自動延長。它取代規格中的 `registerUser` 與 `updateUser`。

| 類別 | action |
|---|---|
| 使用者 | login、getUser |
| 清單 | getLists、getListById、createList、updateList、updateListStatus、deleteList、getListShareUrl |
| 許願 | getWishlist、createWishlistItem、updateWishlistItem、deleteWishlistItem、checkDuplicateItem |
| 系統 | healthCheck |

- 所有寫入都在 LockService 鎖定中，重新讀取並檢查身分、擁有者、清單狀態和重複物品。
- 相同 `requestId` 在 10 分鐘內只執行一次，避免重複點擊造成重複資料。
- 重複物品回傳 `DUPLICATE_ITEM` 與既有許願；確認後以 `confirmedDuplicateIds` 再送一次。
- 讀取時帶上 `revision`，資料沒變會回傳 `unchanged: true`。

主要錯誤代碼：AUTH_REQUIRED、LOGIN_FAILED、FORBIDDEN、NAME_REQUIRED、TOO_LONG、DUPLICATE_ITEM、CONFLICT、LIST_NOT_FOUND、ITEM_NOT_FOUND、LIST_ACTIVE、LIST_CLOSED、LIST_CANCELLED、INVALID_STATUS、BUSY、SERVER_ERROR。
