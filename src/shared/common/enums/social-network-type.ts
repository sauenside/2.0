export const SocialNetworkType = {
  INSTAGRAM: "INSTAGRAM",
  TELEGRAM: "TELEGRAM",
  WHATSAPP: "WHATSAPP",
  TIKTOK: "TIKTOK",
  YOUTUBE: "YOUTUBE",
  FACEBOOK: "FACEBOOK",
  X: "X",
  LINKEDIN: "LINKEDIN",
  DISCORD: "DISCORD",
  REDDIT: "REDDIT",
  SNAPCHAT: "SNAPCHAT",
  PINTEREST: "PINTEREST",
  VK: "VK",
  THREADS: "THREADS",
  WECHAT: "WECHAT",
  VIBER: "VIBER",
  TWITCH: "TWITCH",
  GITHUB: "GITHUB",
} as const;

export type SocialNetworkType =
  (typeof SocialNetworkType)[keyof typeof SocialNetworkType];