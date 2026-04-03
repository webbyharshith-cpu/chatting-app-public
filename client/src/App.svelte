<script>
  import { afterUpdate } from 'svelte';
  import { io } from 'socket.io-client';

  const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

  let socket;
  let username = '';
  let draft = '';
  let messages = [];
  let onlineUsers = [];
  let isJoined = false;
  let typingUsers = {};
  let msgContainer;
  let typingTimer;
  let msgInput;

  $: typingList = Object.entries(typingUsers)
    .filter(([id, name]) => name && name !== username)
    .map(([, name]) => name);

  function join() {
    if (!username.trim()) return;
    socket = io(SERVER_URL);

    socket.on('connect', () => socket.emit('join', username.trim()));
    socket.on('receive-message', (msg) => { messages = [...messages, msg]; });
    socket.on('user-list', (list) => { onlineUsers = list; });
    socket.on('user-joined', ({ username: u }) => {
      messages = [...messages, { system: true, text: `${u} joined the chat`, timestamp: now() }];
    });
    socket.on('user-left', ({ username: u }) => {
      messages = [...messages, { system: true, text: `${u} left the chat`, timestamp: now() }];
    });
    socket.on('user-typing', ({ id, username: u, isTyping }) => {
      if (isTyping) {
        typingUsers = { ...typingUsers, [id]: u };
      } else {
        const copy = { ...typingUsers };
        delete copy[id];
        typingUsers = copy;
      }
    });

    isJoined = true;
  }

  function send() {
    if (!draft.trim()) return;
    socket.emit('send-message', { text: draft.trim() });
    draft = '';
    emitTyping(false);
  }

  function onKeydown(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  }

  function onInput() {
    emitTyping(true);
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => emitTyping(false), 2000);
  }

  function emitTyping(val) {
    if (socket) socket.emit('typing', val);
  }

  function logout() {
    if (socket) socket.disconnect();
    isJoined = false;
    messages = [];
    onlineUsers = [];
    username = '';
    typingUsers = {};
  }

  function now() {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  afterUpdate(() => {
    if (msgContainer) msgContainer.scrollTop = msgContainer.scrollHeight;
  });

  function initials(name) {
    return name ? name.charAt(0).toUpperCase() : '?';
  }

  function avatarHue(name) {
    let hash = 0;
    for (let c of name) hash = c.charCodeAt(0) + ((hash << 5) - hash);
    const hues = [210, 340, 160, 30, 280, 190, 10, 260, 50, 130];
    return hues[Math.abs(hash) % hues.length];
  }
</script>

{#if !isJoined}
<!-- ── JOIN SCREEN ────────────────────────────────── -->
<div class="splash">
  <div class="login-card">
    <div class="logo-icon">
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
        <rect width="48" height="48" rx="12" fill="#007AFF"/>
        <path d="M14 30c0-6 4-14 10-14s10 8 10 14" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="24" cy="22" r="3" fill="#fff"/>
      </svg>
    </div>

    <h1 class="app-title">Chat by Harshith</h1>
    <p class="subtitle">Real-time public conversations.</p>

    <div class="field">
      <label for="username-input">Display Name</label>
      <input
        id="username-input"
        type="text"
        bind:value={username}
        placeholder="Enter your name"
        on:keydown={(e) => e.key === 'Enter' && join()}
        autocomplete="off"
        maxlength="30"
      />
    </div>

    <button class="btn-primary" on:click={join} disabled={!username.trim()}>
      Continue
    </button>

    <p class="note">This is a public room. Messages are visible to everyone.</p>
  </div>
</div>

{:else}
<!-- ── CHAT SHELL ─────────────────────────────────── -->
<div class="shell">

  <!-- SIDEBAR -->
  <aside class="sidebar">
    <div class="sidebar-top">
      <svg width="22" height="22" viewBox="0 0 48 48" fill="none">
        <rect width="48" height="48" rx="12" fill="#007AFF"/>
        <path d="M14 30c0-6 4-14 10-14s10 8 10 14" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="24" cy="22" r="3" fill="#fff"/>
      </svg>
      <span class="sidebar-brand">Chat by Harshith</span>
    </div>

    <div class="channel-pill">
      <span class="hash">#</span> Global Lounge
    </div>

    <div class="section-label">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
      Online — {onlineUsers.length}
    </div>

    <ul class="people">
      {#each onlineUsers as user}
        <li class="person" class:me={user === username}>
          <div class="av-sm" style="background:hsl({avatarHue(user)}, 55%, 50%)">
            {initials(user)}
          </div>
          <span class="person-name">{user}</span>
          {#if user === username}<span class="badge">You</span>{/if}
        </li>
      {/each}
    </ul>

    <button class="btn-leave" on:click={logout}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
      Leave
    </button>
  </aside>

  <!-- MAIN -->
  <main class="main">
    <header class="topbar">
      <div class="topbar-left">
        <div class="green-dot"></div>
        <span class="room-label">Global Lounge</span>
      </div>
      <span class="count">{onlineUsers.length} online</span>
    </header>

    <div class="feed" bind:this={msgContainer}>
      {#each messages as msg}
        {#if msg.system}
          <div class="sys">{msg.text}</div>
        {:else}
          <div class="row" class:mine={msg.username === username}>
            {#if msg.username !== username}
              <div class="av-msg" style="background:hsl({avatarHue(msg.username)}, 55%, 50%)" title={msg.username}>
                {initials(msg.username)}
              </div>
            {/if}
            <div class="col">
              {#if msg.username !== username}
                <span class="sender">{msg.username}</span>
              {/if}
              <div class="bubble" class:bubble-mine={msg.username === username}>
                {msg.text}
              </div>
              <span class="ts">{msg.timestamp}</span>
            </div>
          </div>
        {/if}
      {:else}
        <div class="empty">
          <div class="empty-circle">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          </div>
          <p>No messages yet — say hello!</p>
        </div>
      {/each}

      {#if typingList.length > 0}
        <div class="row">
          <div class="dots"><span></span><span></span><span></span></div>
          <span class="typing-text">{typingList.join(', ')} {typingList.length === 1 ? 'is' : 'are'} typing…</span>
        </div>
      {/if}
    </div>

    <div class="compose">
      <div class="compose-inner">
        <textarea
          id="msg-input"
          rows="1"
          bind:value={draft}
          bind:this={msgInput}
          on:keydown={onKeydown}
          on:input={onInput}
          placeholder="Message"
        ></textarea>
        <button class="btn-send" on:click={send} disabled={!draft.trim()} aria-label="Send">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
        </button>
      </div>
    </div>
  </main>
</div>
{/if}

<style>
  /* ── RESET ──────────────────────────────────────── */
  :global(*) { box-sizing: border-box; margin: 0; padding: 0; }
  :global(body) {
    font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Helvetica Neue', sans-serif;
    background: #f5f5f7;
    color: #1d1d1f;
    height: 100vh;
    overflow: hidden;
    -webkit-font-smoothing: antialiased;
  }

  /* ── SPLASH ─────────────────────────────────────── */
  .splash {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    background: #f5f5f7;
  }

  .login-card {
    background: #ffffff;
    border-radius: 20px;
    padding: 48px 44px;
    width: 400px;
    text-align: center;
    box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);
    animation: fadeUp 0.35s ease-out;
  }

  @keyframes fadeUp {
    from { opacity: 0; transform: translateY(16px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  .logo-icon { margin-bottom: 20px; display: flex; justify-content: center; }

  .app-title {
    font-size: 26px;
    font-weight: 700;
    color: #1d1d1f;
    letter-spacing: -0.3px;
    margin-bottom: 4px;
  }

  .subtitle {
    font-size: 14px;
    color: #86868b;
    margin-bottom: 32px;
  }

  .field { text-align: left; margin-bottom: 20px; }

  .field label {
    display: block;
    font-size: 13px;
    font-weight: 600;
    color: #1d1d1f;
    margin-bottom: 6px;
  }

  .field input {
    width: 100%;
    padding: 12px 16px;
    font-size: 15px;
    border: 1px solid #d2d2d7;
    border-radius: 12px;
    outline: none;
    background: #ffffff;
    color: #1d1d1f;
    font-family: inherit;
    transition: border-color 0.2s;
  }

  .field input:focus { border-color: #007AFF; }
  .field input::placeholder { color: #aeaeb2; }

  .btn-primary {
    width: 100%;
    padding: 13px;
    font-size: 15px;
    font-weight: 600;
    background: #007AFF;
    color: #ffffff;
    border: none;
    border-radius: 12px;
    cursor: pointer;
    font-family: inherit;
    transition: opacity 0.15s;
  }

  .btn-primary:hover:not(:disabled) { opacity: 0.88; }
  .btn-primary:disabled { opacity: 0.35; cursor: not-allowed; }

  .note {
    margin-top: 20px;
    font-size: 11px;
    color: #aeaeb2;
    line-height: 1.5;
  }

  /* ── SHELL ──────────────────────────────────────── */
  .shell {
    display: flex;
    height: 100vh;
    background: #ffffff;
  }

  /* ── SIDEBAR ────────────────────────────────────── */
  .sidebar {
    width: 272px;
    background: #f5f5f7;
    border-right: 1px solid #e5e5ea;
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
  }

  .sidebar-top {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 20px;
    border-bottom: 1px solid #e5e5ea;
  }

  .sidebar-brand {
    font-size: 16px;
    font-weight: 700;
    color: #1d1d1f;
  }

  .channel-pill {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 12px 12px 0;
    padding: 10px 14px;
    background: #007AFF;
    color: #ffffff;
    border-radius: 10px;
    font-size: 14px;
    font-weight: 600;
  }

  .hash { font-weight: 700; font-size: 15px; }

  .section-label {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 18px 20px 8px;
    font-size: 11px;
    font-weight: 700;
    color: #86868b;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .people {
    list-style: none;
    flex: 1;
    overflow-y: auto;
    padding: 4px 10px;
  }

  .person {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 10px;
    transition: background 0.12s;
  }

  .person:hover { background: #e5e5ea; }
  .person.me { background: #e8e8ed; }

  .av-sm {
    width: 32px; height: 32px;
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 13px; font-weight: 700; color: #fff;
    flex-shrink: 0;
  }

  .person-name {
    font-size: 14px;
    font-weight: 500;
    color: #1d1d1f;
    flex: 1;
  }

  .badge {
    font-size: 10px;
    font-weight: 700;
    background: #007AFF;
    color: #fff;
    padding: 2px 7px;
    border-radius: 20px;
  }

  .btn-leave {
    margin: 12px;
    display: flex; align-items: center; gap: 6px;
    padding: 10px 14px;
    background: #ffffff;
    border: 1px solid #e5e5ea;
    border-radius: 10px;
    color: #86868b;
    font-size: 13px; font-weight: 500;
    cursor: pointer;
    font-family: inherit;
    transition: background 0.12s, color 0.12s;
  }

  .btn-leave:hover { background: #fff0f0; color: #ff3b30; border-color: #ffccc7; }

  /* ── MAIN ───────────────────────────────────────── */
  .main {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: #ffffff;
  }

  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 24px;
    border-bottom: 1px solid #e5e5ea;
  }

  .topbar-left { display: flex; align-items: center; gap: 10px; }

  .green-dot {
    width: 9px; height: 9px;
    border-radius: 50%;
    background: #34c759;
  }

  .room-label { font-size: 16px; font-weight: 700; color: #1d1d1f; }
  .count { font-size: 13px; color: #86868b; }

  /* ── MESSAGES ───────────────────────────────────── */
  .feed {
    flex: 1;
    overflow-y: auto;
    padding: 20px 24px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .feed::-webkit-scrollbar { width: 5px; }
  .feed::-webkit-scrollbar-track { background: transparent; }
  .feed::-webkit-scrollbar-thumb { background: #d2d2d7; border-radius: 10px; }

  .sys {
    text-align: center;
    font-size: 12px;
    color: #86868b;
    margin: 8px 0;
    background: #f5f5f7;
    padding: 4px 14px;
    border-radius: 20px;
    align-self: center;
  }

  .row {
    display: flex;
    align-items: flex-end;
    gap: 8px;
    margin: 2px 0;
  }

  .row.mine { flex-direction: row-reverse; }

  .av-msg {
    width: 30px; height: 30px;
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 12px; font-weight: 700; color: #fff;
    flex-shrink: 0;
    margin-bottom: 18px;
  }

  .col { display: flex; flex-direction: column; max-width: 65%; }
  .row.mine .col { align-items: flex-end; }

  .sender { font-size: 11px; font-weight: 600; color: #86868b; margin-bottom: 2px; padding-left: 4px; }

  .bubble {
    padding: 10px 14px;
    border-radius: 18px 18px 18px 6px;
    background: #f5f5f7;
    font-size: 14px;
    line-height: 1.5;
    color: #1d1d1f;
    word-break: break-word;
  }

  .bubble.bubble-mine {
    border-radius: 18px 18px 6px 18px;
    background: #DCEEFB;
    color: #1d1d1f;
  }

  .ts {
    font-size: 10px;
    color: #aeaeb2;
    margin-top: 3px;
    padding: 0 4px;
  }

  /* ── EMPTY ──────────────────────────────────────── */
  .empty {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: #aeaeb2;
    gap: 12px;
    font-size: 14px;
  }

  .empty-circle {
    width: 68px; height: 68px;
    border-radius: 50%;
    background: #f5f5f7;
    display: flex; align-items: center; justify-content: center;
  }

  /* ── TYPING ─────────────────────────────────────── */
  .dots {
    display: flex; align-items: center; gap: 3px;
    padding: 10px 14px;
    background: #f5f5f7;
    border-radius: 18px 18px 18px 6px;
    height: 36px;
  }

  .dots span {
    width: 6px; height: 6px;
    border-radius: 50%;
    background: #aeaeb2;
    animation: pulse 1.2s infinite;
  }

  .dots span:nth-child(2) { animation-delay: 0.2s; }
  .dots span:nth-child(3) { animation-delay: 0.4s; }

  @keyframes pulse {
    0%, 80%, 100% { transform: scale(0.7); opacity: 0.4; }
    40%           { transform: scale(1);   opacity: 1; }
  }

  .typing-text { font-size: 12px; color: #86868b; }

  /* ── COMPOSE ────────────────────────────────────── */
  .compose {
    padding: 14px 20px;
    border-top: 1px solid #e5e5ea;
    background: #ffffff;
  }

  .compose-inner {
    display: flex;
    align-items: center;
    background: #ffffff;
    border: 1px solid #d2d2d7;
    border-radius: 12px;
    padding: 10px 10px 10px 16px;
    gap: 10px;
  }

  .compose-inner textarea {
    flex: 1;
    border: none;
    background: transparent;
    resize: none;
    font-size: 14px;
    line-height: 1.5;
    color: #1d1d1f;
    max-height: 120px;
    outline: none;
    font-family: inherit;
  }

  .compose-inner textarea::placeholder { color: #aeaeb2; }

  .btn-send {
    width: 36px; height: 36px;
    border-radius: 10px;
    border: none;
    background: #007AFF;
    color: #ffffff;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: opacity 0.15s;
  }

  .btn-send:hover:not(:disabled) { opacity: 0.85; }
  .btn-send:disabled { opacity: 0.3; cursor: not-allowed; }

  /* ── SCROLLBAR ──────────────────────────────────── */
  .people::-webkit-scrollbar { width: 4px; }
  .people::-webkit-scrollbar-thumb { background: #d2d2d7; border-radius: 10px; }
</style>
