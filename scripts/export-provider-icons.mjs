import { mkdir, writeFile } from "node:fs/promises";
import * as icons from "simple-icons";

const names = {
  nvidia: "siNvidia",
  google: "siGoogle",
  meta: "siMeta",
  mistral: "siMistralai",
  deepseek: "siDeepseek",
  moonshot: "siMoonshotai",
  qwen: "siQwen",
  microsoft: "siMicrosoft",
  groq: "siGroq",
  ibm: "siIbm",
  sambanova: "siSambanova",
  openrouter: "siOpenrouter",
  minimax: "siMinimax",
  huggingface: "siHuggingface",
};

await mkdir("src/assets/provider-logos", { recursive: true });
for (const [slug, exportName] of Object.entries(names)) {
  const icon = icons[exportName];
  if (!icon) continue;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#${icon.hex}"><path d="${icon.path}"/></svg>\n`;
  await writeFile(`src/assets/provider-logos/${slug}.svg`, svg);
}
console.log("Exported local provider icons");
