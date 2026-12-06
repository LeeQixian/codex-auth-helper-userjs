// ==UserScript==
// @name         Codex Auth 导出 (ChatGPT -> auth.json)
// @namespace    codex-auth-helper
// @version      1.0.0
// @description  在 chatgpt.com 上一键导出 Codex 可用的 auth.json，纯本地处理，不上传。
// @match        https://chatgpt.com/*
// @match        https://chat.openai.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const b64url = (obj) =>
    btoa(unescape(encodeURIComponent(JSON.stringify(obj))))
      .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

  // 与原插件 popup.js 的 generateCodexAuthJson 逐字一致的逻辑
  function build(session) {
    const accountId = session.account?.id || '';
    const email = session.user?.email || '';
    const planType = session.account?.planType || 'free';
    const iat = Math.floor(Date.now() / 1000);
    const exp = session.expires
      ? Math.floor(new Date(session.expires).getTime() / 1000)
      : iat + 30 * 24 * 3600;

    const idToken = [
      b64url({ alg: 'none', typ: 'JWT', cpa_synthetic: true }),
      b64url({
        iat,
        exp,
        'https://api.openai.com/auth': {
          chatgpt_account_id: accountId,
          chatgpt_plan_type: planType,
          chatgpt_user_id: session.user?.id || '',
          user_id: session.user?.id || ''
        },
        email
      }),
      'synthetic'
    ].join('.');

    return {
      auth_mode: 'chatgpt',
      OPENAI_API_KEY: null,
      tokens: {
        id_token: idToken,
        access_token: session.accessToken,
        refresh_token: session.sessionToken || 'placeholder',
        account_id: accountId
      },
      last_refresh: new Date().toISOString()
    };
  }

  async function run() {
    const btn = document.getElementById('cah-btn');
    try {
      if (btn) btn.textContent = '获取中…';
      const res = await fetch('/api/auth/session', {
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' }
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const session = await res.json();
      if (!session || !session.accessToken) throw new Error('未登录或没有 accessToken');

      const json = JSON.stringify(build(session), null, 2);

      try { await navigator.clipboard.writeText(json); } catch (_) {}

      const blob = new Blob([json], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'auth.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);

      if (btn) {
        btn.textContent = '✅ 已导出 auth.json（也已复制）';
        setTimeout(() => (btn.textContent = '导出 Codex auth.json'), 2600);
      }
    } catch (e) {
      if (btn) btn.textContent = '导出 Codex auth.json';
      alert('导出失败: ' + e.message + '\n请先确认已在当前浏览器登录 chatgpt.com');
      console.error('[codex-auth-export]', e);
    }
  }

  function mount() {
    if (document.getElementById('cah-btn')) return;
    const btn = document.createElement('button');
    btn.id = 'cah-btn';
    btn.textContent = '导出 Codex auth.json';
    btn.style.cssText =
      'position:fixed;right:18px;bottom:18px;z-index:2147483647;padding:10px 16px;' +
      'border:none;border-radius:10px;background:linear-gradient(135deg,#10b981,#059669);' +
      'color:#fff;font-weight:700;font-size:13px;cursor:pointer;' +
      'box-shadow:0 4px 16px rgba(16,185,129,.5)';
    btn.onclick = run;
    document.body.appendChild(btn);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
