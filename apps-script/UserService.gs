/** LINE 身分驗證與登入工作階段。前端傳來的名稱或使用者 ID 一律不採信。 */
function login_(params) {
  var profile = verifyLineIdentity_(params.idToken, params.accessToken);
  var user = findLineUser_(profile.id);
  if (!user || !isSameProfile_(user, profile)) {
    user = withLock_(function () { return saveLineUser_(profile); });
  }
  if (user.STATUS === 'INACTIVE') fail_('USER_INACTIVE', '這個帳號已停用，請聯絡系統管理者。');
  var session = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  CacheService.getScriptCache().put('session_' + sha256_(session), user.USER_ID, CONFIG.SESSION_SECONDS);
  return { session: session, user: publicUser_(user) };
}

function verifyLineIdentity_(idToken, accessToken) {
  if (idToken) {
    var res = UrlFetchApp.fetch('https://api.line.me/oauth2/v2.1/verify', {
      method: 'post',
      payload: { id_token: String(idToken), client_id: CONFIG.LINE_CHANNEL_ID },
      muteHttpExceptions: true
    });
    if (res.getResponseCode() === 200) {
      var claims = JSON.parse(res.getContentText());
      if (claims.sub && String(claims.aud) === CONFIG.LINE_CHANNEL_ID) {
        return { id: claims.sub, name: claims.name, picture: claims.picture };
      }
    }
  }
  if (accessToken) {
    // ID token 約一小時過期，過期時改驗證 access token，並確認它屬於本系統的 channel。
    var check = UrlFetchApp.fetch('https://api.line.me/oauth2/v2.1/verify?access_token=' + encodeURIComponent(accessToken), { muteHttpExceptions: true });
    if (check.getResponseCode() === 200) {
      var info = JSON.parse(check.getContentText());
      if (String(info.client_id) === CONFIG.LINE_CHANNEL_ID && info.expires_in > 0) {
        var me = UrlFetchApp.fetch('https://api.line.me/v2/profile', { headers: { Authorization: 'Bearer ' + accessToken }, muteHttpExceptions: true });
        if (me.getResponseCode() === 200) {
          var p = JSON.parse(me.getContentText());
          if (p.userId) return { id: p.userId, name: p.displayName, picture: p.pictureUrl };
        }
      }
    }
  }
  fail_('LOGIN_FAILED', 'LINE 登入沒有成功，請重新登入。');
}

function findLineUser_(lineUserId) {
  return readTable_('Users').rows.filter(function (u) { return u.LINE_USER_ID === lineUserId; })[0];
}

function profileFields_(profile) {
  return {
    USER_NAME: cleanText_(String(profile.name || '').slice(0, 60), 60, '名稱') || 'LINE 使用者',
    PICTURE_URL: /^https:\/\//.test(profile.picture || '') ? profile.picture : ''
  };
}

function isSameProfile_(user, profile) {
  var f = profileFields_(profile);
  return String(user.USER_NAME) === f.USER_NAME && user.PICTURE_URL === f.PICTURE_URL;
}

function saveLineUser_(profile) {
  var fields = profileFields_(profile);
  var user = findLineUser_(profile.id);
  if (!user) {
    user = { USER_ID: newId_('U'), LINE_USER_ID: profile.id, USER_NAME: fields.USER_NAME, PICTURE_URL: fields.PICTURE_URL, CREATED_AT: now_(), UPDATED_AT: now_(), STATUS: 'ACTIVE' };
    insertRecord_('Users', user);
    logActivity_(user, 'REGISTER_USER', '', '', '');
  } else if (!isSameProfile_(user, profile)) {
    fields.UPDATED_AT = now_();
    updateRecord_('Users', user, fields);
  }
  return user;
}

function publicUser_(user) {
  return { name: String(user.USER_NAME), picture: user.PICTURE_URL };
}
