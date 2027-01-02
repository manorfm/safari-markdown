const LIGHT = {
  base: ["#2c6797", "#227568", "#735395", "#946522"],
  heat: ["#cc762e", "#d45443", "#831f30"],
  isolated: "#52697d",
};
const DARK = {
  base: ["#86b8e8", "#6ac8b6", "#c0a7df", "#deb278"],
  heat: ["#e6a15c", "#f08173", "#bc4050"],
  isolated: "#a0afc2",
};

export function vaultNodeColor(tone, heat, dark) {
  const palette = dark ? DARK : LIGHT;
  if (tone === "isolated") return palette.isolated;
  const stops = [palette.base[tone % palette.base.length], ...palette.heat];
  const position = Math.max(0, Math.min(1, heat)) * (stops.length - 1);
  const from = Math.min(Math.floor(position), stops.length - 2);
  const blend = position - from;
  const first = Number.parseInt(stops[from].slice(1), 16);
  const last = Number.parseInt(stops[from + 1].slice(1), 16);
  const rgb = [16, 8, 0].map((shift) => {
    const start = (first >> shift) & 255;
    const end = (last >> shift) & 255;
    return Math.round(start + (end - start) * blend).toString(16).padStart(2, "0");
  });
  return "#" + rgb.join("");
}
