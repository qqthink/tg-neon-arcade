/**
 * ZW Neon Arcade — Telegram Mini App Configuration
 * ------------------------------------------------
 * Quick 10-second live monetization setup:
 * 1. Set `botUsername` to your @BotFather bot username (without the @).
 * 2. Paste your Adsgram Reward Block ID from https://partner.adsgram.ai into `adsgramRewardBlockId`.
 * 3. Optional: override any setting via URL query params, e.g.:
 *    ?blockId=5432&bot=ZWNeonArcadeBot&debug=1
 */
window.ARCADE_CONFIG = {
  appName: 'ZW Neon Arcade',
  tagline: 'Play · Earn · Dominate',
  botUsername: 'ZWNeonArcadeBot',
  miniAppShortName: 'arcade',
  adsgramRewardBlockId: '',        // e.g. "5432" from partner.adsgram.ai
  adsgramInterstitialBlockId: '',  // e.g. "int-5432" (optional)
  adsgramDebug: false,             // Set true only while testing live Adsgram debug ads
  rewardPerAd: 500,
  maxDailyAds: 5,
  referralReward: 1000,
  welcomeRefBonus: 250,
  privacyUrl: './privacy.html',
  termsUrl: './terms.html',
  games: [
    {
      id: 'orbit-breaker',
      title: 'Orbit Breaker',
      subtitle: 'Neon Pulse',
      genre: 'ACTION ROGUELITE',
      badge: 'HOT',
      badgeType: 'hot',
      accent: '#00f5ff',
      secondary: '#ff2a85',
      url: 'https://qqthink.github.io/orbit-breaker/',
      rewardPerMin: 60,
      players: '14.2K',
      description: 'Phase-shift orbital rings, flip polarity, and shatter neon laser waves.'
    },
    {
      id: 'cosmic-merge',
      title: 'Cosmic Merge',
      subtitle: 'Neon Planets',
      genre: 'PHYSICS PUZZLE',
      badge: 'TOP RATED',
      badgeType: 'gold',
      accent: '#ffb800',
      secondary: '#00f5ff',
      url: 'https://qqthink.github.io/cosmic-merge/',
      rewardPerMin: 55,
      players: '11.8K',
      description: 'Drop & fuse glowing celestial bodies to forge a Supernova core.'
    },
    {
      id: 'neon-swarm',
      title: 'Neon Swarm',
      subtitle: 'Core Survivor',
      genre: 'AUTO-SHOOTER',
      badge: 'BOSS RUSH',
      badgeType: 'purple',
      accent: '#a855f7',
      secondary: '#00f5ff',
      url: 'https://qqthink.github.io/neon-swarm/',
      rewardPerMin: 75,
      players: '18.5K',
      description: '60 FPS cyber-arena bullet heaven with 6 weapon evolutions & bosses.'
    },
    {
      id: 'neon-block-blast',
      title: 'Neon Block Blast',
      subtitle: 'Hyper Grid',
      genre: 'BLOCK PUZZLE',
      badge: 'NEW',
      badgeType: 'green',
      accent: '#22ff88',
      secondary: '#00f5ff',
      url: 'https://qqthink.github.io/neon-block-blast/',
      rewardPerMin: 50,
      players: '6.4K',
      description: 'Snap luminescent tetrominoes, chain line combos, and chase infinite multipliers.'
    }
  ],
  dailyStreakRewards: [
    { day: 1, coins: 150, label: 'Day 1' },
    { day: 2, coins: 250, label: 'Day 2' },
    { day: 3, coins: 400, label: 'Day 3' },
    { day: 4, coins: 600, label: 'Day 4' },
    { day: 5, coins: 900, label: 'Day 5' },
    { day: 6, coins: 1300, label: 'Day 6' },
    { day: 7, coins: 2500, label: 'MEGA', mega: true }
  ]
};
