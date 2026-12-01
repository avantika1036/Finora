/** Finora's shared palettes. The current palette is mutated in place so existing
 * screen imports stay live when the user switches between dark and light mode. */
export type ThemeMode = "dark" | "light";

type ThemeColors = {
  bg: string; bgTop: string; bar: string; screenGlow: string; glowTeal: string; glowIndigo: string;
  glowTealOpacity: number; glowIndigoOpacity: number; chartFillOpacity: number;
  card: string; cardAlt: string; cardSoft: string; track: string; glassTop: string; glassBottom: string;
  chartSurface: string; chartBorder: string;
  glassSheenTop: string; glassSheenMid: string; heroTop: string; heroBottom: string; heroBorder: string;
  border: string; borderStrong: string; text: string; muted: string; faint: string;
  accent: string; accentDeep: string; accentSoft: string; teal: string; tealSoft: string;
  pos: string; posSoft: string; neg: string; negSoft: string; violet: string; violetSoft: string; amber: string;
  expenseSelectedBg: string; expenseSelectedText: string; incomeSelectedBg: string; incomeSelectedText: string; transferSelectedBg: string; transferSelectedText: string;
};

const darkPalette: ThemeColors = {
  bg: "#06111D",
  bgTop: "#0A1B2D",
  bar: "#07131F",
  screenGlow: "#0A1B2D",
  glowTeal: "#1FA8C4",
  glowIndigo: "#565BEA",
  glowTealOpacity: 0.22,
  glowIndigoOpacity: 0.16,
  chartFillOpacity: 0.16,
  // Restore the earlier lighter, more translucent slate glass treatment.
  card: "rgba(20, 40, 62, 0.72)",
  cardAlt: "rgba(255, 255, 255, 0.06)",
  cardSoft: "rgba(255, 255, 255, 0.11)",
  track: "rgba(255, 255, 255, 0.10)",
  glassTop: "rgba(26, 48, 70, 0.70)",
  glassBottom: "rgba(12, 28, 46, 0.74)",
  glassSheenTop: "rgba(255,255,255,0.045)",
  glassSheenMid: "rgba(255,255,255,0.008)",
  chartSurface: "#0C2034",
  chartBorder: "rgba(170, 195, 225, 0.42)",
  heroTop: "#24346B",
  heroBottom: "#17264A",
  heroBorder: "rgba(154, 163, 241, 0.78)",
  // Slightly brighter, cool-white edges make dark glass cards easier to distinguish.
  border: "rgba(200, 216, 240, 0.24)",
  borderStrong: "rgba(210, 226, 246, 0.20)",
  text: "#E9EFF6",
  muted: "#9BAFC3",
  faint: "#6A8199",
  accent: "#5D62EE",
  accentDeep: "#484CD2",
  accentSoft: "rgba(93, 98, 238, 0.18)",
  teal: "#2FE0C6",
  tealSoft: "rgba(47, 224, 198, 0.12)",
  pos: "#3CCB85",
  posSoft: "rgba(60, 203, 133, 0.14)",
  neg: "#F2576E",
  negSoft: "rgba(242, 87, 110, 0.14)",
  violet: "#B390FF",
  violetSoft: "rgba(167, 139, 250, 0.16)",
  amber: "#FBBF24",
  expenseSelectedBg: "#F2576E",
  expenseSelectedText: "#07121F",
  incomeSelectedBg: "#3CCB85",
  incomeSelectedText: "#07121F",
  transferSelectedBg: "#5D62EE",
  transferSelectedText: "#FFFFFF",
};

const lightPalette: ThemeColors = {
  // Cool, slightly deeper blue-grey canvas keeps white cards clearly separated.
  bg: "#F6F8FC",
  bgTop: "#F2F5FB",
  bar: "#FBFCFF",
  screenGlow: "#EEF3FA",
  // Very restrained blue and indigo light; avoid a teal wash in Light Mode.
  glowTeal: "#86A9C4",
  glowIndigo: "#9B9AE0",
  glowTealOpacity: 0.14,
  glowIndigoOpacity: 0.1,
  chartFillOpacity: 0.12,
  // Near-white cards sit clearly above a lighter neutral canvas.
  card: "rgba(255, 255, 255, 0.995)",
  cardAlt: "#EAF0F7",
  cardSoft: "#E0E8F2",
  track: "#D9E2EF",
  glassTop: "#FFFFFF",
  glassBottom: "#F4F8FC",
  glassSheenTop: "rgba(255,255,255,0.24)",
  glassSheenMid: "rgba(255,255,255,0.05)",
  chartSurface: "#F2F7FC",
  chartBorder: "rgba(69, 88, 119, 0.25)",
  heroTop: "#EDF4FF",
  heroBottom: "#e4e8fd",
  heroBorder: "rgba(97, 102, 246, 0.76)",
  border: "rgba(65, 83, 108, 0.27)",
  borderStrong: "rgba(65, 83, 108, 0.39)",
  text: "#15243A",
  muted: "#4D6078",
  faint: "#687B92",
  accent: "#554BCB",
  accentDeep: "#443BAF",
  accentSoft: "rgba(85, 75, 203, 0.12)",
  teal: "#176F70",
  tealSoft: "rgba(23, 111, 112, 0.11)",
  // Deeper semantic colours remain legible on pale surfaces.
  pos: "#15803D",
  posSoft: "rgba(21, 128, 61, 0.12)",
  neg: "#DC3A45",
  negSoft: "rgba(220, 58, 69, 0.12)",
  violet: "#654AB4",
  violetSoft: "rgba(101, 74, 180, 0.12)",
  amber: "#95600B",
  // Light selected states use a tinted surface + deep foreground, not neon fills.
  expenseSelectedBg: "#FBE7EA",
  expenseSelectedText: "#DC3A45",
  incomeSelectedBg: "#DFF3E8",
  incomeSelectedText: "#15803D",
  transferSelectedBg: "#E9E8FF",
  transferSelectedText: "#5147C7",
};

export const c: ThemeColors = { ...darkPalette };
let activeMode: ThemeMode = "dark";

export const applyTheme = (mode: ThemeMode) => {
  activeMode = mode;
  Object.assign(c, mode === "light" ? lightPalette : darkPalette);
};

export const getThemeMode = () => activeMode;

/** Brand gradient lifted from the Finora logo: violet → blue → teal. */
export const brandGradient = ["#756BFA", "#347FEA"] as const;
export const brandGradientFull = ["#756BFA", "#347FEA", "#36C9A2"] as const;

const hexRgb = (hex: string) => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match) return null;
  const value = match[1];
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
};

/** Darken bright category hues in Light Mode so the glyph remains readable on a tinted tile. */
export const iconForeground = (hex: string) => {
  if (activeMode !== "light") return hex;
  const rgb = hexRgb(hex);
  if (!rgb) return hex;
  const luminance = rgb.reduce((sum, channel, index) => {
    const value = channel / 255;
    const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
  if (luminance < 0.32) return hex;
  return `#${rgb.map((channel) => Math.round(channel * 0.68).toString(16).padStart(2, "0")).join("")}`;
};

export const iconTileFill = (hex: string) => {
  const rgb = hexRgb(hex);
  if (!rgb) return activeMode === "light" ? "rgba(70, 90, 120, 0.09)" : `${hex}26`;
  const [red, green, blue] = rgb;
  return activeMode === "light"
    ? `rgba(${red}, ${green}, ${blue}, 0.14)`
    : `rgba(${red}, ${green}, ${blue}, 0.15)`;
};
export const r = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };
export const num = { fontVariant: ["tabular-nums" as const], letterSpacing: -0.4 };
