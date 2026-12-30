# 採買清單 Collaborative Shopping Wishlist

多人共編的採買清單。用 LINE 登入，資料存在 Google Sheets，不需要租用伺服器。

| 部分 | 位置 | 說明 |
|---|---|---|
| 前端網頁 | `index.html`、`assets/` | GitHub Pages，使用 LINE LIFF 登入 |
| 後端 | `apps-script/` | Google Apps Script Web App |
| 資料庫 | Google Sheets `Shopping_System` | Lists、Wishlist、Users、Activity_Log |

## 開始使用
1. 依 [部署說明](docs/deployment-guide.md) 設定試算表、Apps Script、GitHub Pages 和 LINE。
2. 把 Apps Script 的網頁應用程式網址填入 `assets/config.js` 的 `API_URL`。

## 文件
- [部署與更新](docs/deployment-guide.md)
- [使用說明](docs/user-guide.md)
- [資料庫設計](docs/database-design.md)
- [API 設計](docs/api-design.md)
- [測試結果](docs/test-report.md)

## 不可以放進這個 Repository 的東西
試算表 ID、LINE Channel secret、`.clasp.json`、`.clasprc.json`，以及任何密碼。
