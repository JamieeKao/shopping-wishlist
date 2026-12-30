// 共用畫面元件。使用者輸入的內容一律以純文字放入畫面。
(function () {
  'use strict';
  const PATHS = {
    cart: 'M3 4h2l2.4 11h10.2L20 7H6 M9 20h.01 M17 20h.01', cup: 'M6 8h12l-1.5 13h-9z M5 8h14 M12 8l2-6h3',
    plane: 'M3 13l18-9-6 17-4-7z M11 14l10-10', gift: 'M4 11h16v10H4z M3 7h18v4H3z M12 7v14 M12 7c-6 0-5-5-2-4 2 .6 2 4 2 4s0-3.4 2-4c3-1 4 4-2 4',
    food: 'M7 3v18 M4 3v5a3 3 0 0 0 6 0V3 M17 21V3c-3 1-4 5-4 9h4', back: 'M15 5l-7 7 7 7', edit: 'M4 20h4L19 9l-4-4L4 16z',
    trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14', plus: 'M12 5v14 M5 12h14', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M16 16l5 5',
    share: 'M12 15V3 M8 7l4-4 4 4 M5 12v9h14v-9', x: 'M6 6l12 12 M18 6L6 18', check: 'M5 12l5 5 9-11', lock: 'M6 11h12v10H6z M8 11V8a4 4 0 0 1 8 0v3',
    missing: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M16 16l5 5 M8.5 8.5l5 5 M13.5 8.5l-5 5', warn: 'M12 3l10 18H2z M12 10v5 M12 18h.01'
  };

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k === 'value') node.value = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false && c !== ''));
    return node;
  }

  function icon(name, size = 22) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', size); svg.setAttribute('height', size);
    svg.setAttribute('class', 'icon'); svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', PATHS[name] || PATHS.cart);
    svg.append(path);
    return svg;
  }

  function avatar(name, picture, size = 36) {
    const letter = el('span', { class: 'avatar tone-' + ([...name].reduce((n, c) => n + c.codePointAt(0), 0) % 3), 'aria-hidden': 'true' }, [...name][0] || '?');
    letter.style.setProperty('--size', size + 'px');
    if (picture) letter.append(el('img', { src: picture, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() }));
    return letter;
  }

  const STATUS = { ACTIVE: ['進行中', 'check'], CLOSED: ['已結單', 'lock'], CANCELLED: ['已取消', 'x'] };
  const chip = (s) => el('span', { class: 'chip chip-' + s.toLowerCase() }, icon(STATUS[s][1], 14), STATUS[s][0]);
  const button = (label, kind, onclick, iconName) => el('button', { type: 'button', class: 'btn ' + kind, onclick }, iconName && icon(iconName), label);
  const iconButton = (name, label, onclick, cls = '') => el('button', { type: 'button', class: 'icon-btn ' + cls, 'aria-label': label, onclick }, icon(name));

  let fieldId = 0;
  function field(label, { value = '', placeholder = '', required = false, max, multiline = false, readonly = false } = {}) {
    const id = 'field-' + (++fieldId);
    const input = el(multiline ? 'textarea' : 'input', { id, value, placeholder, maxlength: max, readonly, 'aria-describedby': id + '-e', autocomplete: 'off' });
    const error = el('p', { class: 'field-error', id: id + '-e' });
    const box = el('div', { class: 'field' },
      el('label', { for: id }, el('span', {}, label), !readonly && el('span', { class: required ? 'required' : 'optional' }, required ? '必填' : '選填')), input, error);
    const setError = (text) => { error.textContent = text; box.classList.toggle('invalid', !!text); if (text) input.focus(); };
    input.addEventListener('input', () => setError(''));
    return { box, input, setError };
  }

  const open = [];
  // kind：dialog 置中視窗、sheet 底部表單、page 全頁表單
  function openDialog(kind, title, build) {
    const d = el('dialog', { class: 'dialog ' + kind, 'aria-label': title });
    const api = { busy: false, close() { d.close(); } };
    d.append(...[build(api, d)].flat());
    d.addEventListener('cancel', (e) => { if (api.busy) e.preventDefault(); });
    d.addEventListener('close', () => { open.splice(open.indexOf(api), 1); d.remove(); if (api.onclose) api.onclose(); });
    document.body.append(d);
    open.push(api);
    d.showModal();
    return api;
  }
  const closeAll = () => [...open].forEach((d) => d.close());

  // 執行期間停用按鈕，避免重複點擊。
  async function busy(api, btn, fn) {
    if (api.busy) return;
    api.busy = true;
    const dialog = btn.closest('dialog') || document.body;
    const buttons = [...dialog.querySelectorAll('button')];
    buttons.forEach((b) => { b.disabled = true; });
    btn.classList.add('loading');
    try { await fn(); } finally {
      api.busy = false;
      buttons.forEach((b) => { b.disabled = false; });
      btn.classList.remove('loading');
    }
  }

  let toastTimer;
  const t = document.getElementById('toast');
  function toast(text) {
    // 對話框開啟時位於最上層，提示也要放進去才看得到。
    const dialogs = document.querySelectorAll('dialog[open]');
    (dialogs[dialogs.length - 1] || document.body).append(t);
    t.textContent = text; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove('show'); document.body.append(t); }, 3500);
  }

  function formatDate(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const day = String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0');
    return d.getFullYear() === new Date().getFullYear() ? day : d.getFullYear() + '/' + day;
  }
  function timeAgo(iso) {
    const minutes = Math.floor((Date.now() - new Date(iso)) / 60000);
    if (minutes < 1) return '剛剛更新';
    if (minutes < 60) return minutes + ' 分鐘前更新';
    if (minutes < 1440) return Math.floor(minutes / 60) + ' 小時前更新';
    return formatDate(iso) + ' 更新';
  }

  window.UI = { el, icon, avatar, chip, button, iconButton, field, openDialog, closeAll, busy, toast, formatDate, timeAgo };
})();
