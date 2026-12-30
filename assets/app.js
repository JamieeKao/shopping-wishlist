// 採買清單主程式：首頁、清單明細、表單與自動同步。
(function () {
  'use strict';
  const { el, icon, avatar, chip, button, iconButton, field, openDialog, closeAll, busy, toast, formatDate, timeAgo } = window.UI;
  const root = document.getElementById('app');
  const SYNC_MS = 15000;
  const ICONS = [['cart', '超市'], ['cup', '飲料'], ['plane', '旅遊'], ['gift', '禮物'], ['food', '聚餐']];
  const state = { user: null, listId: null, data: null, revision: '', filter: 'ALL', query: '', view: 0, syncs: 0 };
  let refresh = () => {};
  let loading = false;
  let writes = 0;

  const newRequestId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random());

  // ---------- 啟動 ----------
  async function boot() {
    try {
      state.user = await Api.start();
      route();
      setInterval(() => { if (!document.hidden) load(true); }, SYNC_MS);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) load(true); });
      window.addEventListener('popstate', () => { closeAll(); route(); });
    } catch (err) {
      showStartError(err);
    }
  }

  function showStartError(err) {
    if (err.code === 'DENIED') return message('lock', '需要你的同意才能使用', '我們用你的 LINE 名稱和頭像，讓大家知道是誰許的願。不會讀取你的聊天內容。', '重新授權', () => location.reload());
    if (err.code === 'NETWORK' || err.code === 'SERVER_ERROR' || err.code === 'BUSY') return message('warn', '目前連不上資料', '請確認網路連線，稍後再試一次。', '再試一次', () => location.reload());
    if (err.code === 'SETUP' || err.code === 'USER_INACTIVE' || err.code === 'REOPEN') return message('lock', '目前無法使用', err.message);
    message('warn', 'LINE 登入沒有成功', '可能是網路不穩，或登入已經過期。請再試一次；如果還是不行，請回到 LINE 重新點網址。', '重新登入', () => {
      try { if (window.liff && liff.isLoggedIn() && !liff.isInClient()) liff.logout(); } catch (e) { /* 尚未初始化 */ }
      location.reload();
    });
  }

  function message(iconName, title, text, label, action) {
    root.replaceChildren(el('main', { class: 'message' }, icon(iconName, 64), el('h1', {}, title), el('p', { class: 'muted' }, text), label && button(label, 'primary', action)));
  }

  // ---------- 路由與同步 ----------
  function go(listId) {
    history.pushState(null, '', location.pathname + (listId ? '?list=' + encodeURIComponent(listId) : ''));
    route();
  }

  function route() {
    state.listId = new URLSearchParams(location.search).get('list');
    Object.assign(state, { data: null, revision: '', filter: 'ALL', query: '', syncs: 0 });
    state.view++;
    root.replaceChildren(el('div', { class: 'loading-page', role: 'status' }, '讀取中…'));
    window.scrollTo(0, 0);
    load(false);
  }

  async function load(isAuto) {
    if (isAuto && (loading || !state.data)) return;
    const view = state.view;
    const startedWrites = writes;
    loading = true;
    // 每四次自動同步完整讀取一次，直接在試算表修改的內容也會更新。
    const revision = isAuto && state.data && ++state.syncs % 4 !== 0 ? state.revision : '';
    try {
      const data = state.listId ? await Api.call('getListById', { listId: state.listId, revision }) : await Api.call('getLists', { revision });
      if (view !== state.view || startedWrites !== writes) return;
      const isFirst = !state.data;
      state.revision = data.revision;
      state.syncedAt = new Date();
      state.offline = false;
      if (data.unchanged) return updateSyncLine();
      state.data = data;
      if (isFirst) (state.listId ? renderDetail : renderHome)();
      refresh();
    } catch (err) {
      if (view !== state.view) return;
      if (err.code === 'LIST_NOT_FOUND') { closeAll(); state.view++; state.data = null; state.listId = null; refresh = () => {}; return notFound(); }
      if (err.code === 'REOPEN' || err.code === 'USER_INACTIVE') { closeAll(); return showStartError(err); }
      if (state.data) { state.offline = true; updateSyncLine(); } else message('warn', '目前連不上資料', '請確認網路連線，稍後再試一次。', '再試一次', route);
    } finally {
      loading = false;
    }
  }

  function notFound() {
    message('missing', '找不到這張清單', '網址可能不完整，或清單已經被建立者刪除。請向分享給你的人確認網址。', '回到清單首頁', () => go(null));
  }

  async function write(action, params, requestId) {
    writes++;
    try { return await Api.call(action, params, requestId); } finally { writes++; }
  }

  function syncLine() {
    return state.offline
      ? el('p', { class: 'sync offline' }, '目前連不上資料，會自動重試')
      : el('p', { class: 'sync' }, '最後同步 ' + state.syncedAt.toLocaleTimeString('zh-TW', { hour12: false }));
  }

  // 資料沒有變動時只更新同步時間，避免打斷正在操作的人。
  function updateSyncLine() {
    const line = root.querySelector('.sync');
    if (line) line.replaceWith(syncLine());
  }

  // ---------- 共用元件 ----------
  function tabs(options, onPick) {
    return el('div', { class: 'tabs', role: 'group', 'aria-label': '篩選' }, options.map(([key, label]) =>
      el('button', { type: 'button', 'aria-pressed': String(state.filter === key), onclick: () => { state.filter = key; onPick(); } }, label)));
  }

  function searchBox(label) {
    return el('label', { class: 'search' }, icon('search', 20),
      el('input', { type: 'search', placeholder: label, 'aria-label': label, value: state.query, oninput: (e) => { state.query = e.target.value; refresh(); } }));
  }

  const matches = (...texts) => {
    const q = state.query.trim().toLowerCase();
    return !q || texts.some((t) => t.toLowerCase().includes(q));
  };

  const userButton = () => el('button', { type: 'button', class: 'user-btn', onclick: openProfile }, avatar(state.user.name, state.user.picture, 32), el('span', {}, state.user.name));

  // ---------- 首頁 ----------
  function renderHome() {
    const tabBox = el('div'); const sync = el('div'); const cards = el('div', { class: 'cards' });
    root.replaceChildren(
      el('header', { class: 'topbar dark' }, el('div', { class: 'wrap' }, el('h1', {}, '採買清單'), iconButton('share', '分享首頁網址', () => openShare(null)), userButton())),
      el('main', { class: 'wrap home' },
        el('div', { class: 'toolbar' }, searchBox('搜尋清單'), tabBox, el('div', { class: 'cta' }, button('建立新清單', 'primary', () => openListForm(null), 'plus'))),
        sync, cards));
    refresh = () => {
      const lists = state.data.lists;
      const n = (s) => lists.filter((l) => l.status === s).length;
      tabBox.replaceChildren(tabs([['ALL', '全部 ' + lists.length], ['ACTIVE', '進行中 ' + n('ACTIVE')], ['CLOSED', '已結單 ' + n('CLOSED')], ['CANCELLED', '已取消 ' + n('CANCELLED')]], refresh));
      sync.replaceChildren(syncLine());
      const shown = lists.filter((l) => (state.filter === 'ALL' || l.status === state.filter) && matches(l.name, l.description));
      cards.replaceChildren(...(shown.length ? shown.map(listCard) : [empty(lists.length ? '沒有符合的清單' : '還沒有清單', lists.length ? '換個關鍵字或篩選條件試試。' : '建立第一張清單，再分享給大家。')]));
    };
  }

  function listCard(l) {
    return el('a', { class: 'card', href: location.pathname + '?list=' + encodeURIComponent(l.id), onclick: (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(l.id); } },
      el('span', { class: 'card-head' }, el('span', { class: 'tile ' + (l.status === 'ACTIVE' ? '' : 'off') }, icon(l.icon, 24)),
        el('span', { class: 'card-title' }, el('b', {}, l.name), l.description && el('span', { class: 'muted' }, l.description)), chip(l.status)),
      el('span', { class: 'card-foot muted' }, el('span', { class: 'who' }, avatar(l.owner.name, l.owner.picture), el('span', {}, l.owner.name + ' 建立於 ' + formatDate(l.createdAt), el('br'), timeAgo(l.lastActivityAt))),
        el('span', { class: 'count' }, el('b', {}, String(l.count)), ' 項許願')));
  }

  const empty = (title, text) => el('div', { class: 'empty' }, icon('cart', 48), el('b', {}, title), el('span', { class: 'muted' }, text));

  // ---------- 清單明細 ----------
  function renderDetail() {
    const banner = el('div'); const info = el('section', { class: 'info' }); const tabBox = el('div'); const rows = el('div', { class: 'items' });
    const sync = el('div'); const cta = el('div', { class: 'cta' });
    root.replaceChildren(
      el('header', { class: 'topbar' }, el('div', { class: 'wrap' }, iconButton('back', '回到所有清單', () => go(null)), el('p', { class: 'topbar-title' }, '清單明細'), iconButton('share', '分享清單', () => openShare(state.data.list)))),
      banner,
      el('main', { class: 'wrap detail' }, info, el('section', { class: 'content' }, el('div', { class: 'toolbar' }, tabBox, searchBox('搜尋物品名稱或備註'), cta), rows, sync)));
    refresh = () => {
      const { list, items } = state.data;
      const active = list.status === 'ACTIVE';
      banner.replaceChildren(...(active ? [] : [el('div', { class: 'banner ' + list.status.toLowerCase() }, el('div', { class: 'wrap' }, icon(list.status === 'CLOSED' ? 'lock' : 'x', 20), el('span', {}, list.status === 'CLOSED' ? '這張清單已結單，只能查看。' : '這張清單已取消，只能查看。')))]));
      info.replaceChildren(
        el('div', { class: 'info-head' }, el('span', { class: 'tile ' + (active ? '' : 'off') }, icon(list.icon, 24)),
          el('div', { class: 'info-text' }, el('h1', {}, list.name), list.description && el('p', {}, list.description),
            el('p', { class: 'muted by' }, avatar(list.owner.name, list.owner.picture, 22), list.owner.name + ' 建立於 ' + formatDate(list.createdAt)),
            el('p', { class: 'muted by' }, '重複許願提醒：' + (list.duplicateCheck ? '開啟' : '關閉'))), chip(list.status)),
        ...(active && list.isOwner ? [el('div', { class: 'actions' }, button('修改清單', 'secondary', () => openListForm(state.data.list)), button('結單', 'secondary', () => confirmStatus('CLOSED')), button('取消清單', 'secondary danger-text', () => confirmStatus('CANCELLED')))] : []));
      const mine = items.filter((i) => i.isMine).length;
      tabBox.replaceChildren(tabs([['ALL', '全部 ' + items.length], ['MINE', '我的許願 ' + mine], ['OTHERS', '別人的許願 ' + (items.length - mine)]], refresh));
      cta.replaceChildren(...(active ? [button('新增許願', 'primary', () => openItemForm(null), 'plus')] : list.isOwner ? [button('刪除清單', 'outline-danger', confirmDeleteList, 'trash')] : []));
      const shown = items.filter((i) => (state.filter === 'ALL' || i.isMine === (state.filter === 'MINE')) && matches(i.name, i.note));
      rows.replaceChildren(...(shown.length
        ? [el('div', { class: 'item item-head', 'aria-hidden': 'true' }, ['物品名稱', '數量或規格', '備註', '許願者', ''].map((t) => el('span', {}, t))), ...shown.map((i) => itemRow(i, active))]
        : [items.length ? empty('沒有符合的許願', '換個關鍵字或篩選條件試試。') : empty('還沒有人許願', active ? '新增第一個想買的物品吧。' : '這張清單沒有任何許願。')]));
      sync.replaceChildren(syncLine());
    };
  }

  function itemRow(i, active) {
    return el('div', { class: 'item' }, avatar(i.userName, i.picture),
      el('b', { class: 'i-name' }, i.name), el('span', { class: 'i-qty' }, i.quantity),
      el('span', { class: 'i-who' }, i.isMine ? el('b', {}, '我') : i.userName), el('span', { class: 'i-note' }, i.note),
      el('span', { class: 'i-act' }, active && i.isMine && [iconButton('edit', '修改' + i.name, () => openItemForm(i)), iconButton('trash', '刪除' + i.name, () => confirmDeleteItem(i), 'red')]));
  }

  // ---------- 清單操作 ----------
  function openListForm(list) {
    const requestId = newRequestId();
    openDialog('page', list ? '修改清單' : '建立新清單', (d) => {
      const name = field('清單名稱', { value: list ? list.name : '', placeholder: '例如：超市採買清單', required: true, max: 60 });
      const desc = field('清單描述', { value: list ? list.description : '', placeholder: '例如：什麼時候買、預算多少', max: 200, multiline: true });
      let picked = list ? list.icon : 'cart';
      const picks = ICONS.map(([k, label]) => el('button', { type: 'button', 'aria-label': label + '圖示', 'aria-pressed': String(k === picked), onclick: (e) => {
        picked = k; picks.forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      } }, icon(k, 26)));
      const check = el('input', { type: 'checkbox', id: 'dup-check' });
      check.checked = list ? list.duplicateCheck : true;
      const error = formError();
      const submit = button(list ? '儲存修改' : '建立清單', 'primary', () => busy(d, submit, async () => {
        name.setError(''); error.set('');
        if (!name.input.value.trim()) return name.setError('請輸入清單名稱。');
        const params = { name: name.input.value, description: desc.input.value, icon: picked, duplicateCheck: check.checked };
        await attempt(d, error, async () => {
          if (list) {
            await write('updateList', { ...params, listId: list.id, updatedAt: list.updatedAt }, requestId);
            d.close(); toast('清單已更新'); load(false);
          } else {
            const { listId } = await write('createList', params, requestId);
            d.close(); toast('清單已建立'); go(listId);
          }
        });
      }));
      return [dialogTop(list ? '修改清單' : '建立新清單', d), el('div', { class: 'form' }, error.box, name.box, desc.box,
        el('div', { class: 'field' }, el('div', { class: 'label' }, el('span', {}, '清單圖示'), el('span', { class: 'optional' }, '選填')), el('div', { class: 'icon-picks' }, picks)),
        el('div', { class: 'toggle' }, el('label', { for: 'dup-check' }, el('b', {}, '重複許願提醒'), el('span', { class: 'muted small' }, '有人許過同樣的物品時先問一聲')), check),
        el('div', { class: 'form-end' }, submit))];
    });
  }

  function confirmStatus(status) {
    const list = state.data.list;
    const closing = status === 'CLOSED';
    confirm({
      title: closing ? '要結單了嗎？' : '要取消這張清單嗎？',
      text: (closing ? '結單後' : '取消後') + '，所有人都只能查看，不能再新增、修改或刪除許願。' + (closing ? '結單後' : '取消後') + '無法恢復。',
      no: closing ? '先不要' : '保留清單', yes: closing ? '確認結單' : '確認取消', danger: !closing,
      run: (requestId) => write('updateListStatus', { listId: list.id, status }, requestId), done: closing ? '清單已結單' : '清單已取消'
    });
  }

  function confirmDeleteList() {
    const list = state.data.list;
    confirm({
      title: '要刪除這張清單嗎？', text: '刪除後，清單會從首頁消失，原本的分享網址也不能再打開。', no: '保留清單', yes: '刪除清單', danger: true,
      run: (requestId) => write('deleteList', { listId: list.id }, requestId), done: '清單已刪除', after: () => go(null)
    });
  }

  // ---------- 許願操作 ----------
  function openItemForm(item) {
    const listId = state.data.list.id;
    let requestId = newRequestId();
    openDialog('sheet', item ? '修改許願' : '新增許願', (d) => {
      const name = field('物品名稱', { value: item ? item.name : '', placeholder: '例如：雞蛋', required: true, max: 80 });
      const qty = field('數量或規格', { value: item ? item.quantity : '', placeholder: '例如：2 盒', max: 60 });
      const note = field('備註', { value: item ? item.note : '', placeholder: '例如：品牌、口味', max: 200 });
      const error = formError();
      const send = async (confirmedDuplicateIds) => {
        const params = { name: name.input.value, quantity: qty.input.value, note: note.input.value, confirmedDuplicateIds };
        if (item) await write('updateWishlistItem', { ...params, itemId: item.id, updatedAt: item.updatedAt }, requestId);
        else await write('createWishlistItem', { ...params, listId }, requestId);
        d.close(); toast(item ? '許願已更新' : '許願已新增'); load(false);
      };
      const trySend = (confirmed) => attempt(d, error, () => send(confirmed), (err) => {
        if (err.code !== 'DUPLICATE_ITEM') return false;
        askDuplicate(err.data.duplicates, (ids) => busy(d, submit, () => trySend(ids)));
        return true;
      });
      const submit = button(item ? '儲存修改' : '送出許願', 'primary', () => busy(d, submit, async () => {
        name.setError(''); error.set('');
        if (!name.input.value.trim()) return name.setError('請輸入物品名稱。');
        await trySend([]);
        submit.lastChild.textContent = error.shown() ? '再試一次' : submit.lastChild.textContent;
      }));
      // 內容改過就是新的一次送出
      [name, qty, note].forEach((f) => f.input.addEventListener('input', () => { requestId = newRequestId(); }));
      const form = el('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); submit.click(); } }, error.box, name.box, qty.box, note.box, el('div', { class: 'form-end' }, submit), el('input', { type: 'submit', hidden: true }));
      return [el('div', { class: 'sheet-top' }, el('h1', {}, item ? '修改許願' : '新增許願'), iconButton('x', '關閉', () => d.close())), form];
    });
  }

  function askDuplicate(duplicates, onYes) {
    openDialog('confirm', '已經有人許願！', (d) => [
      icon('warn', 40), el('h1', {}, '已經有人許願！'), el('p', {}, '這個物品已經有人許願！確認還要再許一次嗎？'),
      el('div', { class: 'dup' }, duplicates.slice(0, 5).map((x) => el('div', {}, el('b', {}, x.name), x.quantity && '　' + x.quantity, el('div', { class: 'small' }, '許願者：' + x.userName)))),
      el('div', { class: 'row' }, button('取消', 'secondary', () => d.close()), button('確定', 'primary', () => { d.close(); onYes(duplicates.map((x) => x.id)); }))]);
  }

  function confirmDeleteItem(item) {
    confirm({
      title: '刪除「' + item.name + '」？', text: '刪除後，這筆許願不會再出現在清單上。', no: '保留', yes: '刪除許願', danger: true,
      run: (requestId) => write('deleteWishlistItem', { itemId: item.id }, requestId), done: '許願已刪除'
    });
  }

  // ---------- 對話框 ----------
  function confirm({ title, text, no, yes, danger, run, done, after }) {
    const requestId = newRequestId();
    openDialog('confirm', title, (d) => {
      const error = formError();
      const ok = button(yes, danger ? 'danger' : 'primary', () => busy(d, ok, () => attempt(d, error, async () => {
        await run(requestId);
        d.close(); toast(done);
        if (after) after(); else load(false);
      })));
      return [el('h1', {}, title), el('p', {}, text), error.box, el('div', { class: 'row' }, button(no, 'secondary', () => d.close()), ok)];
    });
  }

  function formError() {
    const box = el('div', { class: 'form-error', role: 'alert', hidden: true });
    return { box, shown: () => !box.hidden, set(title, text) { box.hidden = !title; box.replaceChildren(...(title ? [el('b', {}, title), text ? el('div', {}, text) : ''] : [])); } };
  }

  const dialogTop = (title, d) => el('div', { class: 'page-top' }, iconButton('back', '返回', () => d.close()), el('h1', {}, title), el('span'));

  // 統一處理寫入失敗：清單狀態變了就說明並重新讀取，其餘保留使用者填的內容。
  async function attempt(d, error, fn, special) {
    try { await fn(); } catch (err) {
      if (special && special(err)) return;
      if (['LIST_CLOSED', 'LIST_CANCELLED'].includes(err.code)) {
        closeAll();
        const closed = err.code === 'LIST_CLOSED';
        openDialog('confirm', '清單狀態已改變', (x) => [icon(closed ? 'lock' : 'x', 40), el('h1', {}, closed ? '這張清單剛剛結單了' : '這張清單剛剛取消了'), el('p', {}, '你的變更沒有儲存。現在只能查看清單。'), el('div', { class: 'row' }, button('查看最新清單', 'primary', () => x.close()))]);
        return load(false);
      }
      if (err.code === 'LIST_NOT_FOUND') { closeAll(); return load(false); }
      if (['CONFLICT', 'ITEM_NOT_FOUND', 'LIST_ACTIVE', 'FORBIDDEN'].includes(err.code)) { closeAll(); toast(err.message); return load(false); }
      if (['NETWORK', 'SERVER_ERROR', 'BUSY'].includes(err.code)) return error.set('目前連不上資料，還沒儲存。', '內容還在，請稍後再試一次。');
      error.set(err.message || '發生錯誤，請再試一次。');
    }
  }

  function openProfile() {
    openDialog('page', '使用者資料', (d) => [dialogTop('使用者資料', d), el('div', { class: 'form' },
      el('div', { class: 'profile' }, avatar(state.user.name, state.user.picture, 96), el('b', {}, state.user.name)),
      el('div', { class: 'note-box' }, el('b', {}, '名稱和頭像來自 LINE'), el('span', {}, '在 LINE 更改後，下次進入會自動更新。之前送出的許願仍顯示原本的名字。')),
      el('div', { class: 'note-box' }, el('b', {}, '換手機也能繼續使用'), el('span', {}, '登入同一個 LINE 帳號，就能管理原本的清單和許願。')),
      el('div', { class: 'form-end' }, button('回到清單', 'primary', () => d.close())))]);
  }

  function openShare(list) {
    const url = Api.shareUrl(list && list.id);
    openDialog('sheet', '分享', (d) => {
      const link = field(list ? '清單網址' : '首頁網址', { value: url, readonly: true });
      link.input.addEventListener('focus', () => link.input.select());
      let canShare = false;
      try { canShare = liff.isApiAvailable('shareTargetPicker'); } catch (e) { /* 不支援時只提供複製 */ }
      const share = button('分享到 LINE', 'primary', () => busy(d, share, async () => {
        try {
          const sent = await liff.shareTargetPicker([{ type: 'text', text: (list ? '一起來許願：' + list.name : '一起來用採買清單') + '\n' + url }]);
          if (sent) { d.close(); toast('已分享'); }
        } catch (e) { toast('目前無法分享，請改用複製網址。'); }
      }), 'share');
      const copy = button('複製網址', canShare ? 'secondary' : 'primary', async () => {
        try { await navigator.clipboard.writeText(url); toast('網址已複製'); } catch (e) {
          link.input.focus(); link.input.select();
          let ok = false;
          try { ok = document.execCommand('copy'); } catch (x) { /* 改請使用者手動複製 */ }
          toast(ok ? '網址已複製' : '請長按網址複製');
        }
      });
      return [el('div', { class: 'sheet-top' }, el('h1', {}, list ? '分享清單' : '分享首頁'), iconButton('x', '關閉', () => d.close())),
        el('div', { class: 'form' }, el('p', {}, list ? '收到的人用 LINE 登入後，就能直接打開「' + list.name + '」。' : '收到的人用 LINE 登入後，就能看到所有清單。'), link.box, canShare && share, copy)];
    });
  }

  boot();
})();
