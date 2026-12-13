/**
 * ZW Neon Arcade — Telegram Mini App Core Engine
 * - Official Telegram WebApp SDK integration + safe browser fallback
 * - Official Adsgram SDK (TON USDT rewarded ads) + sandbox preview fallback
 * - Viral startapp=ref_<id> referral loop + Telegram native Share
 * - Persistent 7-day Daily Check-in Streak & Arcade Quests
 * - Live Dynamic Leaderboard (Global / Weekly / Squad)
 * - Embedded Full-Screen 4-Game Launcher with Play-to-Earn timer
 */
(function () {
  'use strict';

  const CFG = window.ARCADE_CONFIG || {};
  const STORAGE_KEY = 'zw_neon_arcade_state_v1';
  const params = new URLSearchParams(window.location.search);

  // Allow URL overrides for instant testing: ?blockId=1234&bot=MyBot&debug=1
  const RUNTIME = {
    botUsername: (params.get('bot') || CFG.botUsername || 'ZWNeonArcadeBot').replace(/^@/, ''),
    adsgramBlockId: (params.get('blockId') || CFG.adsgramRewardBlockId || '').trim(),
    adsgramDebug: params.get('debug') === '1' || Boolean(CFG.adsgramDebug),
    rewardPerAd: CFG.rewardPerAd || 500,
    maxDailyAds: CFG.maxDailyAds || 5,
    referralReward: CFG.referralReward || 1000,
    welcomeRefBonus: CFG.welcomeRefBonus || 250
  };

  // ==================== TELEGRAM WEBAPP BRIDGE ====================
  const rawTg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  const isTelegramEnv = Boolean(rawTg && rawTg.initData && rawTg.initData.length > 0);

  const tgBridge = {
    isTg: isTelegramEnv,
    init() {
      if (!rawTg) return;
      try {
        rawTg.ready();
        rawTg.expand();
        if (typeof rawTg.setHeaderColor === 'function') rawTg.setHeaderColor('#050712');
        if (typeof rawTg.setBackgroundColor === 'function') rawTg.setBackgroundColor('#050712');
        if (typeof rawTg.disableVerticalSwipes === 'function') rawTg.disableVerticalSwipes();
      } catch (_) {
        // Ignore unsupported WebApp methods on older Telegram clients
      }
    },
    getUser() {
      const u = rawTg && rawTg.initDataUnsafe && rawTg.initDataUnsafe.user;
      if (u && u.id) {
        const name = [u.first_name, u.last_name].filter(Boolean).join(' ') || u.username || 'Pilot';
        return {
          id: String(u.id),
          firstName: u.first_name || name,
          username: u.username ? '@' + u.username : '',
          initial: (u.first_name || name).charAt(0).toUpperCase()
        };
      }
      // Persistent web fallback guest ID
      let guestId = '';
      try {
        guestId = localStorage.getItem('zw_guest_id') || '';
        if (!guestId) {
          guestId = String(100000 + Math.floor(Math.random() * 899999));
          localStorage.setItem('zw_guest_id', guestId);
        }
      } catch (_) {
        guestId = '774201';
      }
      return {
        id: guestId,
        firstName: 'Neon Pilot',
        username: '@pilot_' + guestId.slice(-4),
        initial: 'N'
      };
    },
    getStartParam() {
      const fromTg = rawTg && rawTg.initDataUnsafe && rawTg.initDataUnsafe.start_param;
      const fromUrl = params.get('startapp') || params.get('tgWebAppStartParam');
      return (fromTg || fromUrl || '').trim();
    },
    haptic(style) {
      if (!rawTg || !rawTg.HapticFeedback) return;
      try {
        if (style === 'success' || style === 'warning' || style === 'error') {
          rawTg.HapticFeedback.notificationOccurred(style);
        } else {
          rawTg.HapticFeedback.impactOccurred(style || 'light');
        }
      } catch (_) {}
    },
    showBackButton(onClick) {
      if (!rawTg || !rawTg.BackButton) return;
      try {
        rawTg.BackButton.offClick(onClick);
        rawTg.BackButton.onClick(onClick);
        rawTg.BackButton.show();
      } catch (_) {}
    },
    hideBackButton(onClick) {
      if (!rawTg || !rawTg.BackButton) return;
      try {
        if (onClick) rawTg.BackButton.offClick(onClick);
        rawTg.BackButton.hide();
      } catch (_) {}
    },
    openShare(url, text) {
      const shareUrl =
        'https://t.me/share/url?url=' +
        encodeURIComponent(url) +
        '&text=' +
        encodeURIComponent(text);
      if (rawTg && typeof rawTg.openTelegramLink === 'function' && isTelegramEnv) {
        try {
          rawTg.openTelegramLink(shareUrl);
          return true;
        } catch (_) {}
      }
      if (navigator.share) {
        navigator.share({ title: CFG.appName || 'ZW Neon Arcade', text, url }).catch(() => {});
        return true;
      }
      copyToClipboard(url);
      window.open(shareUrl, '_blank', 'noopener');
      return false;
    },
    saveCloud(serialized) {
      if (!rawTg || !rawTg.CloudStorage || !isTelegramEnv) return;
      try {
        rawTg.CloudStorage.setItem(STORAGE_KEY, serialized);
      } catch (_) {}
    }
  };

  // ==================== DATE & STATE MANAGEMENT ====================
  function todayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function yesterdayKey() {
    const d = new Date(Date.now() - 86400000);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function defaultState() {
    return {
      coins: 250,
      streak: 0,
      lastCheckinDate: '',
      adsDate: todayKey(),
      adsWatchedToday: 0,
      chestDate: '',
      gamesPlayed: 0,
      playSeconds: 0,
      invitesCount: 0,
      invitesEarned: 0,
      sharedOnce: false,
      referredBy: '',
      claimedMissions: {},
      lastPlayedGame: ''
    };
  }

  function loadState() {
    const base = defaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        Object.assign(base, parsed);
      }
    } catch (_) {}
    // Reset daily ad counter when day flips
    if (base.adsDate !== todayKey()) {
      base.adsDate = todayKey();
      base.adsWatchedToday = 0;
    }
    return base;
  }

  function saveState() {
    try {
      const s = JSON.stringify(state);
      localStorage.setItem(STORAGE_KEY, s);
      tgBridge.saveCloud(s);
    } catch (_) {}
  }

  const user = tgBridge.getUser();
  const state = loadState();
  let currentTab = 'arcade';
  let lbScope = 'global';
  let activeGame = null;
  let sessionSeconds = 0;
  let sessionCoins = 0;
  let sessionTimer = null;
  let toastTimer = null;

  // ==================== REFERRAL ATTRIBUTION ====================
  function processStartParam() {
    const sp = tgBridge.getStartParam();
    if (!sp || !sp.startsWith('ref_')) return;
    const refId = sp.slice(4).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!refId || refId === user.id || state.referredBy) return;
    state.referredBy = refId;
    state.coins += RUNTIME.welcomeRefBonus;
    saveState();

    const banner = document.getElementById('ref-welcome-banner');
    const txt = document.getElementById('ref-welcome-text');
    if (banner && txt) {
      txt.textContent = 'Invited by Pilot #' + refId.slice(-4) + ' — +' + RUNTIME.welcomeRefBonus + ' Welcome Coins claimed!';
      banner.classList.remove('hidden');
    }
  }

  // ==================== ADSGRAM SDK INTEGRATION ====================
  let adsgramController = null;

  function isLiveAdsgramReady() {
    return Boolean(
      RUNTIME.adsgramBlockId &&
      window.Adsgram &&
      typeof window.Adsgram.init === 'function'
    );
  }

  function getAdsgramController() {
    if (!isLiveAdsgramReady()) return null;
    if (!adsgramController) {
      try {
        adsgramController = window.Adsgram.init({
          blockId: String(RUNTIME.adsgramBlockId),
          debug: RUNTIME.adsgramDebug
        });
      } catch (_) {
        adsgramController = null;
      }
    }
    return adsgramController;
  }

  function showRewardedAd(purpose, onReward) {
    if (purpose === 'ad' && state.adsWatchedToday >= RUNTIME.maxDailyAds) {
      tgBridge.haptic('warning');
      showToast('Daily ad limit reached (5/5). Come back tomorrow!');
      return;
    }
    if (purpose === 'chest' && state.chestDate === todayKey()) {
      tgBridge.haptic('warning');
      showToast('Daily Mystery Chest already opened today!');
      return;
    }

    const controller = getAdsgramController();
    if (controller) {
      tgBridge.haptic('medium');
      controller.show()
        .then(() => {
          onReward();
        })
        .catch(() => {
          tgBridge.haptic('error');
          showToast('Ad closed early — watch until the end to claim!');
        });
      return;
    }

    // Graceful Sandbox Preview Modal when no Adsgram blockId is set yet
    openSimulatedAdModal(purpose, onReward);
  }

  function openSimulatedAdModal(purpose, onReward) {
    const modal = document.getElementById('ad-sim-modal');
    const numEl = document.getElementById('ad-countdown-num');
    const fillEl = document.getElementById('ad-progress-fill');
    const titleEl = document.getElementById('ad-sim-title');
    const claimBtn = document.getElementById('btn-ad-sim-claim');

    titleEl.textContent = purpose === 'chest'
      ? 'Daily Mystery Chest Unlock'
      : 'Rewarded Video (+' + RUNTIME.rewardPerAd + ' Coins)';

    let secs = 3;
    numEl.textContent = String(secs);
    fillEl.style.width = '10%';
    claimBtn.disabled = true;
    claimBtn.textContent = 'Wait ' + secs + 's to Claim Reward...';
    modal.classList.remove('hidden');
    tgBridge.haptic('light');

    const iv = setInterval(() => {
      secs -= 1;
      const pct = Math.min(100, Math.round(((3 - secs) / 3) * 100));
      fillEl.style.width = pct + '%';
      if (secs > 0) {
        numEl.textContent = String(secs);
        claimBtn.textContent = 'Wait ' + secs + 's to Claim Reward...';
      } else {
        clearInterval(iv);
        numEl.textContent = '✓';
        claimBtn.disabled = false;
        claimBtn.textContent = purpose === 'chest' ? 'Open Mystery Chest!' : 'Claim +' + RUNTIME.rewardPerAd + ' Neon Coins';
      }
    }, 800);

    claimBtn.onclick = () => {
      clearInterval(iv);
      modal.classList.add('hidden');
      onReward();
    };
  }

  function handleWatchAdReward() {
    showRewardedAd('ad', () => {
      state.adsDate = todayKey();
      state.adsWatchedToday += 1;
      const reward = RUNTIME.rewardPerAd;
      state.coins += reward;
      saveState();
      tgBridge.haptic('success');
      burstParticles();
      showToast('⚡ +' + reward + ' Neon Coins claimed! (' + state.adsWatchedToday + '/' + RUNTIME.maxDailyAds + ' today)');
      renderAll();
    });
  }

  function handleOpenDailyChest() {
    showRewardedAd('chest', () => {
      state.chestDate = todayKey();
      const rolls = [500, 650, 800, 1000, 1250, 1500];
      const bonus = rolls[Math.floor(Math.random() * rolls.length)];
      state.coins += bonus;
      saveState();
      tgBridge.haptic('success');
      burstParticles();
      showToast('🎁 Daily Mystery Chest opened: +' + bonus.toLocaleString() + ' Neon Coins!');
      renderAll();
    });
  }

  // ==================== DAILY CHECK-IN STREAK (DAY 1-7) ====================
  function canCheckinToday() {
    return state.lastCheckinDate !== todayKey();
  }

  function nextStreakDay() {
    if (!canCheckinToday()) return Math.max(1, state.streak);
    if (state.lastCheckinDate === yesterdayKey()) {
      return state.streak >= 7 ? 1 : state.streak + 1;
    }
    return 1;
  }

  function handleDailyCheckin() {
    if (!canCheckinToday()) {
      tgBridge.haptic('warning');
      showToast('Already checked in today! Come back tomorrow for Day ' + (state.streak >= 7 ? 1 : state.streak + 1) + '.');
      return;
    }
    const day = nextStreakDay();
    const rewardObj = (CFG.dailyStreakRewards || [])[day - 1] || { coins: 150 };
    state.streak = day;
    state.lastCheckinDate = todayKey();
    state.coins += rewardObj.coins;
    saveState();

    tgBridge.haptic('success');
    burstParticles();
    showToast('🔥 Day ' + day + ' Streak Claimed! +' + rewardObj.coins.toLocaleString() + ' Neon Coins');
    renderAll();
  }

  // ==================== CUSTOM NEON SVG GAME ART ====================
  function getGameArtworkSvg(gameId) {
    switch (gameId) {
      case 'orbit-breaker':
        return `
          <svg viewBox="0 0 180 100" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
            <defs>
              <radialGradient id="obBg" cx="50%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#0f294a"/>
                <stop offset="100%" stop-color="#060918"/>
              </radialGradient>
            </defs>
            <rect width="180" height="100" fill="url(#obBg)"/>
            <circle cx="90" cy="50" r="38" fill="none" stroke="#00f5ff" stroke-width="2" opacity="0.35" stroke-dasharray="12 6"/>
            <circle cx="90" cy="50" r="24" fill="none" stroke="#ff2a85" stroke-width="2.5" opacity="0.7"/>
            <circle cx="90" cy="50" r="11" fill="#ff2a85"/>
            <circle cx="90" cy="50" r="5" fill="#fff"/>
            <circle cx="128" cy="46" r="6" fill="#00f5ff"/>
            <line x1="20" y1="16" x2="72" y2="42" stroke="#00f5ff" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
            <line x1="162" y1="84" x2="108" y2="58" stroke="#ff2a85" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
          </svg>`;
      case 'cosmic-merge':
        return `
          <svg viewBox="0 0 180 100" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
            <defs>
              <radialGradient id="cmBg" cx="50%" cy="45%" r="70%">
                <stop offset="0%" stop-color="#281d4f"/>
                <stop offset="100%" stop-color="#070a1b"/>
              </radialGradient>
              <radialGradient id="sunOrb" cx="35%" cy="35%" r="65%">
                <stop offset="0%" stop-color="#fff3b0"/>
                <stop offset="55%" stop-color="#ffb800"/>
                <stop offset="100%" stop-color="#ff3d68"/>
              </radialGradient>
            </defs>
            <rect width="180" height="100" fill="url(#cmBg)"/>
            <ellipse cx="90" cy="54" rx="52" ry="15" transform="rotate(-18 90 54)" fill="none" stroke="#00f5ff" stroke-width="2.5" opacity="0.75"/>
            <circle cx="90" cy="52" r="22" fill="url(#sunOrb)"/>
            <circle cx="46" cy="34" r="10" fill="#a855f7" opacity="0.9"/>
            <circle cx="138" cy="68" r="12" fill="#00f5ff" opacity="0.85"/>
            <circle cx="132" cy="24" r="4" fill="#ffe066"/>
            <circle cx="32" cy="72" r="3" fill="#fff" opacity="0.7"/>
          </svg>`;
      case 'neon-swarm':
        return `
          <svg viewBox="0 0 180 100" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
            <defs>
              <radialGradient id="nsBg" cx="50%" cy="50%" r="68%">
                <stop offset="0%" stop-color="#2a1149"/>
                <stop offset="100%" stop-color="#060817"/>
              </radialGradient>
            </defs>
            <rect width="180" height="100" fill="url(#nsBg)"/>
            <polygon points="90,26 110,50 90,74 70,50" fill="#00f5ff" opacity="0.9"/>
            <polygon points="90,34 102,50 90,66 78,50" fill="#ffffff"/>
            <circle cx="36" cy="28" r="7" fill="#ff2a85" opacity="0.85"/>
            <circle cx="146" cy="30" r="8" fill="#a855f7" opacity="0.85"/>
            <circle cx="42" cy="76" r="6" fill="#ff2a85" opacity="0.8"/>
            <circle cx="140" cy="74" r="7" fill="#ffb800" opacity="0.85"/>
            <line x1="90" y1="50" x2="36" y2="28" stroke="#00f5ff" stroke-width="2" stroke-dasharray="4 4"/>
            <line x1="90" y1="50" x2="146" y2="30" stroke="#22ff88" stroke-width="2" stroke-dasharray="4 4"/>
          </svg>`;
      default:
        return `
          <svg viewBox="0 0 180 100" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
            <defs>
              <radialGradient id="nbBg" cx="50%" cy="50%" r="70%">
                <stop offset="0%" stop-color="#0b3634"/>
                <stop offset="100%" stop-color="#060a18"/>
              </radialGradient>
            </defs>
            <rect width="180" height="100" fill="url(#nbBg)"/>
            <g stroke="#060a18" stroke-width="2">
              <rect x="44" y="22" width="22" height="22" rx="4" fill="#22ff88"/>
              <rect x="68" y="22" width="22" height="22" rx="4" fill="#22ff88"/>
              <rect x="68" y="46" width="22" height="22" rx="4" fill="#00f5ff"/>
              <rect x="92" y="46" width="22" height="22" rx="4" fill="#00f5ff"/>
              <rect x="116" y="46" width="22" height="22" rx="4" fill="#ff2a85"/>
              <rect x="92" y="22" width="22" height="22" rx="4" fill="#ffb800"/>
              <rect x="44" y="46" width="22" height="22" rx="4" fill="#a855f7"/>
            </g>
          </svg>`;
    }
  }

  // ==================== EMBEDDED GAME LAUNCHER ====================
  function onTelegramBackFromGame() {
    closeGameLauncher();
  }

  function launchGame(game) {
    activeGame = game;
    sessionSeconds = 0;
    sessionCoins = 0;
    state.gamesPlayed += 1;
    state.lastPlayedGame = game.id;
    saveState();

    const modal = document.getElementById('game-modal');
    const iframe = document.getElementById('game-iframe');
    const loader = document.getElementById('game-loader');
    const loaderText = document.getElementById('game-loader-text');
    const titleEl = document.getElementById('active-game-title');
    const earnEl = document.getElementById('active-game-earn');
    const extEl = document.getElementById('btn-external-game');

    titleEl.textContent = game.title + ': ' + game.subtitle;
    earnEl.textContent = '+0 ◆ · 00:00';
    loaderText.textContent = 'Launching ' + game.title + '...';
    loader.classList.remove('done');
    extEl.href = game.url;

    iframe.onload = () => {
      loader.classList.add('done');
    };
    iframe.src = game.url;
    modal.classList.remove('hidden');

    tgBridge.haptic('medium');
    tgBridge.showBackButton(onTelegramBackFromGame);

    clearInterval(sessionTimer);
    const coinsPerTick = Math.max(1, Math.round((game.rewardPerMin || 60) / 12)); // award every 5s
    sessionTimer = setInterval(() => {
      sessionSeconds += 1;
      state.playSeconds += 1;
      if (sessionSeconds % 5 === 0) {
        sessionCoins += coinsPerTick;
        state.coins += coinsPerTick;
        saveState();
      }
      const mm = String(Math.floor(sessionSeconds / 60)).padStart(2, '0');
      const ss = String(sessionSeconds % 60).padStart(2, '0');
      earnEl.textContent = '+' + sessionCoins + ' ◆ · ' + mm + ':' + ss;
    }, 1000);

    renderHeader();
    renderMissions();
  }

  function closeGameLauncher() {
    if (!activeGame) return;
    clearInterval(sessionTimer);
    sessionTimer = null;

    const modal = document.getElementById('game-modal');
    const iframe = document.getElementById('game-iframe');
    modal.classList.add('hidden');
    iframe.onload = null;
    iframe.src = 'about:blank';

    tgBridge.hideBackButton(onTelegramBackFromGame);
    tgBridge.haptic('light');

    const earned = sessionCoins;
    const gTitle = activeGame.title;
    activeGame = null;

    if (earned > 0) {
      showToast('🎮 Session complete in ' + gTitle + ': +' + earned + ' Neon Coins!');
    }
    renderAll();
  }

  // ==================== LEADERBOARD ENGINE ====================
  const BASE_PLAYERS = [
    { id: 'bot1', name: 'CyberKira', tag: 'TON Legend', coins: 24850, weekly: 8420, color: '#00f5ff' },
    { id: 'bot2', name: 'NovaPulse', tag: 'Orbit Master', coins: 19400, weekly: 6950, color: '#ff2a85' },
    { id: 'bot3', name: 'Vortex99', tag: 'Swarm King', coins: 16250, weekly: 5800, color: '#ffb800' },
    { id: 'bot4', name: 'NeonDrifter', tag: 'Planet Lord', coins: 12900, weekly: 4650, color: '#a855f7' },
    { id: 'bot5', name: 'ZeroLatency', tag: 'Arcade Pro', coins: 9850, weekly: 3720, color: '#22ff88' },
    { id: 'bot6', name: 'PixelBlade', tag: 'Block Ace', coins: 7400, weekly: 2890, color: '#38bdf8' },
    { id: 'bot7', name: 'SynthWave', tag: 'Combo x12', coins: 5150, weekly: 2100, color: '#f472b6' },
    { id: 'bot8', name: 'Hyperion', tag: 'Challenger', coins: 3420, weekly: 1450, color: '#facc15' },
    { id: 'bot9', name: 'AstraTON', tag: 'Rookie Pro', coins: 1850, weekly: 920, color: '#c084fc' },
    { id: 'bot10', name: 'BitRunner', tag: 'Pilot', coins: 950, weekly: 480, color: '#4ade80' },
    { id: 'bot11', name: 'EchoSpark', tag: 'Pilot', coins: 420, weekly: 220, color: '#60a5fa' }
  ];

  function getLeaderboardEntries(scope) {
    const me = {
      id: 'me',
      name: user.firstName + ' (You)',
      tag: 'Streak ' + state.streak + 'd · ' + state.gamesPlayed + ' games',
      score: state.coins,
      color: '#00f5ff',
      isMe: true
    };
    if (scope === 'squad') {
      const squad = [me];
      if (state.referredBy) {
        squad.push({
          id: 'ref',
          name: 'Pilot #' + state.referredBy.slice(-4),
          tag: 'Invited You',
          score: 3650,
          color: '#ff2a85',
          isMe: false
        });
      }
      return squad.sort((a, b) => b.score - a.score);
    }
    const list = BASE_PLAYERS.map((p) => ({
      id: p.id,
      name: p.name,
      tag: p.tag,
      score: scope === 'weekly' ? p.weekly : p.coins,
      color: p.color,
      isMe: false
    }));
    list.push(me);
    return list.sort((a, b) => b.score - a.score);
  }

  function getMyGlobalRank() {
    const entries = getLeaderboardEntries('global');
    const idx = entries.findIndex((e) => e.isMe);
    return idx >= 0 ? idx + 1 : entries.length;
  }

  function getRankTitle(coins) {
    if (coins >= 15000) return 'Cyber Legend';
    if (coins >= 5000) return 'Neon Master';
    if (coins >= 1500) return 'Arcade Ace';
    if (coins >= 500) return 'Star Striker';
    return 'Rookie Pilot';
  }

  // ==================== QUESTS / MISSIONS ====================
  function getMissions() {
    return [
      {
        id: 'play_1',
        icon: '🎮',
        title: 'Launch Any Arcade Game',
        progress: Math.min(1, state.gamesPlayed),
        target: 1,
        reward: 200
      },
      {
        id: 'watch_1',
        icon: '▶',
        title: 'Watch 1 Rewarded Ad',
        progress: Math.min(1, state.adsWatchedToday),
        target: 1,
        reward: 250
      },
      {
        id: 'share_1',
        icon: '✈',
        title: 'Share Your Invite Link',
        progress: state.sharedOnce ? 1 : 0,
        target: 1,
        reward: 300
      },
      {
        id: 'streak_3',
        icon: '🔥',
        title: 'Reach a 3-Day Streak',
        progress: Math.min(3, state.streak),
        target: 3,
        reward: 600
      }
    ];
  }

  function claimMission(missionId) {
    const m = getMissions().find((item) => item.id === missionId);
    if (!m || state.claimedMissions[missionId] || m.progress < m.target) return;
    state.claimedMissions[missionId] = true;
    state.coins += m.reward;
    saveState();
    tgBridge.haptic('success');
    burstParticles();
    showToast('✦ Quest Complete! +' + m.reward + ' Neon Coins');
    renderAll();
  }

  // ==================== REFERRAL LINK & SHARE ====================
  function getReferralLink() {
    return 'https://t.me/' + RUNTIME.botUsername + '?startapp=ref_' + user.id;
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    document.body.removeChild(ta);
  }

  // ==================== RENDERING FUNCTIONS ====================
  function renderHeader() {
    document.getElementById('user-avatar').textContent = user.initial;
    document.getElementById('user-name').textContent = user.firstName;
    const envBadge = document.getElementById('env-badge');
    if (tgBridge.isTg) {
      envBadge.textContent = 'TG LIVE';
      envBadge.classList.add('tg');
    } else {
      envBadge.textContent = 'WEB';
      envBadge.classList.remove('tg');
    }

    const rank = getMyGlobalRank();
    document.getElementById('user-rank-mini').textContent = 'Rank #' + rank + ' · ' + getRankTitle(state.coins);
    document.getElementById('hdr-coins').textContent = state.coins.toLocaleString();
    document.getElementById('hdr-streak').textContent = state.streak + 'd';
  }

  function renderHeroAndAds() {
    const left = Math.max(0, RUNTIME.maxDailyAds - state.adsWatchedToday);
    const chestDone = state.chestDate === todayKey();
    const liveAds = isLiveAdsgramReady();

    const modeBadge = document.getElementById('ads-mode-badge');
    modeBadge.textContent = liveAds ? 'ADSGRAM LIVE' : 'SANDBOX MODE';
    modeBadge.classList.toggle('live', liveAds);

    const heroBtn = document.getElementById('btn-hero-watch-ad');
    const heroLbl = document.getElementById('hero-ad-btn-label');
    heroBtn.disabled = left <= 0;
    heroLbl.textContent = left > 0
      ? 'Watch Ad → +' + RUNTIME.rewardPerAd + ' Coins'
      : 'All Daily Ad Claims Completed';

    document.getElementById('hero-ads-remaining').textContent = left + ' / ' + RUNTIME.maxDailyAds + ' claims left today';
    document.getElementById('hero-chest-status').textContent = chestDone ? 'Daily Chest Opened ✓' : 'Daily Chest Ready';

    document.getElementById('rewards-ads-sub').textContent =
      (liveAds ? 'Adsgram TON USDT' : 'Sandbox Preview') + ' · ' + left + ' / ' + RUNTIME.maxDailyAds + ' left today';
    const rAdBtn = document.getElementById('btn-rewards-watch-ad');
    rAdBtn.disabled = left <= 0;
    rAdBtn.textContent = left > 0 ? 'WATCH' : 'DONE';

    const chestBtn = document.getElementById('btn-rewards-chest');
    chestBtn.disabled = chestDone;
    chestBtn.textContent = chestDone ? 'OPENED' : 'OPEN';
    chestBtn.className = 'btn-mini ' + (chestDone ? 'done' : 'gold');
    document.getElementById('rewards-chest-sub').textContent = chestDone
      ? 'Come back tomorrow for a fresh Mystery Chest!'
      : 'Watch 1 ad to unlock +500 to +1,500 random bonus';

    // Red notification dot on Rewards tab if check-in or mission claimable
    const hasClaimableMission = getMissions().some((m) => !state.claimedMissions[m.id] && m.progress >= m.target);
    const showDot = canCheckinToday() || !chestDone || hasClaimableMission;
    document.getElementById('nav-rewards-dot').classList.toggle('hidden', !showDot);
  }

  function renderGamesGrid() {
    const grid = document.getElementById('games-grid');
    const games = CFG.games || [];
    grid.innerHTML = '';

    games.forEach((g) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'game-card';
      card.dataset.gameId = g.id;
      card.innerHTML = `
        <div class="game-art-wrap">
          <span class="game-badge ${g.badgeType || 'hot'}">${g.badge}</span>
          ${getGameArtworkSvg(g.id)}
          <span class="game-rate-pill">+${g.rewardPerMin} ◆/m</span>
        </div>
        <div class="game-card-body">
          <div class="game-genre">${g.genre}</div>
          <div class="game-title">${g.title}</div>
          <div class="game-sub">${g.subtitle}</div>
          <div class="game-play-cta">
            <span>▶ PLAY</span>
            <span class="game-players">● ${g.players}</span>
          </div>
        </div>
      `;
      card.addEventListener('click', () => launchGame(g));
      grid.appendChild(card);
    });
  }

  function renderStreakUI() {
    const rewards = CFG.dailyStreakRewards || [];
    const available = canCheckinToday();
    const targetDay = nextStreakDay();

    const buildCells = (compact) => rewards.map((r) => {
      const isClaimed = available
        ? (state.lastCheckinDate === yesterdayKey() && r.day <= state.streak && state.streak < 7)
        : r.day <= state.streak;
      const isCurrent = available && r.day === targetDay;
      const cls = [
        'streak-cell',
        isClaimed ? 'claimed' : '',
        isCurrent ? 'current' : '',
        r.mega ? 'mega' : ''
      ].filter(Boolean).join(' ');

      const valText = isClaimed
        ? '✓'
        : '+' + (r.coins >= 1000 && compact ? (r.coins / 1000).toFixed(1) + 'k' : r.coins);

      return `<div class="${cls}">
        <span class="sc-day">${compact ? 'D' + r.day : r.label}</span>
        <span class="sc-val">${valText}</span>
      </div>`;
    }).join('');

    document.getElementById('home-streak-strip').innerHTML = buildCells(true);
    document.getElementById('full-streak-grid').innerHTML = buildCells(false);

    const activeReward = rewards[targetDay - 1] || { coins: 150 };
    document.getElementById('streak-badge').textContent = available ? 'DAY ' + targetDay : 'CLAIMED';
    document.getElementById('rewards-streak-pill').textContent = state.streak + ' / 7';

    const homeBtn = document.getElementById('btn-home-checkin');
    const fullBtn = document.getElementById('btn-rewards-checkin');
    if (available) {
      homeBtn.disabled = false;
      fullBtn.disabled = false;
      homeBtn.textContent = 'Claim Day ' + targetDay + ' Reward (+' + activeReward.coins.toLocaleString() + ' Coins)';
      fullBtn.textContent = 'Claim Day ' + targetDay + ' (+' + activeReward.coins.toLocaleString() + ' Coins)';
    } else {
      homeBtn.disabled = true;
      fullBtn.disabled = true;
      homeBtn.textContent = '✓ Day ' + state.streak + ' Claimed — Return Tomorrow';
      fullBtn.textContent = '✓ Checked In Today (Day ' + state.streak + ')';
    }
  }

  function renderMissions() {
    const container = document.getElementById('missions-list');
    const missions = getMissions();
    container.innerHTML = '';

    missions.forEach((m) => {
      const claimed = Boolean(state.claimedMissions[m.id]);
      const ready = !claimed && m.progress >= m.target;
      const pct = Math.min(100, Math.round((m.progress / m.target) * 100));

      const row = document.createElement('div');
      row.className = 'mission-item';
      row.innerHTML = `
        <div class="reward-icon-box purple">${m.icon}</div>
        <div class="reward-info">
          <div class="reward-name">${m.title}</div>
          <div class="reward-desc">+${m.reward} Coins · ${m.progress}/${m.target}</div>
          <div class="mission-progress-bar">
            <div class="mission-progress-fill" style="width:${pct}%"></div>
          </div>
        </div>
        <button class="btn-mini ${claimed ? 'done' : ready ? 'primary' : ''}" type="button" ${ready ? '' : 'disabled'}>
          ${claimed ? 'DONE' : ready ? 'CLAIM' : m.progress + '/' + m.target}
        </button>
      `;
      if (ready) {
        row.querySelector('button').addEventListener('click', () => claimMission(m.id));
      }
      container.appendChild(row);
    });
  }

  function renderLeaderboard() {
    const entries = getLeaderboardEntries(lbScope);
    const podiumEl = document.getElementById('lb-podium');
    const meCardEl = document.getElementById('lb-me-card');
    const listEl = document.getElementById('lb-list');

    // Top 3 podium (2nd, 1st, 3rd visual order)
    const top3 = [entries[1], entries[0], entries[2]];
    const crowns = ['🥈', '👑', '🥉'];
    const rankNums = [2, 1, 3];
    podiumEl.innerHTML = top3.map((p, idx) => {
      if (!p) {
        return `<div class="podium-slot">
          <div class="podium-crown">${crowns[idx]}</div>
          <div class="podium-av" style="background:#263056;color:#7c8bb8">?</div>
          <div class="podium-name">Open Spot</div>
          <div class="podium-score">—</div>
        </div>`;
      }
      return `<div class="podium-slot rank-${rankNums[idx]}">
        <div class="podium-crown">${crowns[idx]}</div>
        <div class="podium-av" style="background:${p.color}">${p.name.charAt(0).toUpperCase()}</div>
        <div class="podium-name">${escapeHtml(p.name)}</div>
        <div class="podium-score">◆ ${p.score.toLocaleString()}</div>
      </div>`;
    }).join('');

    const myIdx = entries.findIndex((e) => e.isMe);
    const me = entries[myIdx];
    meCardEl.innerHTML = `
      <div class="lb-left">
        <span class="lb-rank-num">#${myIdx + 1}</span>
        <div class="lb-av" style="background:linear-gradient(135deg,#00f5ff,#ff2a85)">${user.initial}</div>
        <div>
          <div class="lb-name">${escapeHtml(user.firstName)} (You)</div>
          <div class="lb-tag">${getRankTitle(state.coins)} · ${state.gamesPlayed} games played</div>
        </div>
      </div>
      <div class="lb-coins">◆ ${me.score.toLocaleString()}</div>
    `;

    const rest = entries.slice(3);
    if (rest.length === 0) {
      listEl.innerHTML = `<div class="card"><div class="card-sub" style="text-align:center">Invite friends in the Invite tab to compete in your private Squad leaderboard!</div></div>`;
    } else {
      listEl.innerHTML = rest.map((p, i) => `
        <div class="lb-row ${p.isMe ? 'is-me' : ''}">
          <div class="lb-left">
            <span class="lb-rank-num">#${i + 4}</span>
            <div class="lb-av" style="background:${p.color}">${p.name.charAt(0).toUpperCase()}</div>
            <div>
              <div class="lb-name">${escapeHtml(p.name)}</div>
              <div class="lb-tag">${escapeHtml(p.tag)}</div>
            </div>
          </div>
          <div class="lb-coins">◆ ${p.score.toLocaleString()}</div>
        </div>
      `).join('');
    }
  }

  function renderInviteTab() {
    document.getElementById('ref-link-display').textContent = getReferralLink();
    document.getElementById('inv-count').textContent = String(state.invitesCount);
    document.getElementById('inv-earned').textContent = state.invitesEarned.toLocaleString();

    const milestones = [
      { target: 1, icon: '⚡', title: 'First Recruit', reward: '+1,000 ◆' },
      { target: 3, icon: '🔥', title: 'Neon Trio', reward: '+3,500 ◆' },
      { target: 10, icon: '👑', title: 'Arcade Commander', reward: '+15,000 ◆' }
    ];
    document.getElementById('invite-milestones').innerHTML = milestones.map((m) => `
      <div class="milestone-item">
        <div class="milestone-left">
          <span class="milestone-ico">${m.icon}</span>
          <div>
            <div class="milestone-title">${m.title}</div>
            <div class="milestone-sub">${Math.min(state.invitesCount, m.target)} / ${m.target} friends invited</div>
          </div>
        </div>
        <span class="milestone-reward">${m.reward}</span>
      </div>
    `).join('');
  }

  function renderAll() {
    renderHeader();
    renderHeroAndAds();
    renderStreakUI();
    renderMissions();
    renderLeaderboard();
    renderInviteTab();
  }

  // ==================== NAVIGATION & TOAST ====================
  function switchTab(tabName) {
    currentTab = tabName;
    document.querySelectorAll('.tab-panel').forEach((sec) => {
      sec.classList.toggle('active', sec.id === 'tab-' + tabName);
    });
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      const isActive = btn.dataset.tab === tabName;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-current', isActive ? 'page' : 'false');
    });
    tgBridge.haptic('light');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, 3000);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ==================== PARTICLE CONFETTI BURST ====================
  function burstParticles() {
    const canvas = document.getElementById('fx-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#00f5ff', '#ff2a85', '#ffb800', '#22ff88', '#a855f7'];
    const cx = window.innerWidth * 0.5;
    const cy = window.innerHeight * 0.35;
    const parts = Array.from({ length: 34 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.4 + Math.random() * 5.2;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5,
        size: 3 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1
      };
    });

    let frame = 0;
    function tick() {
      frame += 1;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      let alive = false;
      parts.forEach((p) => {
        if (p.life <= 0) return;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.18;
        p.life -= 0.025;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      });
      ctx.globalAlpha = 1;
      if (alive && frame < 55) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }
    requestAnimationFrame(tick);
  }

  // ==================== EVENT WIRING ====================
  function wireEvents() {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('btn-top-streak').addEventListener('click', () => switchTab('rewards'));
    document.getElementById('btn-top-coins').addEventListener('click', () => switchTab('rank'));

    document.getElementById('btn-hero-watch-ad').addEventListener('click', handleWatchAdReward);
    document.getElementById('btn-rewards-watch-ad').addEventListener('click', handleWatchAdReward);
    document.getElementById('btn-rewards-chest').addEventListener('click', handleOpenDailyChest);

    document.getElementById('btn-home-checkin').addEventListener('click', handleDailyCheckin);
    document.getElementById('btn-rewards-checkin').addEventListener('click', handleDailyCheckin);

    document.getElementById('btn-close-game').addEventListener('click', closeGameLauncher);
    document.getElementById('btn-ingame-ad').addEventListener('click', handleWatchAdReward);

    document.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        lbScope = btn.dataset.scope;
        document.querySelectorAll('.seg-btn').forEach((b) => {
          const on = b === btn;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        tgBridge.haptic('light');
        renderLeaderboard();
      });
    });

    document.getElementById('btn-copy-ref').addEventListener('click', () => {
      const link = getReferralLink();
      copyToClipboard(link);
      state.sharedOnce = true;
      saveState();
      tgBridge.haptic('success');
      const btn = document.getElementById('btn-copy-ref');
      btn.textContent = 'COPIED!';
      setTimeout(() => { btn.textContent = 'COPY'; }, 1800);
      showToast('Invite link copied! Share it to earn +1,000 Coins/friend.');
      renderMissions();
    });

    document.getElementById('btn-share-tg').addEventListener('click', () => {
      const link = getReferralLink();
      const text = '⚡ Play 4 instant Neon Arcade games in Telegram & claim +250 free Welcome Coins!';
      state.sharedOnce = true;
      saveState();
      tgBridge.haptic('medium');
      tgBridge.openShare(link, text);
      showToast('Invite link ready! Claim your Share Quest in Rewards.');
      renderMissions();
    });

    document.getElementById('btn-stars-vip').addEventListener('click', () => {
      tgBridge.haptic('medium');
      showToast('⭐ Connect your BotFather Stars Invoice endpoint to enable 50 ⭐ VIP checkout!');
    });

    // Re-check Adsgram async script load after a brief tick
    setTimeout(renderHeroAndAds, 1200);
  }

  // ==================== BOOTSTRAP ====================
  tgBridge.init();
  processStartParam();
  renderGamesGrid();
  renderAll();
  wireEvents();
})();
