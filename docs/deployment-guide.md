# 部署與更新

## 一、第一次部署

### 1. 試算表
把 `Shopping_System.xlsx` 上傳到 Google Drive，用 Google 試算表開啟，選「檔案 → 另存為 Google 試算表」。共用維持「限制」。

### 2. Apps Script
1. 在試算表選「擴充功能 → Apps Script」。
2. 刪除編輯器原有的程式碼，貼上 `AppsScript_all_in_one.gs` 的全部內容並儲存（內容與 `apps-script/` 的所有 `.gs` 檔相同）。
3. 上方函式選 `setup`，按「執行」，並完成 Google 授權。
4. 選「部署 → 新增部署作業」，類型選「網頁應用程式」：
   - 執行身分：我
   - 誰可以存取：**所有人**（不是「所有已登入 Google 帳戶的使用者」）
5. 複製結尾是 `/exec` 的網址。用無痕視窗打開，看到 `"success":true` 就是正常。

沒有「所有人」選項，代表公司或學校帳號的政策不允許匿名存取，請改用個人 Google 帳號，或請管理員開放。

### 3. GitHub Pages
1. 上傳 `index.html`、`assets`、`apps-script`、`docs`、`README.md`。
2. 編輯 `assets/config.js`，把 `/exec` 網址貼到 `API_URL` 的引號中。
3. 「Settings → Pages」，Source 選「Deploy from a branch」，Branch 選 `main`、`/ (root)`，按 Save。

### 4. LINE
1. LIFF 的 Endpoint URL 設為 GitHub Pages 網址，結尾要有 `/`。Scopes 勾 `openid`、`profile`。
2. 開啟 shareTargetPicker，「分享到 LINE」才能使用。
3. 測試完成後，把 channel 從 Developing 改為 Published，其他人才能登入。改了就不能退回。

系統入口：`https://liff.line.me/2013500110-5JqmKZxE`

## 二、更新

**前端**：在 GitHub 修改或重新上傳檔案，幾分鐘後生效。

**後端**：貼上新程式碼並儲存，再選「部署 → 管理部署作業 → 編輯（鉛筆）→ 版本：新版本 → 部署」。這樣網址不會變。**不要**按「新增部署作業」，那會產生新網址。

**開發、測試、正式**
- 開發：在編輯器修改並儲存，還不影響正式版。
- 測試：「部署 → 測試部署作業」提供 `/dev` 網址，只有專案編輯者能用。要完整測試，請另外複製一份試算表與專案。
- 正式：管理部署作業中的 `/exec` 版本。發生問題時，可在同一處改回舊版本。

## 三、使用 clasp（選用）
需要 Node.js，並在 https://script.google.com/home/usersettings 開啟 Apps Script API。

```bash
npm install -g @google/clasp
clasp login
git clone https://github.com/JamieeKao/shopping-wishlist.git
cd shopping-wishlist
cp .clasp.json.example .clasp.json   # 填入「專案設定」中的指令碼 ID
clasp push                           # 上傳 apps-script/ 內的程式
clasp deployments                    # 查詢正式版的部署 ID
clasp deploy -i 部署ID -d "更新說明"   # 更新同一個部署，網址不變
git add . && git commit -m "更新說明" && git push
```

`clasp push` 會用本機檔案取代線上專案的所有檔案。若之前是貼上單一檔案，推送後會變成分開的檔案，功能相同。

## 四、常見問題
| 狀況 | 處理 |
|---|---|
| 顯示「系統還沒設定完成」 | `assets/config.js` 的 `API_URL` 還是空的 |
| 顯示「目前連不上資料」 | 確認 `/exec` 網址正確，且存取權是「所有人」 |
| LINE 登入失敗 | 確認 LIFF 的 Endpoint URL 與 GitHub Pages 網址相同；channel 仍是 Developing 時，只有管理員和測試人員能登入 |
| 改了後端但沒有變化 | 沒有在「管理部署作業」建立新版本 |
| 想知道錯誤細節 | Apps Script 左側「執行項目」 |
