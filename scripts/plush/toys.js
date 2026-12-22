// The toys, as flat shapes. Each layer: colour, shape, how far it puffs up and how round its edge is.
(() => {
  const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const rect = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
  const text = (s, x, y, size, font) => (c) => { c.font = `${font} ${size}px Flex`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillText(s, x, y); };
  const ink = "#1d1c22", white = "#fffdf8", red = "#f0281e", yellow = "#ffc814", blue = "#1f7bff", sky = "#58c4ff", orange = "#ff7a1a", pink = "#ff6fae", green = "#2fc25b", teal = "#12b8a6", violet = "#7a5cff";
  const T = {};
  T.speaker = { seed: 3, yaw: 0.26, layers: [
    { color: orange, path: "M30 38L56 15Q63 10 63 19V81Q63 90 56 85L30 62Z", round: 16, puff: 13 },
    { color: "#ffb21f", path: rect(11, 33, 26, 34, 8), round: 11, puff: 14 } ] };
  T.wave1 = { seed: 4, strands: 16000, layers: [{ color: ink, path: "M77 37Q84 50 77 63", stroke: 7.5, round: 4, puff: 5 }] };
  T.wave2 = { seed: 5, strands: 22000, layers: [{ color: ink, path: "M88 27Q101 50 88 73", stroke: 7.5, round: 4, puff: 5 }] };
  T.window = { seed: 41, w: 120, h: 100, strands: 110000, yaw: 0.14, layers: [
    { color: white, path: rect(8, 9, 104, 82, 15), round: 12, puff: 13 },
    { color: "#c9c4bb", path: rect(20, 28, 80, 51, 7), round: 6, puff: 0, lift: -5, len: 0.6 },
    { color: sky, path: rect(23, 31, 74, 45, 6), round: 8, puff: 4, lift: -1, len: 0.8 },
    { color: red, path: circle(24, 19.5, 4), round: 4, puff: 4, len: 0.6 },
    { color: yellow, path: circle(36, 19.5, 4), round: 4, puff: 4, len: 0.6 },
    { color: green, path: circle(48, 19.5, 4), round: 4, puff: 4, len: 0.6 } ] };
  T.moon = { seed: 8, yaw: -0.15, layers: [
    { color: yellow, path: "M58 10A41 41 0 1 0 90 62A33 33 0 0 1 58 10Z", round: 17, puff: 15 },
    { color: "#e59a05", path: circle(33, 48, 6) + circle(45, 71, 7.5) + circle(29, 66, 3.6), round: 5, puff: 0, lift: -3, len: 0.7 } ] };
  T.sun = { seed: 9, layers: [
    { color: orange, draw: (c) => { c.translate(50, 50); for (let i = 0; i < 10; i++) { c.rotate(Math.PI / 5); c.beginPath(); c.moveTo(-9.5, -26); c.quadraticCurveTo(-1.5, -46, 0, -45); c.quadraticCurveTo(1.5, -46, 9.5, -26); c.closePath(); c.lineWidth = 3; c.stroke(); c.fill(); } }, round: 7, puff: 6 },
    { color: yellow, path: circle(50, 50, 28), round: 27, puff: 17 } ] };
  T.globe = { seed: 11, yaw: 0.12, layers: [
    { color: blue, path: circle(50, 50, 40), round: 40, puff: 27 },
    { color: green, path: "M27 24Q40 14 49 20Q55 27 45 32Q47 40 37 42Q31 52 24 46Q14 38 27 24ZM52 46Q66 40 74 50Q78 60 68 66Q66 80 57 78Q51 68 54 60Q46 54 52 46ZM66 20Q78 24 82 36Q74 38 68 32Q62 26 66 20ZM20 60Q28 60 31 68Q30 76 26 74Q19 68 20 60Z", round: 4, puff: 2.2, len: 0.85 },
    { color: red, path: circle(77, 33, 5.5), round: 5.5, puff: 6, len: 0.6 } ] };
  T.clock = { seed: 12, layers: [
    { color: ink, path: "M29 82L21 92M71 82L79 92", stroke: 8, round: 4, puff: 5 },
    { color: "#ffb21f", path: circle(24, 21, 12) + circle(76, 21, 12), round: 11, puff: 10 },
    { color: teal, path: circle(50, 54, 37), round: 14, puff: 14 },
    { color: white, path: circle(50, 54, 26), round: 6, puff: 1, lift: -4, len: 0.62 },
    { color: ink, path: "M50 54V37M50 54L61 60", stroke: 6, round: 3, puff: 3.5, len: 0.5 } ] };
  const pips = { 1: [[50, 50]], 2: [[33, 33], [67, 67]], 3: [[31, 31], [50, 50], [69, 69]], 4: [[33, 33], [67, 33], [33, 67], [67, 67]], 5: [[31, 31], [69, 31], [50, 50], [31, 69], [69, 69]], 6: [[33, 29], [67, 29], [33, 50], [67, 50], [33, 71], [67, 71]] };
  for (const n of [1, 2, 3, 4, 5, 6]) T["die" + n] = { seed: 20 + n, yaw: 0.22, pitch: 0.2, roll: -0.1, layers: [
    { color: white, path: rect(14, 14, 72, 72, 18), round: 17, puff: 15 },
    { color: n === 1 ? red : ink, path: pips[n].map(([x, y]) => circle(x, y, n === 1 ? 11 : 7.6)).join(""), round: 5, puff: 0, lift: -2.4, len: 0.62 } ] };
  T.camera = { seed: 30, h: 100, layers: [
    { color: "#5b3fe0", path: rect(32, 17, 30, 20, 7), round: 8, puff: 8 },
    { color: violet, path: rect(9, 27, 82, 56, 14), round: 13, puff: 13 },
    { color: white, path: circle(47, 55, 22), round: 6, puff: 6, len: 0.75 },
    { color: ink, path: circle(47, 55, 14.5), round: 5, puff: 1, lift: -3, len: 0.6 },
    { color: sky, path: circle(42, 50, 4.5), round: 4, puff: 2, len: 0.4 },
    { color: yellow, path: rect(73, 34, 11, 10, 4), round: 4, puff: 3, len: 0.55 } ] };
  T.letter = { seed: 31, roll: 0.06, layers: [
    { color: "#ffd9e6", path: rect(8, 23, 84, 58, 10), round: 11, puff: 11 },
    { color: pink, path: "M12 26Q14 23 20 23H80Q86 23 88 26L54 56Q50 59 46 56Z", round: 8, puff: 4 },
    { color: red, path: "M50 66C38 57 37 47 43.500 45.500C47 44.800 49 47 50 49.500C51 47 53 44.800 56.500 45.500C63 47 62 57 50 66Z", round: 6, puff: 5, len: 0.6 } ] };
  T.stop = { seed: 40, w: 100, h: 100, strands: 260000, fur: 3.4, width: 0.085, yaw: 0.1, pitch: 0.12, layers: [
    { color: red, path: circle(50, 50, 44), round: 24, puff: 15 },
    { color: white, draw: text("STOP", 50, 61, 31, "1000 condensed"), round: 2.6, puff: 1.6, lift: 0.4, len: 0.42 } ] };
  T.house = { seed: 41, strands: 200000, fur: 3.6, width: 0.1, yaw: 0.2, layers: [
    { color: "#c9241b", path: rect(66, 14, 11, 24, 3), round: 5, puff: 7 },
    { color: "#ffe9c9", path: rect(17, 42, 66, 47, 7), round: 9, puff: 11 },
    { color: red, path: "M50 9Q53 9 56 12L93 43Q97 48 90 50H10Q3 48 7 43L44 12Q47 9 50 9Z", round: 12, puff: 13 },
    { color: blue, path: "M40 89V68Q40 58 50 58Q60 58 60 68V89Z", round: 5, puff: 3.5 },
    { color: yellow, path: rect(23, 60, 12, 13, 3) + rect(65, 60, 12, 13, 3), round: 4, puff: 2.6, len: 0.6 },
    { color: yellow, path: circle(55.5, 76, 1.9), round: 2, puff: 3, len: 0.35 } ] };
  T.cloud = { seed: 42, strands: 130000, fur: 5, width: 0.13, h: 74, layers: [{ color: white, draw: (c) => { c.beginPath(); for (const [x, y, r] of [[24, 45, 15], [42, 30, 20], [64, 32, 17], [78, 46, 14], [50, 48, 16]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } c.fill(); c.fillRect(24, 40, 54, 20); }, round: 16, puff: 15 }] };
  T.mic = { seed: 43, layers: [
    { color: ink, path: "M24 48Q24 73 50 73Q76 73 76 48M50 73V88M34 89H66", stroke: 7.5, round: 4, puff: 5 },
    { color: pink, path: rect(34, 8, 32, 54, 16), round: 15, puff: 15 } ], crease: [["M35 34H65M35 44H65", 1.6]] };
  T.key = { seed: 44, roll: 0.5, layers: [
    { color: yellow, draw: (c) => { c.beginPath(); c.arc(30, 50, 21, 0, 7); c.arc(30, 50, 9, 0, 7, true); c.fill("evenodd"); c.lineWidth = 12; c.beginPath(); c.moveTo(48, 50); c.lineTo(88, 50); c.moveTo(72, 52); c.lineTo(72, 66); c.moveTo(86, 52); c.lineTo(86, 63); c.lineWidth = 11; c.stroke(); }, round: 6, puff: 9 } ] };
  T.lock = { seed: 45, layers: [
    { color: "#9aa3b5", path: "M31 48V32Q31 13 50 13Q69 13 69 32V48", stroke: 10, round: 5, puff: 7 },
    { color: teal, path: rect(17, 43, 66, 48, 12), round: 13, puff: 14 },
    { color: ink, path: circle(50, 62, 8.5) + "M45 64L42 81H58L55 64Z", round: 4, puff: 1, lift: 0.6, len: 0.4 } ] };
  T.folder = { seed: 46, strands: 90000, fur: 4, width: 0.14, layers: [
    { color: "#0f5fd6", path: "M8 28Q8 19 16 19H36Q41 19 44 24L47 28H84Q92 28 92 36V80H8Z", round: 9, puff: 9 },
    { color: sky, path: rect(7, 36, 86, 48, 9), round: 10, puff: 11 },
    { color: white, path: "M52 45L38 74M48 45L62 74M36 65H64", stroke: 5.4, round: 3, puff: 2, lift: 0.3, len: 0.45 } ] };
  T.option = { seed: 47, strands: 70000, fur: 3.6, pitch: 0.3, yaw: 0.1, layers: [
    { color: "#c7ccd8", path: rect(9, 14, 82, 78, 17), round: 9, puff: 7 },
    { color: white, path: rect(15, 12, 70, 68, 14), round: 9, puff: 7, lift: 2 },
    { color: ink, path: "M30 34H41L58 60H70M56 34H70", stroke: 5.6, round: 3, puff: 1.5, len: 0.42 } ] };
  T.space = { seed: 48, w: 240, h: 100, strands: 150000, fur: 3.6, pitch: 0.3, yaw: 0.04, layers: [
    { color: "#c7ccd8", path: rect(9, 14, 222, 78, 17), round: 9, puff: 7 },
    { color: white, path: rect(15, 12, 210, 68, 14), round: 9, puff: 7, lift: 2 },
    { color: ink, draw: text("space", 120, 56, 34, "640 normal"), round: 2.4, puff: 1.4, len: 0.4 } ] };
  T.duck = { seed: 49, strands: 90000, fur: 4.6, width: 0.15, yaw: -0.2, layers: [
    { color: yellow, path: "M12 58Q10 46 20 50Q34 58 44 52Q74 46 84 58Q90 88 52 90Q14 90 12 58Z", round: 18, puff: 15 },
    { color: yellow, path: circle(62, 33, 23), round: 21, puff: 17 },
    { color: orange, path: "M78 32Q94 32 95 39Q92 46 79 44Q74 38 78 32Z", round: 6, puff: 7, len: 0.6 },
    { color: "#f0a800", path: "M26 62Q40 58 56 64Q54 80 38 79Q26 76 26 62Z", round: 8, puff: 5 },
    { color: ink, path: circle(68, 27, 4), round: 4, puff: 3, len: 0.25 } ] };
  T.pom = { seed: 50, strands: 60000, fur: 9, width: 0.3, layers: [{ color: pink, path: circle(50, 50, 33), round: 33, puff: 30 }] };
  window.TOYS = T;
})();
