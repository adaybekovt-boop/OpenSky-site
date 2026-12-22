// Packs the app's own Commands/*.json into public/library.json. Usage: node scripts/build-library.mjs ../OpenSky
import fs from "node:fs";
import path from "node:path";
import { createJiti } from "jiti";

const root = process.argv[2] ?? "../OpenSky";
const dir = path.join(root, "Commands");
const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));

const commands = [];
let tables = {};
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json") && !f.startsWith("_")).sort()) {
  const d = read(f);
  if (f === "tables.json") tables = { ...d, sites: [...(d.sites ?? []), ...(tables.sites ?? [])] };
  else if (f === "sites.json") tables.sites = [...(tables.sites ?? []), ...d.sites];
  else for (const c of d.commands)
    commands.push({ id: c.id, title: c.title, cat: c.category, risk: c.risk, prio: c.priority, slots: c.slots, phrases: c.phrases, steps: c.steps.map(({ op, args, when, foreach }) => ({ op, args, when, foreach })) });
}
tables.sites ??= read("sites.json").sites;

// Stand-in for the installed-apps scan: apps a Mac ships with, plus a few common ones. Russian names as macOS shows them.
const apps = [
  ["com.apple.Safari", "Safari", ["сафари"], "safari"], ["com.google.Chrome", "Chrome", ["google chrome", "хром", "гугл хром"], "chromium"],
  ["com.brave.Browser", "Brave", ["брейв", "brave browser"], "chromium"], ["company.thebrowser.Browser", "Arc", ["арк"], "chromium"],
  ["org.mozilla.firefox", "Firefox", ["файрфокс"], "web"], ["com.apple.finder", "Finder", ["файндер"]],
  ["com.apple.calculator", "Calculator", ["калькулятор"]], ["com.apple.Notes", "Notes", ["заметки", "заметках"]],
  ["com.apple.iCal", "Calendar", ["календарь"]], ["com.apple.mail", "Mail", ["почта", "почту"]], ["com.apple.MobileSMS", "Messages", ["сообщения"]],
  ["com.apple.Music", "Music", ["музыка"]], ["com.spotify.client", "Spotify", ["спотифай"]], ["com.apple.Photos", "Photos", ["фото"]],
  ["com.apple.reminders", "Reminders", ["напоминания"]], ["com.apple.Maps", "Maps", ["карты"]], ["com.apple.Terminal", "Terminal", ["терминал"]],
  ["com.apple.TextEdit", "TextEdit", ["текстовый редактор"]], ["com.apple.Preview", "Preview", ["просмотр"]], ["ru.keepcoder.Telegram", "Telegram", ["телеграм", "телеграмм", "телега"]],
  ["com.tinyspeck.slackmacgap", "Slack", ["слак"]], ["com.microsoft.VSCode", "VS Code", ["vscode", "вс код", "visual studio code"]], ["com.figma.Desktop", "Figma", ["фигма"]],
  ["com.apple.dt.Xcode", "Xcode", ["икскод"]], ["notion.id", "Notion", ["ноушен"]], ["com.hnc.Discord", "Discord", ["дискорд"]], ["us.zoom.xos", "Zoom", ["зум"]],
  ["com.apple.weather", "Weather", ["погода"]], ["com.apple.clock", "Clock", ["часы"]], ["com.apple.ActivityMonitor", "Activity Monitor", ["мониторинг системы"]],
].map(([id, name, names, browser]) => ({ id, name, names, browser }));

fs.writeFileSync("public/library.json", JSON.stringify({ commands, tables, apps }));

const jiti = createJiti(import.meta.url);
const { surfaceForms } = await jiti.import("../src/grammar/library.ts");
const { parsePattern } = await jiti.import("../src/grammar/pattern.ts");
const forms = (c) => c.phrases.reduce((a, p) => a + surfaceForms(parsePattern(p)), 0);
const facts = {
  commands: commands.length,
  patterns: commands.reduce((a, c) => a + c.phrases.length, 0),
  sentences: commands.reduce((a, c) => a + forms(c), 0),
  louder: forms(commands.find((c) => c.id === "vol.up")),
};
fs.writeFileSync("src/data/facts.json", JSON.stringify(facts, null, 2) + "\n");
console.log(facts, (fs.statSync("public/library.json").size / 1024).toFixed(0) + " KB");
