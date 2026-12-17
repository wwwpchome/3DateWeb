export const VENUES = ["cafe", "park", "restaurant"] as const;
export type VenueId = (typeof VENUES)[number];

export const VIBES = ["first", "flirt", "reunion", "anniversary"] as const;
export type VibeId = (typeof VIBES)[number];

export const ACTIONS = ["wave", "nod", "sip", "blush", "heart", "lean"] as const;
export type ActionId = (typeof ACTIONS)[number];

export const HAIR_STYLES = ["short", "bob", "long", "bun", "wavy", "none"] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

export const GENDERS = ["female", "male", "neutral"] as const;
export type Gender = (typeof GENDERS)[number];

export const BODY_STYLES = ["slim", "standard", "sturdy"] as const;
export type BodyStyle = (typeof BODY_STYLES)[number];

export const PERSONALITY_TAGS = ["温柔", "幽默", "内向", "热情", "文艺", "理性", "傲娇", "阳光"] as const;
export type PersonalityTag = (typeof PERSONALITY_TAGS)[number];

export type Crop = { zoom: number; x: number; y: number };

export type ScriptLine = {
  speaker: "A" | "B";
  text: string;
  action?: ActionId;
};

export type HistoryLine = { speaker: "A" | "B"; text: string };

export type ScriptRequest = {
  nameA: string;
  nameB: string;
  tagsA: string[];
  tagsB: string[];
  venue: VenueId;
  vibe: VibeId;
  seed: number;
  chapter: number;
  history?: HistoryLine[];
};

export type HandMode = "table" | "lap";
export type PropKind = "mug" | "glass" | "cup";

export const DEFAULT_CROP: Crop = { zoom: 1.28, x: 0, y: -0.02 };

export const VENUE_LABEL: Record<VenueId, string> = {
  cafe: "街角咖啡馆",
  park: "日落公园长椅",
  restaurant: "烛光餐厅",
};

export const VIBE_LABEL: Record<VibeId, string> = {
  first: "初次见面",
  flirt: "暧昧约会",
  reunion: "老友重逢",
  anniversary: "情侣纪念日",
};

export const VIBE_HINT: Record<VibeId, string> = {
  first: "礼貌、好奇，把第一面放慢一点。",
  flirt: "含蓄的喜欢，会脸红，也会靠近一点。",
  reunion: "熟悉的玩笑，和那些没说完的近况。",
  anniversary: "把感谢说出口，为这一天碰一杯。",
};

export const HAIR_LABEL: Record<HairStyle, string> = {
  short: "短发",
  bob: "波波头",
  long: "长发",
  bun: "丸子头",
  wavy: "微卷",
  none: "不戴发型",
};

export const GENDER_LABEL: Record<Gender, string> = {
  female: "女",
  male: "男",
  neutral: "中性",
};

export const BODY_LABEL: Record<BodyStyle, string> = {
  slim: "纤细",
  standard: "标准",
  sturdy: "健壮",
};

export function sipLabel(venue: VenueId): string {
  if (venue === "cafe") return "喝咖啡";
  if (venue === "park") return "举杯";
  return "碰杯";
}

export function venueInteraction(venue: VenueId): { hand: HandMode; prop: PropKind } {
  if (venue === "park") return { hand: "lap", prop: "cup" };
  if (venue === "restaurant") return { hand: "table", prop: "glass" };
  return { hand: "table", prop: "mug" };
}

export function lineDuration(text: string): number {
  return Math.min(7000, Math.max(2400, 1500 + text.length * 125));
}
