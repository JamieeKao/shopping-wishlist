// 與 Apps Script 後端溝通，以及 LINE 登入。
(function () {
  'use strict';
  const { LIFF_ID, API_URL } = window.APP_CONFIG;
  let session = '';
  let loginPromise = null;

  class ApiError extends Error {
    constructor(code, message, data) { super(message); this.code = code; this.data = data; }
  }

  async function post(body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      // 用純文字傳送，避免瀏覽器先送出 Apps Script 不支援的預檢請求。
      const res = await fetch(API_URL, {
        method: 'POST', body: JSON.stringify(body), credentials: 'omit', signal: controller.signal,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
      });
      const json = JSON.parse(await res.text());
      if (json.success) return json.data;
      throw new ApiError(json.errorCode, json.message, json.data);
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new ApiError('NETWORK', '目前連不上資料，請稍後再試一次。');
    } finally {
      clearTimeout(timer);
    }
  }

  function cleanUrl() {
    const list = new URLSearchParams(location.search).get('list');
    return location.origin + location.pathname + (list ? '?list=' + encodeURIComponent(list) : '');
  }

  function lineLogin() {
    if (liff.isInClient()) throw new ApiError('REOPEN', '登入已過期，請關閉這個畫面，再從 LINE 重新打開網址。');
    if (liff.isLoggedIn()) liff.logout();
    liff.login({ redirectUri: cleanUrl() });
    return new Promise(() => {}); // 頁面即將前往 LINE
  }

  async function start() {
    if (!API_URL) throw new ApiError('SETUP', '系統還沒設定完成：請在 assets/config.js 填入 API_URL。');
    if (!window.liff) throw new ApiError('LOGIN_FAILED', '無法載入 LINE 登入元件。');
    const query = new URLSearchParams(location.search);
    if (query.get('error')) {
      history.replaceState(null, '', cleanUrl());
      throw new ApiError(query.get('error') === 'access_denied' ? 'DENIED' : 'LOGIN_FAILED', '');
    }
    try { await liff.init({ liffId: LIFF_ID }); } catch (err) {
      console.error(err);
      throw new ApiError('LOGIN_FAILED', '');
    }
    if (!liff.isLoggedIn()) return lineLogin();
    return login();
  }

  function login() {
    if (!loginPromise) {
      loginPromise = post({ action: 'login', params: { idToken: liff.getIDToken(), accessToken: liff.getAccessToken() } })
        .then((data) => { session = data.session; return data.user; })
        .finally(() => { loginPromise = null; });
    }
    return loginPromise;
  }

  async function call(action, params, requestId) {
    const send = () => post({ action, session, params: params || {}, requestId });
    try {
      return await send();
    } catch (err) {
      if (err.code !== 'AUTH_REQUIRED') throw err;
      try { await login(); } catch (e) {
        if (e.code === 'LOGIN_FAILED') return lineLogin();
        throw e;
      }
      return send();
    }
  }

  window.Api = { start, call, lineLogin, ApiError, shareUrl: (id) => 'https://liff.line.me/' + LIFF_ID + (id ? '?list=' + encodeURIComponent(id) : '') };
})();
