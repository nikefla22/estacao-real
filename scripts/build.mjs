// Build do site estático da Estação Real.
// Sem dependências de runtime: só Node (fs/crypto/child_process) + Tailwind CLI.
// Saídas:
//   dist/                      → o que vai para o GitHub Pages
//   preview/estacao-real.html  → arquivo único (CSS, fontes e fotos embutidos) para abrir/compartilhar offline
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const p = (...xs) => join(root, ...xs);
const nm = (...xs) => p("node_modules", ...xs);

const SITE = {
  whatsapp:
    "https://wa.me/5521997003628?text=" +
    encodeURIComponent("Olá, Estação Real! Vim pelo site e quero fazer um pedido."),
  // Endereço tirado de posts de 2022 no Instagram. Confirme com o dono antes de publicar.
  maps:
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent("Rua Princesa Isabel, 49, Rio de Janeiro - RJ"),
};

const FONTS = [
  ["@fontsource/big-shoulders-display", "big-shoulders-display-latin-800-normal.woff2"],
  ["@fontsource/big-shoulders-display", "big-shoulders-display-latin-900-normal.woff2"],
  ["@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-500-normal.woff2"],
];

// ---------- 1. limpar e compilar o CSS ----------
rmSync(p("dist"), { recursive: true, force: true });
rmSync(p("preview"), { recursive: true, force: true });
for (const d of ["dist/assets", "dist/fonts", "dist/img", "preview"]) mkdirSync(p(d), { recursive: true });

const tw = spawnSync(
  process.execPath,
  [nm("@tailwindcss/cli/dist/index.mjs"), "-i", p("src/input.css"), "-o", p("dist/assets/site.css"), "--minify"],
  { cwd: root, stdio: "inherit" },
);
if (tw.status !== 0) {
  console.error("Falha ao compilar o Tailwind.");
  process.exit(1);
}

// ---------- 2. copiar fontes e imagens ----------
for (const [pkg, file] of FONTS) cpSync(nm(pkg, "files", file), p("dist/fonts", file));
cpSync(p("public/img"), p("dist/img"), { recursive: true });
cpSync(p("public/favicon.svg"), p("dist/favicon.svg"));
cpSync(p("src/fx.js"), p("dist/assets/fx.js"));
writeFileSync(p("dist/robots.txt"), "User-agent: *\nAllow: /\n");

// ---------- 3. ícones (Lucide, ISC) e marcas (Simple Icons, CC0) embutidos como SVG ----------
const svgCache = new Map();
function svg(kind, name, cls) {
  const key = `${kind}:${name}`;
  if (!svgCache.has(key)) {
    const file = kind === "icon" ? nm("lucide-static/icons", `${name}.svg`) : nm("simple-icons/icons", `${name}.svg`);
    if (!existsSync(file)) throw new Error(`Ícone não encontrado: ${key}`);
    svgCache.set(key, readFileSync(file, "utf8").replace(/<!--[\s\S]*?-->/g, "").trim());
  }
  // Remove width/height/class só da tag <svg> raiz (os <rect> internos precisam dos seus).
  let out = svgCache.get(key)
    .replace(/<svg\b[^>]*>/, (tag) => tag.replace(/\s(width|height|class)="[^"]*"/g, ""))
    .replace(/<title>[\s\S]*?<\/title>/, "");
  const extra = kind === "brand" ? ' fill="currentColor"' : "";
  return out.replace("<svg", `<svg class="${cls}" aria-hidden="true" focusable="false"${extra}`).replace(/\s*\n\s*/g, " ");
}

function render(template, { stylesheet, favicon, img, csp, fxjs }) {
  return template
    .replace(/\{\{(icon|brand) ([a-z0-9-]+) "([^"]+)"\}\}/g, (_, kind, name, cls) => svg(kind, name, cls.trim()))
    .replace(/\{\{img:([a-z0-9-]+)\}\}/g, (_, name) => img(name))
    .replaceAll("{{whatsapp}}", SITE.whatsapp.replaceAll("&", "&amp;"))
    .replaceAll("{{maps}}", SITE.maps.replaceAll("&", "&amp;"))
    .replaceAll("{{stylesheet}}", stylesheet)
    .replaceAll("{{favicon}}", favicon)
    .replaceAll("{{fxjs}}", fxjs)
    .replaceAll("{{csp}}", csp);
}

const template = readFileSync(p("src/index.html"), "utf8");
const BASE_CSP = "default-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";

// ---------- 4. versão do GitHub Pages (multi-arquivo) ----------
const deployHtml = render(template, {
  stylesheet: "assets/site.css",
  favicon: "favicon.svg",
  img: (n) => `img/${n}.webp`,
  fxjs: "assets/fx.js",
  csp: `${BASE_CSP}; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'`,
});
writeFileSync(p("dist/index.html"), deployHtml);

// ---------- 5. versão arquivo único (preview) ----------
const b64 = (file, mime) => `data:${mime};base64,${readFileSync(file).toString("base64")}`;
let css = readFileSync(p("dist/assets/site.css"), "utf8").replace(
  /url\((["']?)\.\.\/fonts\/([^"')]+)\1\)/g,
  (_, _q, f) => `url(${b64(p("dist/fonts", f), "font/woff2")})`,
);
// Hash SHA-256 do <style> e do <script> inline → CSP estrita sem 'unsafe-inline'.
const sha = (txt) => createHash("sha256").update(txt).digest("base64");
const styleHash = sha(css);
const js = readFileSync(p("src/fx.js"), "utf8");
const scriptHash = sha(js);
let single = render(template, {
  stylesheet: "__INLINE__",
  favicon: b64(p("public/favicon.svg"), "image/svg+xml"),
  img: (n) => b64(p("public/img", `${n}.webp`), "image/webp"),
  fxjs: "__INLINE_JS__",
  csp: `${BASE_CSP}; script-src 'sha256-${scriptHash}'; style-src 'sha256-${styleHash}'; img-src data:; font-src data:`,
});
single = single
  .replace('<link rel="stylesheet" href="__INLINE__">', () => `<style>${css}</style>`)
  .replace('<script src="__INLINE_JS__"></script>', () => `<script>${js}</script>`);
writeFileSync(p("preview/estacao-real.html"), single);

// ---------- 6. relatório ----------
const kb = (f) => (readFileSync(f).length / 1024).toFixed(1) + " KB";
console.log("\n✔ dist/index.html", kb(p("dist/index.html")));
console.log("✔ dist/assets/site.css", kb(p("dist/assets/site.css")));
console.log("✔ dist/img/", readdirSync(p("dist/img")).length, "fotos");
console.log("✔ preview/estacao-real.html", kb(p("preview/estacao-real.html")), "(arquivo único)");
