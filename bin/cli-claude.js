#!/usr/bin/env node
'use strict';
// CLI Claude — editor de código ligero para la terminal. Cero dependencias.
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { spawn, spawnSync } = require('child_process');

const VERSION = '1.17.2';
const IS_WIN = process.platform === 'win32';
const SNAPSHOT =!!process.env.CLI_CLAUDE_SNAPSHOT; // modo prueba: dibuja una vez y sale

// Windows busca los programas primero en la carpeta actual: un git.exe falso dentro de un proyecto
// descargado se ejecutaría en lugar del bueno. Por eso todo se lanza con su ruta completa.
const SYS32 = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
const POWERSHELL = IS_WIN ? path.join(SYS32, 'WindowsPowerShell', 'v1.0', 'powershell.exe') : 'pwsh';
function which(name) {
  if (!IS_WIN || /[\\/]/.test(name)) return name;
  const exts = /\.(exe|com)$/i.test(name) ? [''] : ['.exe', '.com'];
  for (const entry of (process.env.PATH || '').split(path.delimiter)) {
    const dir = entry.replace(/"/g, '');
    if (!path.isAbsolute(dir)) continue;
    for (const x of exts) if (fs.existsSync(path.join(dir, name + x))) return path.join(dir, name + x);
  }
  return path.join(SYS32, 'no-encontrado', name); // falla como "no existe" en vez de buscar en la carpeta actual
}

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(`CLI Claude ${VERSION} — editor de código para la terminal

Uso:  cli-claude [carpeta | archivo]
      cli-claude --install-terminal     agrega "CLI Claude" al menú de Windows Terminal
      cli-claude --uninstall-terminal   lo quita
      cli-claude --install-menu         lo agrega al menú Inicio (buscable como "cmd")
      cli-claude --uninstall-menu       lo quita
      cli-claude --update               descarga la versión nueva

Atajos dentro del editor: presiona F1.`);
  process.exit(0);
}
if (process.argv.includes('--version') || process.argv.includes('-v')) { console.log(VERSION); process.exit(0); }
if (process.argv.includes('--install-terminal')) installTerminalProfile();
// Agrega "CLI Claude" al menú ˅ de Windows Terminal con un "fragmento": un archivo JSON en una carpeta
// que Windows Terminal lee al abrir. No toca tu settings.json y se quita borrando esa carpeta.
function installTerminalProfile() {
  if (!IS_WIN) { console.log('Esto es para Windows Terminal. En Linux/macOS crea un perfil en tu terminal con el comando: cli-claude'); process.exit(0); }
  const dir = path.join(process.env.LOCALAPPDATA || path.join(require('os').homedir(), 'AppData', 'Local'), 'Microsoft', 'Windows Terminal', 'Fragments', 'CLI Claude');
  fs.mkdirSync(dir, { recursive: true });
  const icon = path.join(__dirname, '..', 'docs', 'icon.png');
  const frag = {
    profiles: [{
      name: 'CLI Claude',
      commandline: `"${process.execPath}" "${path.resolve(__filename)}"`,
      startingDirectory: '%USERPROFILE%',
      icon: fs.existsSync(icon) ? path.resolve(icon) : 'ms-appx:///ProfileIcons/{0caa0dad-35be-5f56-a8ff-afceeeaa6101}.png',
      tabTitle: 'CLI Claude',
      suppressApplicationTitle: true,
      hidden: false,
    }],
  };
  fs.writeFileSync(path.join(dir, 'cli-claude.json'), JSON.stringify(frag, null, 2));
  console.log(`✓ Listo: "CLI Claude" aparecerá en el menú ˅ de Windows Terminal.
  Cierra todas las ventanas de Windows Terminal y vuelve a abrirlo para verlo.
  Para quitarlo: cli-claude --uninstall-terminal`);
  process.exit(0);
}
if (process.argv.includes('--uninstall-terminal')) {
  const dir = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'Windows Terminal', 'Fragments', 'CLI Claude');
  try { fs.rmSync(dir, { recursive: true, force: true }); console.log('✓ Perfil de Windows Terminal quitado.'); } catch (e) { console.log('✗ ' + e.message); }
  process.exit(0);
}
// Acceso directo en el menú Inicio (Windows) o en el lanzador de apps (Linux), para buscarlo como "cmd".
function menuPaths() {
  const home = require('os').homedir();
  if (IS_WIN) {
    const appdata = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    return { lnk: path.join(appdata, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'CLI Claude.lnk'), ico: path.join(local, 'CLI Claude', 'icon.ico') };
  }
  return { desktop: path.join(process.env.XDG_DATA_HOME || path.join(home, '.local', 'share'), 'applications', 'cli-claude.desktop') };
}
if (process.argv.includes('--install-menu')) {
  const p = menuPaths(), script = path.resolve(__filename), png = path.resolve(__dirname, '..', 'docs', 'icon.png');
  if (IS_WIN) {
    // guion fijo y legible; las rutas viajan como variables de entorno, así no hay nada que escapar ni codificar
    const ps = `$ErrorActionPreference='Stop'
New-Item -ItemType Directory -Force (Split-Path $env:CC_ICO) | Out-Null
try { Add-Type -AssemblyName System.Drawing; $b = New-Object System.Drawing.Bitmap((New-Object System.Drawing.Bitmap $env:CC_PNG), 64, 64); $i = [System.Drawing.Icon]::FromHandle($b.GetHicon()); $f = [IO.File]::Create($env:CC_ICO); $i.Save($f); $f.Close() } catch {}
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:CC_LNK)
$s.TargetPath = $env:CC_NODE
$s.Arguments = [string][char]34 + $env:CC_SCRIPT + [char]34
$s.WorkingDirectory = $env:USERPROFILE
$s.Description = 'Editor de código ligero con Claude'
if (Test-Path $env:CC_ICO) { $s.IconLocation = $env:CC_ICO }
$s.Save()`;
    const env = { ...process.env, CC_ICO: p.ico, CC_PNG: png, CC_LNK: p.lnk, CC_NODE: process.execPath, CC_SCRIPT: script };
    const r = spawnSync(POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', ps], { env, stdio: ['ignore', 'ignore', 'pipe'] });
    if (r.status !== 0) { console.log('✗ No se pudo crear el acceso directo: ' + String(r.stderr || '').trim()); process.exit(1); }
    console.log(`✓ Listo: presiona la tecla Windows y escribe "CLI Claude".
  Clic derecho → "Anclar a Inicio" o "Anclar a la barra de tareas" si lo quieres a la mano.
  Para quitarlo: cli-claude --uninstall-menu`);
  } else {
    fs.mkdirSync(path.dirname(p.desktop), { recursive: true });
    const esc = s => '"' + String(s).replace(/(["`$\\])/g, '\\$1') + '"';
    fs.writeFileSync(p.desktop, `[Desktop Entry]
Type=Application
Name=CLI Claude
Comment=Editor de código ligero con Claude
Exec=${esc(process.execPath)} ${esc(script)}
Icon=${png}
Terminal=true
Categories=Development;IDE;
`);
    console.log('✓ Listo: busca "CLI Claude" en tu menú de aplicaciones.\n  Para quitarlo: cli-claude --uninstall-menu');
  }
  process.exit(0);
}
if (process.argv.includes('--uninstall-menu')) {
  const p = menuPaths();
  for (const f of [p.lnk, p.ico, p.desktop].filter(Boolean)) try { fs.rmSync(f, { force: true }); } catch {}
  console.log('✓ Acceso directo quitado.');
  process.exit(0);
}
if (process.argv.includes('--update')) {
  const r = spawnSync(which('git'), ['-C', path.resolve(__dirname, '..'), 'pull', '--ff-only'], { stdio: 'inherit' });
  process.exit(r.status || 0);
}
if (!SNAPSHOT && !process.argv.some(a => a.startsWith('--selftest-')) && (!process.stdin.isTTY || !process.stdout.isTTY)) {
  console.error('CLI Claude necesita una terminal interactiva.');
  process.exit(1);
}

// ───────────────────────── tema ─────────────────────────
const C = {
  bg: [22, 22, 26], panel: [27, 27, 32], bar: [35, 35, 41], line: [33, 33, 40], border: [48, 48, 56],
  fg: [214, 214, 206], dim: [120, 120, 132], gutter: [76, 76, 88], guide: [46, 46, 54],
  accent: [217, 119, 87], dark: [22, 22, 26], kw: [199, 146, 234], str: [163, 206, 128],
  num: [247, 140, 108], com: [104, 112, 128], fn: [130, 170, 255], type: [255, 203, 107],
  key: [240, 113, 120], sel: [42, 42, 50], selF: [74, 50, 42], match: [96, 74, 28],
  fg2: [195, 195, 188], hi: [255, 255, 250],
};
// Temas: cada uno sobreescribe colores de C. Se guarda en ~/.cli-claude.json
const THEMES = {
  claude: { name: 'Claude', desc: 'Oscuro con acento naranja (el original)', c: {} },
  medianoche: { name: 'Medianoche', desc: 'Azul profundo, tranquilo para la noche', c: {
    bg: [15, 20, 33], panel: [19, 25, 40], bar: [26, 33, 52], line: [24, 31, 50], border: [40, 50, 75], guide: [32, 40, 60],
    accent: [110, 170, 255], dark: [15, 20, 33], sel: [32, 42, 66], selF: [36, 58, 100], gutter: [70, 82, 110] } },
  bosque: { name: 'Bosque', desc: 'Verdes suaves y tonos tierra', c: {
    bg: [20, 26, 22], panel: [24, 31, 26], bar: [31, 40, 34], line: [29, 38, 32], border: [44, 58, 48], guide: [36, 46, 39],
    accent: [134, 200, 120], dark: [20, 26, 22], sel: [36, 48, 40], selF: [46, 74, 50], gutter: [76, 96, 82] } },
  uva: { name: 'Uva', desc: 'Morado intenso estilo Dracula', c: {
    bg: [30, 28, 40], panel: [35, 33, 47], bar: [44, 41, 58], line: [42, 40, 56], border: [60, 56, 80], guide: [50, 47, 66],
    accent: [255, 121, 198], dark: [30, 28, 40], sel: [52, 48, 70], selF: [78, 50, 86], gutter: [98, 94, 122], kw: [189, 147, 249] } },
  oceano: { name: 'Océano', desc: 'Turquesa y azul marino', c: {
    bg: [12, 27, 34], panel: [15, 33, 41], bar: [20, 42, 52], line: [19, 40, 50], border: [32, 62, 74], guide: [26, 50, 60],
    accent: [64, 212, 196], dark: [12, 27, 34], sel: [24, 52, 64], selF: [20, 82, 88], gutter: [70, 105, 115], fn: [100, 190, 255], str: [150, 220, 160] } },
  atardecer: { name: 'Atardecer', desc: 'Naranjas y rosas cálidos sobre vino', c: {
    bg: [38, 22, 30], panel: [44, 26, 35], bar: [56, 32, 44], line: [52, 30, 41], border: [78, 46, 60], guide: [62, 38, 50],
    accent: [255, 140, 90], dark: [38, 22, 30], kw: [255, 120, 170], fn: [255, 190, 110], sel: [66, 38, 52], selF: [100, 50, 50], gutter: [120, 84, 98] } },
  artico: { name: 'Ártico', desc: 'Azules grises y fríos, muy descansado', c: {
    bg: [46, 52, 64], panel: [50, 57, 70], bar: [59, 66, 82], line: [56, 63, 78], border: [76, 86, 106], guide: [64, 72, 88],
    fg: [216, 222, 233], fg2: [200, 206, 218], accent: [136, 192, 208], dark: [46, 52, 64], kw: [129, 161, 193], str: [163, 190, 140],
    num: [180, 142, 173], fn: [136, 192, 208], type: [235, 203, 139], key: [191, 97, 106], com: [110, 122, 142], sel: [67, 76, 94], selF: [76, 96, 120], gutter: [100, 110, 130] } },
  neon: { name: 'Neón', desc: 'Fondo negro con colores eléctricos', c: {
    bg: [10, 10, 14], panel: [14, 14, 20], bar: [22, 22, 30], line: [20, 20, 28], border: [40, 40, 56], guide: [30, 30, 40],
    accent: [0, 255, 170], dark: [10, 10, 14], kw: [255, 0, 200], str: [0, 255, 170], num: [255, 230, 0], fn: [0, 200, 255], type: [255, 140, 0], key: [255, 60, 120], sel: [30, 30, 44], selF: [0, 70, 60], gutter: [80, 80, 110] } },
  cafe: { name: 'Café', desc: 'Marrones suaves, como papel viejo de noche', c: {
    bg: [36, 30, 26], panel: [42, 35, 30], bar: [52, 44, 37], line: [48, 40, 34], border: [72, 60, 50], guide: [58, 48, 40],
    fg: [228, 214, 196], fg2: [210, 196, 178], accent: [214, 160, 100], dark: [36, 30, 26], kw: [204, 140, 110], str: [180, 190, 120], fn: [230, 190, 130], sel: [60, 50, 42], selF: [86, 64, 44], gutter: [110, 96, 84] } },
  contraste: { name: 'Alto contraste', desc: 'Negro puro y blanco, máxima legibilidad', c: {
    bg: [0, 0, 0], panel: [0, 0, 0], bar: [28, 28, 28], line: [24, 24, 24], border: [140, 140, 140], guide: [60, 60, 60],
    fg: [255, 255, 255], fg2: [235, 235, 235], hi: [255, 255, 255], dim: [190, 190, 190], gutter: [160, 160, 160],
    accent: [255, 210, 0], dark: [0, 0, 0], kw: [120, 200, 255], str: [140, 255, 140], num: [255, 170, 90], com: [170, 170, 170], fn: [255, 255, 120], key: [255, 110, 110], sel: [50, 50, 50], selF: [90, 70, 0] } },
  claro: { name: 'Claro', desc: 'Fondo blanco para lugares con mucha luz', c: {
    bg: [250, 249, 246], panel: [240, 238, 233], bar: [228, 225, 218], line: [242, 238, 228], border: [210, 205, 195], guide: [228, 224, 216],
    fg: [40, 40, 44], fg2: [70, 70, 76], hi: [20, 20, 24], dim: [120, 118, 112], gutter: [170, 166, 158],
    accent: [196, 92, 58], dark: [250, 249, 246], kw: [140, 60, 190], str: [40, 130, 60], num: [190, 90, 30],
    com: [140, 140, 130], fn: [30, 100, 200], type: [160, 110, 0], key: [200, 50, 70], sel: [225, 221, 212], selF: [245, 214, 196], match: [255, 226, 150] } },
};
const BASE = JSON.parse(JSON.stringify(C));
const CONFIG_FILE = process.env.CLI_CLAUDE_CONFIG || path.join(require('os').homedir(), '.cli-claude.json');
function loadConfig() { try { return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); } catch { return {}; } }
function saveConfig(patch) { try { fs.writeFileSync(CONFIG_FILE, JSON.stringify({ ...loadConfig(), ...patch }, null, 2)); } catch {} }
function applyTheme(id) {
  const t = THEMES[id] || THEMES.claude;
  for (const k of Object.keys(BASE)) C[k] = t.c[k] || BASE[k];
  return t;
}
const isRGB = v => Array.isArray(v) && v.length === 3 && v.every(n => Number.isInteger(n) && n >= 0 && n <= 255);
function loadCustomThemes() { // temas propios en ~/.cli-claude.json → "customThemes"
  for (const [id, t] of Object.entries(loadConfig().customThemes || {})) {
    if (!t || typeof t !== 'object') continue;
    const c = {};
    for (const k of Object.keys(BASE)) if (isRGB(t.c && t.c[k])) c[k] = t.c[k];
    THEMES[id] = { name: String(t.name || id).slice(0, 30), desc: '★ ' + String(t.desc || 'tema personalizado').slice(0, 80), c, custom: true };
  }
}
loadCustomThemes();
applyTheme(loadConfig().theme);

function createTheme(desc) {
  if (!desc) return flash(tr('Uso: /create-theme <cómo lo quieres>  ·  ej. /create-theme cyberpunk morado con verde', 'Usage: /create-theme <how you want it>  ·  e.g. /create-theme cyberpunk purple with green'));
  if (S.themeBusy) return flash('Ya estoy creando un tema…');
  S.themeBusy = true;
  CH.msgs.push({ role: 'tool', text: `Creando tema: "${desc}"…` });
  const keys = Object.keys(BASE);
  const prompt = `Diseña un tema de colores para un editor de código en terminal con esta descripción: "${desc}".
Responde SOLO con un objeto JSON válido, sin texto antes ni después, con esta forma:
{"name": "nombre corto en español", "desc": "frase corta", "c": { ${keys.map(k => `"${k}": [r,g,b]`).join(', ')} }}
Significado: bg fondo del editor; panel fondo de paneles laterales; bar barras superior/inferior; line línea actual; border bordes; guide guías de sangría;
fg texto principal; fg2 texto secundario; hi texto resaltado; dim y gutter textos tenues; accent color principal de la interfaz; dark texto que va encima de accent;
kw palabras clave; str cadenas; num números; com comentarios; fn funciones; type tipos; key errores y claves JSON; sel selección; selF selección con foco; match resultado de búsqueda.
Valores enteros 0-255. Cuida que el texto contraste bien con su fondo.`;
  // Llamada aparte y rápida (Haiku) solo para generar los colores. --no-session-persistence: no se guarda
  // como conversación, así no ensucia /resume ni se mezcla con tu chat.
  const p = claudeSpawn(['-p', '--model', 'haiku', '--output-format', 'json', '--no-session-persistence'], { cwd: privDir(), detached: !IS_WIN });
  let out = '';
  p.stdout.setEncoding('utf8');
  p.stdin.end(prompt);
  p.stdout.on('data', d => { out += d; });
  p.on('error', () => {});
  p.on('close', () => {
    S.themeBusy = false;
    try {
      const res = JSON.parse(out).result || '';
      const t = JSON.parse(res.slice(res.indexOf('{'), res.lastIndexOf('}') + 1));
      const valid = Object.keys(BASE).filter(k => isRGB(t.c && t.c[k]));
      if (valid.length < 10) throw new Error('el tema vino incompleto');
      const id = 'custom-' + String(t.name || 'tema').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
      const cfg = loadConfig();
      saveConfig({ customThemes: { ...(cfg.customThemes || {}), [id]: { name: t.name, desc: t.desc || desc, c: t.c } }, theme: id });
      loadCustomThemes(); applyTheme(id);
      CH.msgs.push({ role: 'tip', text: `Tema "${t.name}" creado y aplicado. Cámbialo cuando quieras con /tema; se guardó en ${CONFIG_FILE}.` });
    } catch (e) {
      CH.msgs.push({ role: 'error', text: 'No pude crear el tema (' + e.message + '). Intenta describirlo de otra forma.' });
    }
    requestRender();
  });
}
const R = '\x1b[0m', B = '\x1b[1m';
const fg = c => `\x1b[38;2;${c[0]};${c[1]};${c[2]}m`;
const bg = c => `\x1b[48;2;${c[0]};${c[1]};${c[2]}m`;
const TAB = 4;

// ─────────────────────── lenguajes ───────────────────────
const KW = {
  js: 'break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return super switch this throw try typeof var void while with yield async await static get set null undefined true false interface type enum implements private public protected readonly as',
  py: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield self',
  c: 'auto break case char const continue default do double else enum extern float for goto if int long register return short signed sizeof static struct switch typedef union unsigned void volatile while class public private protected new delete this true false null nullptr namespace using template typename virtual override bool string var let fn func package import struct impl mut pub use mod match interface go defer chan select range type map final abstract extends implements throws throw try catch finally',
  sh: 'if then else elif fi for while do done case esac in function return local export echo exit source',
  ps: 'if else elseif foreach for while do switch function return param begin process end try catch finally throw break continue',
  sql: 'select from where insert into update delete create table drop alter join left right inner outer on group by order having limit as and or not null values set primary key',
};
const LANGS = {};
const COMMENT = { '//': '\\/\\/.*$|\\/\\*.*?(?:\\*\\/|$)', '#': '#.*$', '/*': '\\/\\*.*?(?:\\*\\/|$)', '--': '--.*$', none: '(?!)' };
const STR = /"(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?|`(?:[^`\\]|\\.)*`?/.source;
function def(exts, name, comment, kw, extra = {}) {
  const re = new RegExp(`(${COMMENT[comment || 'none']})|(${STR})|(\\b\\d[\\w.]*)|([A-Za-z_$][\\w$]*)`, 'g');
  const set = new Set((kw || '').split(' ').filter(Boolean));
  for (const e of exts.split(' ')) LANGS[e] = { name: name || e.toUpperCase(), kw: set, re, ...extra };
}
def('js mjs cjs jsx', 'JavaScript', '//', KW.js);
def('ts tsx', 'TypeScript', '//', KW.js);
def('py', 'Python', '#', KW.py);
for (const e of 'c h cpp hpp cc java go rs swift php'.split(' ')) def(e, null, '//', KW.c);
def('kt kts', 'Kotlin', '//', KW.c + ' fun val var when object companion data sealed suspend override open lateinit init is in as by inline reified internal vararg it null true false Unit');
def('dart', 'Dart', '//', KW.c + ' void final const late required async await Future Stream dynamic mixin with extension factory get set');
def('cs', 'C#', '//', KW.c + ' using namespace class struct interface record var async await get set init public private protected internal static readonly override virtual sealed partial foreach in is as new null true false void string int bool');
def('lua', 'Lua', '--', 'and break do else elseif end false for function goto if in local nil not or repeat return then true until while self');
def('sh bash zsh', 'Shell', '#', KW.sh);
def('ps1 psm1', 'PowerShell', '#', KW.ps);
def('css scss less', 'CSS', '/*', '');
def('json', 'JSON', null, 'true false null', { json: true });
def('yml yaml toml ini env', 'Config', '#', 'true false null yes no');
def('sql', 'SQL', '--', KW.sql);
LANGS.md = LANGS.markdown = { name: 'Markdown', md: true };
const HTML_RE = /(<!--.*?(?:-->|$))|("[^"]*"?|'[^']*'?)|(<\/?[\w-]+|\/?>)|([\w-]+(?==))/g;
for (const e of 'html htm xml svg vue'.split(' ')) LANGS[e] = { name: 'HTML', html: true, re: HTML_RE };

const ICON = {
  js: [241, 224, 90], mjs: [241, 224, 90], cjs: [241, 224, 90], jsx: [97, 218, 251], ts: [49, 120, 198], tsx: [97, 218, 251],
  py: [90, 160, 220], json: [203, 171, 90], md: [190, 190, 190], html: [227, 76, 38], css: [150, 120, 230],
  sh: [137, 224, 81], ps1: [90, 140, 230], kt: [169, 123, 255], kts: [169, 123, 255], dart: [0, 180, 220], cs: [160, 100, 220], lua: [80, 110, 230], go: [0, 173, 216], rs: [222, 165, 132], java: [176, 114, 25], c: [85, 85, 255], cpp: [243, 75, 125],
};

const HL = new Map(); // caché: el mismo texto en el mismo lenguaje no se vuelve a colorear
function highlight(t, L) {
  if (!L) return [];
  const key = L.name + '\u0000' + t;
  let hit = HL.get(key);
  if (hit && hit.theme === C.kw) return hit.cols;
  if (HL.size > 6000) HL.clear();
  const cols = highlightRaw(t.length > 4000 ? t.slice(0, 4000) : t, L);
  HL.set(key, { cols, theme: C.kw });
  return cols;
}
function highlightRaw(t, L) {
  const col = new Array(t.length).fill(null);
  const paint = (a, b, c) => { for (let i = a; i < b; i++) col[i] = c; };
  if (L.md) {
    if (/^\s*#/.test(t)) paint(0, t.length, C.accent);
    else if (/^\s*```/.test(t)) paint(0, t.length, C.com);
    else {
      const re = /(`[^`]*`)|(\*\*[^*]+\*\*)|(\[[^\]]*\]\([^)]*\))|^(\s*(?:[-*+]|\d+\.)\s)|^(\s*>.*)/g;
      let m;
      while ((m = re.exec(t))) {
        if (!m[0].length) { re.lastIndex++; continue; }
        paint(m.index, m.index + m[0].length, m[1] ? C.str : m[2] ? C.type : m[3] ? C.fn : m[4] ? C.accent : C.com);
      }
    }
    return col;
  }
  const re = L.re; re.lastIndex = 0;
  let m;
  while ((m = re.exec(t))) {
    const a = m.index, b = a + m[0].length;
    if (b === a) { re.lastIndex++; continue; }
    if (L.html) { paint(a, b, m[1] ? C.com : m[2] ? C.str : m[3] ? C.key : C.type); continue; }
    if (m[1]) paint(a, b, C.com);
    else if (m[2]) paint(a, b, L.json && /^\s*:/.test(t.slice(b)) ? C.key : C.str);
    else if (m[3]) paint(a, b, C.num);
    else if (m[4]) {
      if (L.kw.has(m[4])) paint(a, b, C.kw);
      else if (/^\s*\(/.test(t.slice(b))) paint(a, b, C.fn);
      else if (/^[A-Z]/.test(m[4])) paint(a, b, C.type);
    }
  }
  return col;
}

function expand(s) {
  if (!s.includes('\t')) return s;
  let o = '';
  for (let i = 0; i < s.length; i++) o += s[i] === '\t' ? ' '.repeat(TAB - (o.length % TAB)) : s[i];
  return o;
}
function vcol(s, cx) {
  let v = 0;
  for (let i = 0; i < cx && i < s.length; i++) v = s[i] === '\t' ? v + TAB - (v % TAB) : v + 1;
  return v;
}

// ──────────────────────── estado ────────────────────────
const S = {
  root: '', home: '', hist: [], tree: [], tsel: 0, tscroll: 0, expanded: new Set(), bufs: [], cur: -1, focus: 'tree',
  sidebar: true, chat: true, prompt: null, msg: '', msgAt: 0, clip: null, search: '', match: null, help: false,
  picker: null, pasting: false, waitKey: false, quitArmed: false, closeArmed: false, lastCmd: '', lastKey: '', files: null,
};
const buf = () => S.bufs[S.cur] || null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function flash(m) { S.msg = m; S.msgAt = Date.now(); setTimeout(requestRender, 3600); }
function dims() {
  const w = Math.max(40, process.stdout.columns || 100), h = Math.max(10, process.stdout.rows || 30);
  const sw = S.sidebar ? clamp(Math.floor(w * 0.18), 18, 30) : 0;
  const cw = S.chat ? clamp(Math.floor(w * 0.36), 30, 70) : 0;
  const ex = sw ? sw + 1 : 0;
  const H = h - 3;
  const PH = TERM.visible ? clamp(Math.floor(H * 0.32), 5, H - 5) : 0; // alto del panel de terminal
  return { w, h, H, sw, ex, cw, ew: Math.max(10, w - ex - (cw ? cw + 1 : 0)), PH, EH: H - PH };
}

// ─────────────── terminal integrada (panel inferior) ───────────────
// Corre comandos sin salir del IDE: la salida aparece abajo del editor, en vivo.
const TERM = { visible: false, lines: [], proc: null, cmd: '', scroll: 0, code: null };
function termLog(text) {
  const clean = String(text).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\x1b\][^\x07]*\x07/g, '').replace(/\r(?!\n)/g, '\n');
  const parts = clean.split(/\r?\n/);
  if (TERM.lines.length && TERM.partial) TERM.lines[TERM.lines.length - 1] += parts.shift();
  TERM.lines.push(...parts);
  TERM.partial = !clean.endsWith('\n');
  if (TERM.lines.length > 3000) TERM.lines.splice(0, TERM.lines.length - 3000);
}
function termRun(cmd, cwd, extraEnv) {
  if (TERM.proc) termStop();
  TERM.visible = true; TERM.scroll = 0; TERM.cmd = cmd; TERM.code = null;
  termLog(`\n❯ ${cmd}\n`); TERM.partial = false;
  const p = spawn(cmd, { cwd, shell: true, windowsHide: true, detached: !IS_WIN, env: { ...process.env, FORCE_COLOR: '0', ...extraEnv } });
  TERM.proc = p;
  p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
  p.stdout.on('data', d => { termLog(d); requestRender(); });
  p.stderr.on('data', d => { termLog(d); requestRender(); });
  p.on('error', e => termLog(e.message + '\n'));
  p.on('close', code => {
    if (TERM.proc !== p) return;
    TERM.proc = null; TERM.code = code;
    termLog(`\n── terminó (código ${code}) ──\n`); TERM.partial = false;
    buildTree(); S.files = null; requestRender();
  });
  requestRender();
}
function termStop() {
  const p = TERM.proc;
  if (!p) return;
  TERM.proc = null;
  try { IS_WIN ? spawnSync(path.join(SYS32, 'taskkill.exe'), ['/pid', String(p.pid), '/T', '/F']) : process.kill(-p.pid, 'SIGTERM'); } catch { try { p.kill(); } catch {} }
  termLog('\n── detenido ──\n'); TERM.partial = false;
}
function termRow(r, ew, PH) {
  const P = R + bg(C.panel);
  if (r === 0) {
    const st = TERM.proc ? tr('● corriendo', '● running') : TERM.code === null ? '' : TERM.code === 0 ? tr('✓ terminó', '✓ finished') : `${tr('✗ código', '✗ code')} ${TERM.code}`;
    return seg([[' TERMINAL ', P + fg(S.focus === 'term' ? C.accent : C.dim) + B], [TERM.cmd ? '· ' + TERM.cmd + '  ' : '', P + fg(C.fg2)],
      [st, P + fg(TERM.proc ? C.str : TERM.code ? C.key : C.dim)], [tr('   Ctrl+T comando · Ctrl+C detener · Alt+T ocultar', '   Ctrl+T command · Ctrl+C stop · Alt+T hide'), P + fg(C.gutter)]], ew, P);
  }
  const body = PH - 1, start = Math.max(0, TERM.lines.length - body - TERM.scroll);
  const line = TERM.lines[start + r - 1];
  if (line === undefined) return seg([], ew, P);
  const col = /^❯ /.test(line) ? C.accent : /error|fail|✗/i.test(line) ? C.key : /^── /.test(line) ? C.dim : C.fg2;
  return seg([[' ' + line.replace(/\t/g, '  '), P + fg(col)]], ew, P);
}
function termKey(str, k) {
  const { PH } = dims();
  if (k.ctrl && k.name === 'c') return TERM.proc ? termStop() : undefined;
  switch (k.name) {
    case 'up': TERM.scroll = Math.min(TERM.scroll + 1, Math.max(0, TERM.lines.length - PH + 1)); return;
    case 'down': TERM.scroll = Math.max(0, TERM.scroll - 1); return;
    case 'pageup': TERM.scroll = Math.min(TERM.scroll + PH, Math.max(0, TERM.lines.length - PH + 1)); return;
    case 'pagedown': TERM.scroll = Math.max(0, TERM.scroll - PH); return;
    case 'return': case 'enter': return askTerm();
  }
  if (isPrintable(str, k) && str === 'l') { TERM.lines = []; TERM.code = null; }
}
function askTerm() { ask('$ ', S.lastCmd, v => { if (v.trim()) { S.lastCmd = v; termRun(v, S.root); S.focus = 'term'; } }); }

// ─────────────────────── chat con Claude ───────────────────────
const CH = { msgs: [], input: '', proc: null, session: null, status: '', tick: 0, scroll: 0, gotResult: false, mode: 'acceptEdits', model: null, dirs: [], pending: {}, checkpoints: {}, curCp: null, turnStart: {} };
CH.queue = []; CH.attach = [];
{ // modo y modelo elegidos la vez pasada
  const cfg = loadConfig();
  if (['acceptEdits', 'auto', 'plan', 'bypassPermissions'].includes(cfg.mode)) CH.mode = cfg.mode;
  if (typeof cfg.model === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:\-\[\]]{0,99}$/.test(cfg.model)) CH.model = cfg.model;
}
// ─────────────── idioma: el del equipo; se cambia con /idioma ───────────────
function detectLang() {
  const saved = loadConfig().lang;
  if (saved === 'es' || saved === 'en') return saved;
  const loc = String(Intl.DateTimeFormat().resolvedOptions().locale || process.env.LANG || '').toLowerCase();
  return loc.startsWith('es') ? 'es' : 'en';
}
let LANG = detectLang();
const tr = (es, en) => (LANG === 'en' && en) || es;
const MODES = [
  { id: 'acceptEdits', icon: '▸', color: () => C.fn, n: ['Manual', 'Manual'], d: ['edita archivos; no ejecuta comandos', 'edits files; does not run commands'] },
  { id: 'auto', icon: '⏵⏵', color: () => C.type, n: ['Auto', 'Auto'], d: ['decide solo: edita y ejecuta lo que es seguro', 'decides on its own: edits and runs what is safe'] },
  { id: 'plan', icon: '‖', color: () => C.kw, n: ['Plan', 'Plan'], d: ['solo analiza y propone un plan, sin cambiar nada', 'only analyzes and proposes a plan, changes nothing'] },
  { id: 'bypassPermissions', icon: '↯', color: () => C.key, n: ['Todo', 'All'], d: ['edita y ejecuta cualquier cosa sin preguntar (cuidado)', 'edits and runs anything without asking (careful)'] },
];
for (const m of MODES) {
  Object.defineProperty(m, 'name', { get() { return tr(this.n[0], this.n[1]); } });
  Object.defineProperty(m, 'desc', { get() { return tr(this.d[0], this.d[1]); } });
}
// ═══════════ orquestador: Haiku busca · el IDE explora · Opus planea · Sonnet ejecuta ═══════════
// El ahorro sale de tres cosas:
//  1. Las tareas chicas NO se orquestan: van directo a Sonnet (o a Haiku si es una pregunta corta).
//     Decidirlo es local, con reglas: no gasta ni un token.
//  2. Explorar el código con un modelo es lo más caro (cada búsqueda vuelve a mandar todo lo anterior).
//     Aquí Haiku solo dice QUÉ buscar y el IDE lo busca en tus archivos: 0 tokens.
//  3. Haiku y Opus corren sin herramientas y con instrucciones de una línea (~600 tokens de arranque
//     en vez de ~28k de Claude Code completo).
const ORCH = { on: !!loadConfig().orch, pending: null };
function routeTask(t) {
  const s = t.toLowerCase();
  const action = /\b(agreg|añad|anad|crea|implement|cambi|arregl|corrig|modific|quit|elimin|borr|renombr|refactoriz|muev|mover|migr|optimiz|actualiz|haz|hazl|pon|escrib|gener|integr|convier|reemplaz|separ|divid|instal|configur|add|fix|create|change|remove|rename|update|write|make)/.test(s);
  const big = t.length > 350 || (t.match(/\n\s*([-*•]|\d+[.)])/g) || []).length >= 3
    || /refactoriz|migra|arquitectur|reestructur|todo el proyecto|todos los archivos|varios archivos|seguridad|vulnerab|rendimiento|optimiz|implementa|desde cero|sistema de|nuev[oa]s? (función|funcionalidad|feature|módulo|pantalla|sección|página|modo|api)/.test(s);
  if (big && action) return { kind: 'grande' };
  if (!action && t.length < 200 && !/error|falla|bug|no funciona|por ?qu[eé] no|rompe/.test(s)) return { kind: 'pregunta', model: 'haiku' };
  return { kind: 'chica', model: 'sonnet' };
}
// Llamada mínima a un modelo: sin herramientas, sin guardar sesión y con instrucciones propias de una línea.
function miniClaude(model, system, prompt) {
  return new Promise(resolve => {
    let p;
    try { p = claudeSpawn(['-p', '--model', model, '--output-format', 'json', '--no-session-persistence', '--tools', '', '--system-prompt', system], { cwd: privDir(), detached: !IS_WIN }); }
    catch (e) { return resolve({ error: e.message }); }
    CH.proc = p;
    let out = '', err = '';
    p.stdout.setEncoding('utf8'); p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { err += d; });
    p.on('error', e => resolve({ error: e.message }));
    p.on('close', () => {
      if (CH.proc !== p) return resolve({ cancelled: true }); // lo detuviste con Esc
      CH.proc = null;
      try {
        const j = JSON.parse(out), u = j.usage || {};
        resolve({ text: String(j.result || ''), error: j.is_error ? String(j.result || 'error') : null,
          tin: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), tout: u.output_tokens || 0 });
      } catch { resolve({ error: err.trim().split('\n').slice(-2).join(' ') || 'sin respuesta' }); }
    });
    p.stdin.end(prompt);
  });
}
// Busca los términos en los archivos del proyecto y arma un "mapa" corto: archivo → líneas que coinciden.
function localMap(terms, prefer, budget = 5000) {
  if (!S.files) S.files = indexFiles();
  const tl = [...new Set(terms.map(t => String(t).trim().toLowerCase()).filter(t => t.length >= 3 && t.length <= 60))].slice(0, 16);
  const norm = f => f.replace(/\\/g, '/').toLowerCase();
  const pref = new Set(prefer.map(f => norm(String(f))));
  const hits = [];
  for (const f of S.files.slice(0, 4000)) {
    const isPref = pref.has(norm(f));
    let text;
    try { const p = path.join(S.root, f); if (fs.statSync(p).size > 512 * 1024) continue; const raw = fs.readFileSync(p); if (raw.subarray(0, 4000).includes(0)) continue; text = raw.toString('utf8'); } catch { continue; }
    const low = text.toLowerCase();
    if (!tl.some(t => low.includes(t))) continue;
    text.split(/\r?\n/).forEach((l, i) => {
      const ll = l.toLowerCase(), n = tl.filter(t => ll.includes(t)).length;
      if (n) hits.push({ f, i, l, n: n + (isPref ? 1 : 0) });
    });
  }
  hits.sort((a, b) => b.n - a.n);
  const by = new Map(); let used = 0, lines = 0;
  for (const h of hits) {
    const line = `${h.i + 1}: ${h.l.trim().slice(0, 140)}`;
    if (used + line.length > budget) break;
    const arr = by.get(h.f) || [];
    if (arr.length >= 12) continue;
    arr.push([h.i, line]); by.set(h.f, arr); used += line.length + 1; lines++;
  }
  let text = '';
  for (const [f, arr] of by) text += f.replace(/\\/g, '/') + '\n' + arr.sort((a, b) => a[0] - b[0]).map(x => '  ' + x[1]).join('\n') + '\n';
  return { text, files: by.size, lines };
}
async function orchestrate(task, ctx, addDirs) {
  Object.assign(TURN, { start: Date.now(), out: 0, base: 0, est: 0 });
  CH.msgs.push({ role: 'tool', text: tr('Tarea grande → orquestador: Haiku busca · Opus planea · Sonnet ejecuta', 'Big task → orchestrator: Haiku searches · Opus plans · Sonnet executes') });
  if (!S.files) S.files = indexFiles();
  CH.status = tr('Haiku decide qué buscar', 'Haiku decides what to search'); requestRender();
  const list = S.files.slice(0, 250).map(f => f.replace(/\\/g, '/')).join('\n');
  const k = await miniClaude('haiku', 'Respondes SOLO con JSON válido, sin texto extra.',
    `Tarea: """${task}"""\n\nArchivos del proyecto:\n${list}\n\nResponde SOLO: {"terms": [hasta 12 palabras o identificadores EXACTOS que probablemente aparezcan en el código relevante: nombres de funciones, variables, comandos, textos de la interfaz; en el idioma en que está escrito el código], "files": [hasta 5 rutas de la lista, las más relevantes]}`);
  if (k.cancelled) return;
  let terms = [], files = [];
  try { const j = JSON.parse(k.text.slice(k.text.indexOf('{'), k.text.lastIndexOf('}') + 1)); terms = [].concat(j.terms || []); files = [].concat(j.files || []); } catch {}
  terms.push(...(task.match(/[A-Za-z_$][\w$]*(?:[A-Z_.][\w$.]*)+|\/[a-z][\w-]+|[\w-]+\.[a-z]{1,4}\b/g) || [])); // lo que escribiste tal cual
  const map = localMap(terms, files);
  CH.msgs.push({ role: 'tool', text: `Haiku eligió qué buscar (${fmtK((k.tin || 0) + (k.tout || 0))} tokens) · búsqueda local: ${map.lines} línea(s) en ${map.files} archivo(s), 0 tokens` });
  CH.status = tr('Opus arma el plan', 'Opus builds the plan'); requestRender();
  const plan = await miniClaude('opus', 'Eres el arquitecto: planeas cambios de código que otro modelo (Sonnet) ejecutará. Concreto y breve, en español.',
    `${ctx}Tarea: ${task}\n\nMapa del código (búsqueda local; archivo y "línea: texto"):\n${map.text || '(sin coincidencias)'}\n\nEscribe un plan de máximo 10 pasos numerados. Cada paso: archivo, dónde (función o línea) y qué cambiar exactamente. Termina con una línea "Verificar:" que diga cómo probarlo. Si te falta información, di qué archivo y rango debe leer Sonnet primero. No escribas el código completo.`);
  if (plan.cancelled) return;
  const P = { task, ctx, map: map.text, plan: (plan.text || '').trim(), addDirs };
  if (plan.error || !P.plan) {
    CH.msgs.push({ role: 'error', text: `Opus no pudo planear (${plan.error || 'respuesta vacía'}) · lo mando directo a Sonnet` });
    return execPlan(P, '');
  }
  CH.msgs.push({ role: 'plan', text: P.plan });
  CH.msgs.push({ role: 'usage', text: `Opus planeó con ${fmtK(plan.tin)} tokens de entrada y ${fmtK(plan.tout)} de salida (Claude Code completo arranca con ~28k)` });
  if (CH.mode === 'plan') CH.msgs.push({ role: 'tip', text: 'Estás en modo Plan: no se cambia nada. Cambia de modo con ⇧Tab y escribe /orquestar <tarea> para aplicarlo.' });
  else { ORCH.pending = P; CH.msgs.push({ role: 'tip', text: 'Enter → Sonnet lo ejecuta · escribe ajustes al plan y Enter · /cancelar para descartarlo' }); }
  requestRender();
}
function execPlan(P, adj) {
  ORCH.pending = null;
  CH.msgs.push({ role: 'tool', text: tr('Sonnet ejecuta el plan', 'Sonnet executes the plan') });
  const sent = P.ctx + `Tarea: ${P.task}\n\n`
    + (P.plan ? `Plan (lo hizo Opus; síguelo y corrige solo si algo no cuadra con el código real):\n${P.plan}\n\n` : '')
    + (adj ? `Ajustes del usuario al plan: ${adj}\n\n` : '')
    + (P.map ? `Mapa del código (búsqueda local; archivo y "línea: texto"). Lee solo los rangos que necesites, no archivos completos:\n${P.map}` : '');
  launchTurn(sent, { model: 'sonnet', addDirs: P.addDirs || [] });
}
const WORDS_ES = ['Pensando', 'Cocinando', 'Tramando', 'Hilando', 'Puliendo', 'Explorando', 'Ideando', 'Afinando', 'Probando',
  'Tejiendo', 'Calculando', 'Investigando', 'Armando', 'Reflexionando', 'Conjurando', 'Destilando', 'Maquinando', 'Ensamblando'];
const WORDS_EN = ['Thinking', 'Cooking', 'Scheming', 'Spinning', 'Polishing', 'Exploring', 'Brewing', 'Tuning', 'Testing', 'Weaving', 'Calculating', 'Researching', 'Assembling', 'Reflecting', 'Conjuring', 'Distilling', 'Plotting', 'Putting together'];
const WORDSL = () => (LANG === 'en' ? WORDS_EN : WORDS_ES);
const TURN = { start: 0, out: 0, base: 0, est: 0, word: 'Pensando' };
const LIM = { five: null, week: null };
const CMDS = [
  ['/nuevo', 'Conversación nueva', "New conversation"], ['/movil', 'Usarlo desde el celular (/movil fuera: desde cualquier red)', "Use it from your phone (/movil fuera: from any network)"], ['/movil-off', 'Apagar el acceso desde el celular', "Turn off phone access"], ['/idioma', 'Cambiar el idioma (español o English)', "Change language (Español or English)"], ['/permisos', 'Elegir modo de trabajo y permisos', "Choose work mode and permissions"],
  ['/modelo', 'Elegir modelo (Opus, Sonnet, Haiku)', "Choose model (Opus, Sonnet, Haiku)"], ['/orquestar', 'Haiku busca, Opus planea, Sonnet ejecuta (ahorra tokens)', "Haiku searches, Opus plans, Sonnet executes (saves tokens)"], ['/add-dir', 'Darme acceso a otra carpeta', "Give me access to another folder"],
  ['/proyecto', 'Abrir una carpeta en el explorador', "Open a folder in the explorer"], ['/volver', 'Regresar a la carpeta anterior', "Go back to the previous folder"],
  ['/rewind', 'Regresar código y conversación a un mensaje anterior', "Go back code and conversation to an earlier message"], ['/actualizar', 'Buscar e instalar la versión nueva de CLI Claude', "Check and install the new CLI Claude version"],
  ['/version', 'Ver qué versión de CLI Claude tienes abierta', "See which CLI Claude version you have open"], ['/tema', 'Cambiar los colores (con vista previa)', "Change colors (with preview)"],
  ['/confiar', 'Confiar en los ajustes de Claude que trae esta carpeta', "Trust the Claude settings this folder ships"],
  ['/remote-control', 'Seguir desde el celular o la web (sin salir del IDE)', "Continue from your phone or the web (without leaving the IDE)"], ['/remote-off', 'Apagar el control remoto', "Turn off remote control"],
  ['/revisar', 'Ver los archivos que cambió Claude', "See the files Claude changed"], ['/aceptar', 'Aceptar todos los cambios de Claude', "Accept all Claude changes"], ['/rechazar', 'Rechazar todos (vuelven a como estaban)', "Reject all (restore them)"],
  ['/buscar', 'Buscar texto en todo el proyecto (Alt+F)', "Search text in the whole project (Alt+F)"], ['/copiar', 'Copiar el último código que escribió Claude', "Copy the last code Claude wrote"],
  ['/modo', 'Manual, Auto, Plan o Todo (también ⇧Tab)', "Manual, Auto, Plan or All (also ⇧Tab)"], ['/imagen', 'Adjuntar la imagen del portapapeles (también Alt+V)', "Attach the clipboard image (also Alt+V)"], ['/create-theme', 'Describe un tema y Claude lo crea', "Describe a theme and Claude creates it"],
  ['/skills', 'Ver y usar tus skills', "See and use your skills"], ['/consejos', 'Tokens gastados y cómo gastar menos', "Tokens spent and how to spend less"], ['/rendimiento', 'RAM y CPU que usa CLI Claude', "RAM and CPU used by CLI Claude"], ['/claude', 'Abrir Claude Code completo aquí', "Open full Claude Code here"],
  ['/resume', 'Seguir una conversación o proyecto anterior', "Continue a previous conversation or project"], ['/compact', 'Resumir la conversación', "Summarize the conversation"], ['/init', 'Crear CLAUDE.md del proyecto', "Create the project CLAUDE.md"],
  ['/review', 'Revisar cambios', "Review changes"], ['/mcp', 'Conectores MCP', "MCP connectors"], ['/agents', 'Agentes', "Agents"], ['/hooks', 'Hooks', "Hooks"], ['/memory', 'Memoria', "Memory"],
  ['/config', 'Configuración', "Settings"], ['/status', 'Estado de la cuenta', "Account status"], ['/usage', 'Uso y límites', "Usage and limits"], ['/cuenta', 'Cambiar de cuenta: Claude, API, SSO u otra plataforma', "Switch account: Claude, API, SSO or another platform"], ['/doctor', 'Diagnóstico', "Diagnostics"],
];
function showInEditor(p, snippet) {
  if (!fs.existsSync(p)) return;
  const keep = S.focus;
  openFile(p);
  const b = buf();
  if (b && b.path === p) {
    const first = (snippet || '').split(/\r?\n/).find(l => l.trim());
    const y = first ? b.lines.findIndex(l => l.includes(first.trim())) : -1;
    b.cy = y >= 0 ? y : 0; b.cx = 0; b.want = 0;
    b.sy = Math.max(0, b.cy - 3);
  }
  S.focus = keep === 'chat' ? 'chat' : 'editor';
  S.help = false;
}
// ─────────────── actualizaciones (git pull sin interrumpir) ───────────────
const APP_DIR = path.resolve(__dirname, '..');
const UPD = { available: 0, notes: [], busy: false };
function git(args, cb) {
  require('child_process').execFile(which('git'), ['-C', APP_DIR, ...args], { timeout: 30000, windowsHide: true }, (e, out, err) => cb(e, String(out || '').trim(), String(err || '').trim()));
}
function checkUpdate(silent) {
  if (!fs.existsSync(path.join(APP_DIR, '.git'))) { if (!silent) flash(tr('Esta copia no se instaló con git · descarga la nueva versión desde GitHub', 'This copy was not installed with git · download the new version from GitHub')); return; }
  git(['fetch', '--quiet'], e => {
    if (e) { if (!silent) flash(tr('✗ No pude revisar actualizaciones (¿sin internet?)', '✗ Could not check for updates (no internet?)')); return; }
    git(['log', '--format=%s', 'HEAD..@{u}'], (e2, out) => {
      UPD.notes = e2 || !out ? [] : out.split('\n');
      // También cuenta si la carpeta ya tiene una versión más nueva que la que está abierta
      UPD.available = UPD.notes.length + (diskVersion() !== VERSION ? 1 : 0);
      if (UPD.available) flash(`↑ Hay una versión nueva de CLI Claude · escribe /actualizar`);
      else if (!silent) flash(tr('✓ Ya tienes la versión más reciente', '✓ You already have the latest version'));
      requestRender();
    });
  });
}
function diskVersion() {
  try { return JSON.parse(fs.readFileSync(path.join(APP_DIR, 'package.json'), 'utf8')).version; } catch { return VERSION; }
}
// Cada minuto: ¿alguien (git pull, otro editor) dejó una versión nueva en la carpeta?
setInterval(() => { if (diskVersion() !== VERSION && !UPD.available) { UPD.available = 1; requestRender(); } }, 60000).unref();
function doUpdate() {
  if (UPD.busy) return;
  if (!UPD.notes.length && diskVersion() !== VERSION) { // ya está descargada: solo recargar
    const nv = diskVersion();
    if (CH.proc) { flash(`Se carga la v${nv} en cuanto Claude termine`); const w = setInterval(() => { if (!CH.proc) { clearInterval(w); restartInPlace(`✓ Actualizado de v${VERSION} a v${nv}`); } }, 300); return; }
    return restartInPlace(`✓ Actualizado de v${VERSION} a v${nv}`);
  }
  if (!fs.existsSync(path.join(APP_DIR, '.git'))) return flash(tr('Esta copia no se instaló con git · descarga la nueva versión desde GitHub', 'This copy was not installed with git · download the new version from GitHub'));
  UPD.busy = true; flash('Actualizando CLI Claude…');
  git(['pull', '--ff-only', '--quiet'], (e, out, err) => {
    UPD.busy = false;
    if (e) {
      CH.msgs.push({ role: 'error', text: /local changes|overwritten|diverg|not possible to fast-forward/i.test(err)
        ? 'No actualicé porque modificaste archivos de CLI Claude. Tus cambios siguen intactos; guárdalos o descártalos y vuelve a intentar.'
        : 'No pude actualizar: ' + (err.split('\n')[0] || e.message) });
    } else {
      let nv = '';
      try { nv = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'package.json'), 'utf8')).version; } catch {}
      UPD.available = 0;
      const note = `✓ Actualizado de v${VERSION} a v${nv || '?'}${UPD.notes.length ? ' · ' + UPD.notes.join(' · ') : ''}`;
      if (CH.proc) { // Claude está trabajando: aplicar en cuanto termine, sin cortarlo
        CH.msgs.push({ role: 'tool', text: `Descargada la v${nv}. Se aplica en cuanto Claude termine.` });
        const wait = setInterval(() => { if (!CH.proc) { clearInterval(wait); restartInPlace(note); } }, 300);
      } else restartInPlace(note);
    }
    requestRender();
  });
}

const MODELS = [
  [null, 'Predeterminado', 'El que tengas configurado en Claude Code', 'Default', 'The one you have set in Claude Code'],
  ['opus', 'Opus', 'El más capaz: tareas difíciles y proyectos grandes', 'Opus', 'The most capable: hard tasks and big projects'],
  ['sonnet', 'Sonnet', 'Rápido y muy bueno para el día a día', 'Sonnet', 'Fast and very good for everyday work'],
  ['haiku', 'Haiku', 'El más rápido y económico: cambios simples', 'Haiku', 'The fastest and cheapest: simple changes'],
];
const modelName = () => { const m = MODELS.find(x => x[0] === CH.model); return m ? tr(m[1], m[3]) : CH.model; };
// ─────────────── ejecutar `claude` de forma segura ───────────────
// Se busca el ejecutable real para lanzarlo SIN shell: así ningún argumento (nombres de carpeta,
// nombre de sesión, modelo…) puede interpretarse como comando. Solo si no se encuentra se usa el
// shell, con cada argumento escapado.
const isFile = p => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const CLAUDE_BIN = (() => {
  if (process.env.CLI_CLAUDE_BIN && isFile(process.env.CLI_CLAUDE_BIN)) return process.env.CLI_CLAUDE_BIN;
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (!path.isAbsolute(dir)) continue; // nunca "." ni rutas relativas
    if (IS_WIN) {
      for (const p of [path.join(dir, 'claude.exe'), path.join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe')]) if (isFile(p)) return p;
      const js = path.join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js');
      if (isFile(js)) return js;
    } else if (isFile(path.join(dir, 'claude'))) return path.join(dir, 'claude');
  }
  return null;
})();
function shellArg(s) { // solo para el modo de respaldo con shell
  s = String(s);
  if (IS_WIN) return '"' + s.replace(/"/g, '').replace(/%/g, '%%') + '"'; // cmd.exe: las comillas no se pueden escapar, se quitan
  return "'" + s.replace(/'/g, "'\\''") + "'";
}
function claudeCmd(args) {
  if (CLAUDE_BIN && CLAUDE_BIN.endsWith('.js')) return [process.execPath, [CLAUDE_BIN, ...args], false];
  if (CLAUDE_BIN) return [CLAUDE_BIN, args, false];
  return ['claude', args.map(shellArg), true];
}
function claudeSpawn(args, opts = {}) {
  const [cmd, a, shell] = claudeCmd(args);
  if (shell) opts = { ...opts, env: { ...process.env, NoDefaultCurrentDirectoryInExePath: '1' } };
  return spawn(cmd, a, { windowsHide: true, ...opts, shell });
}
function claudeSpawnSync(args, opts = {}) {
  const [cmd, a, shell] = claudeCmd(args);
  if (shell) opts = { ...opts, env: { ...process.env, NoDefaultCurrentDirectoryInExePath: '1' } };
  return spawnSync(cmd, a, { windowsHide: true, ...opts, shell });
}
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:\-\[\]]{0,99}$/; // ids de sesión y modelos: nunca empiezan con "-" (no pueden colarse como opciones)
const quote = s => String(s); // los argumentos ya no pasan por el shell (ver claudeCmd)
const isInside = (p, dir) => { const r = path.relative(dir, p); return !r.startsWith('..') && !path.isAbsolute(r); };
function extraDirs() { return [...new Set([...CH.dirs, ...(isInside(S.root, S.home) ? [] : [S.root])])]; }
function setRoot(dir, push) {
  if (push && dir !== S.root) S.hist.push(S.root);
  S.root = dir; S.expanded.clear(); S.tsel = 0; S.tscroll = 0; S.files = null; S.sidebar = true;
  buildTree();
  flash(`› ${dir}${S.hist.length ? '  · Backspace en el explorador para volver' : ''}`);
}
function goBack() { if (S.hist.length) setRoot(S.hist.pop(), false); else flash('No hay carpeta anterior'); }
function followProject(p, isWrite) {
  // Fuera de la carpeta actual: seguir al proyecto. Dentro: solo si Claude está creando una carpeta nueva.
  let proj;
  if (isInside(p, S.root)) {
    const rel = path.relative(S.root, p);
    if (!isWrite || !rel.includes(path.sep)) return;
    proj = path.join(S.root, rel.split(path.sep)[0]);
    if (fs.existsSync(proj)) return;
  } else if (isInside(p, S.home)) {
    const rel = path.relative(S.home, p);
    proj = rel.includes(path.sep) ? path.join(S.home, rel.split(path.sep)[0]) : S.home;
  } else if (isInside(p, require('os').tmpdir())) return;
  else proj = path.dirname(p);
  if (proj !== S.root) setTimeout(() => { setRoot(proj, true); requestRender(); }, 300);
}

// ─────────────── /resume: conversaciones anteriores ───────────────
function listSessions() {
  const base = path.join(require('os').homedir(), '.claude', 'projects');
  const files = [];
  for (const d of readDir(base)) {
    if (!d.isDirectory()) continue;
    for (const f of readDir(path.join(base, d.name))) {
      if (!f.name.endsWith('.jsonl')) continue;
      const p = path.join(base, d.name, f.name);
      try { files.push({ p, t: fs.statSync(p).mtimeMs }); } catch {}
    }
  }
  files.sort((a, b) => b.t - a.t);
  const out = [], seen = new Set();
  const clean = t => t.replace(/^\[IDE[^\]]*\]\s*/, '').replace(/\s+/g, ' ').trim();
  for (const f of files.slice(0, 120)) {
    if (path.basename(f.p, '.jsonl') === CH.session) continue;
    let cwd = '', first = '', last = '', summary = '', custom = '', count = 0, text;
    try {
      const size = fs.statSync(f.p).size;
      if (size <= 8 * 1024 * 1024) text = fs.readFileSync(f.p, 'utf8');
      else { // archivos enormes: solo el principio y el final
        const fd = fs.openSync(f.p, 'r'), a = Buffer.alloc(512 * 1024), b = Buffer.alloc(512 * 1024);
        fs.readSync(fd, a, 0, a.length, 0); fs.readSync(fd, b, 0, b.length, size - b.length); fs.closeSync(fd);
        text = a.toString('utf8') + '\n' + b.toString('utf8');
      }
    } catch { continue; }
    for (const line of text.split('\n')) {
      if (!line) continue;
      let j; try { j = JSON.parse(line); } catch { continue; }
      if (j.cwd && !cwd) cwd = j.cwd;
      if (j.type === 'summary' && j.summary) summary = j.summary;
      if (j.type === 'custom-title' && j.customTitle) custom = j.customTitle;
      const t = promptText(j);
      if (t) { count++; if (!first) first = clean(t); last = clean(t); }
    }
    if (!cwd || !first) continue;
    // Conversaciones en la carpeta temporal (temas de /create-theme viejos, pruebas): no son proyectos tuyos
    if (isInside(path.resolve(cwd), path.resolve(require('os').tmpdir())) || /^Diseña un tema de colores para un editor/.test(first)) continue;
    const key = cwd + '|' + first; // las copias de /rewind comparten inicio: muestra solo la más reciente
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: path.basename(f.p, '.jsonl'), file: f.p, cwd, t: f.t, count, title: custom || summary || first, last: last !== first ? last : '' });
    if (out.length >= 40) break;
  }
  return out;
}
function dayGroup(t) {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const diff = (d0 - t) / 86400000;
  return t >= d0 ? 'Hoy' : diff < 1 ? 'Ayer' : diff < 7 ? 'Esta semana' : diff < 30 ? 'Este mes' : 'Antes';
}
function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`;
}
function loadHistory(file) {
  const msgs = [];
  try {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      let j; try { j = JSON.parse(line); } catch { continue; }
      if (!j.message || j.isSidechain) continue;
      const c = j.message.content;
      if (j.type === 'user') {
        const t = typeof c === 'string' ? c : (Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join('\n') : '');
        if (t && !t.startsWith('<')) msgs.push({ role: 'user', text: t.replace(/^\[IDE[^\]]*\]\s*/, '') });
      } else if (j.type === 'assistant' && Array.isArray(c)) {
        for (const x of c) {
          if (x.type === 'text' && x.text) msgs.push({ role: 'assistant', text: x.text });
          else if (x.type === 'tool_use') msgs.push({ role: 'tool', text: toolSummary(x) });
        }
      }
    }
  } catch {}
  return msgs.slice(-200);
}
function openResume() {
  const items = listSessions();
  if (!items.length) return flash(tr('No encontré conversaciones anteriores', 'No previous conversations found'));
  openPicker(tr('Retomar conversación', 'Resume conversation'), items.map(it => ({
    group: dayGroup(it.t),
    title: it.title,
    sub: `${path.basename(it.cwd) || it.cwd}  ·  ${it.count} ${tr(it.count === 1 ? 'mensaje' : 'mensajes', it.count === 1 ? 'message' : 'messages')}  ·  ${tr('hace ' + ago(it.t), ago(it.t) + ' ago')}`,
    note: it.last ? 'último: ' + it.last : '',
    it,
  })), x => pickSession(x.it));
}
function openPicker(title, items, onPick, onMove, onCancel) { S.picker = { title, items, sel: 0, onPick, onMove, onCancel, q: '' }; S.chat = true; S.focus = 'chat'; }
function openThemes() {
  const cur = loadConfig().theme || 'claude';
  const ids = Object.keys(THEMES);
  openPicker(tr('Elegir tema', 'Choose theme'), ids.map(id => ({ title: (id === cur ? '● ' : '  ') + THEMES[id].name, sub: THEMES[id].desc, id })),
    x => { applyTheme(x.id); saveConfig({ theme: x.id }); S.picker = null; flash(`✓ Tema ${THEMES[x.id].name} guardado`); },
    x => applyTheme(x.id),
    () => applyTheme(cur));
  S.picker.sel = Math.max(0, ids.indexOf(cur));
}

// ─────────────── reinicio en caliente (para aplicar actualizaciones sin cerrar) ───────────────
function restartInPlace(note) {
  if (CH.proc) return flash('Espera a que Claude termine para reiniciar');
  const state = {
    note, root: S.root, home: S.home, hist: S.hist, expanded: [...S.expanded], tsel: S.tsel, sidebar: S.sidebar, chat: S.chat, focus: S.focus, cur: S.cur,
    bufs: S.bufs.map(b => ({ path: b.path, lines: b.dirty ? b.lines : null, dirty: b.dirty, cx: b.cx, cy: b.cy, sx: b.sx, sy: b.sy })),
    ch: { msgs: CH.msgs, session: CH.session, mode: CH.mode, model: CH.model, dirs: CH.dirs, input: CH.input },
  };
  const f = path.join(privDir(), `estado-${Date.now()}.json`);
  try { fs.writeFileSync(f, JSON.stringify(state), { flag: 'wx', mode: 0o600 }); } catch (e) { return flash('✗ No pude guardar el estado: ' + e.message); }
  process.stdin.removeAllListeners('data');
  if (S.keys) S.keys.removeAllListeners('keypress');
  movilClose(); // si no, el proceso viejo se queda con el puerto y el túnel
  rcReset();
  process.stdout.removeAllListeners('resize');
  leaveScreen();
  try { process.stdin.setRawMode(false); } catch {}
  process.stdin.pause();
  const r = spawnSync(process.execPath, [__filename], { stdio: 'inherit', env: { ...process.env, CLI_CLAUDE_RESTORE: f } });
  process.exit(r.status || 0);
}
function restoreState() {
  const f = process.env.CLI_CLAUDE_RESTORE;
  if (!f) return false;
  delete process.env.CLI_CLAUDE_RESTORE;
  let st;
  try { st = JSON.parse(fs.readFileSync(f, 'utf8')); fs.unlinkSync(f); } catch { return false; }
  Object.assign(S, { root: st.root, home: st.home, hist: st.hist || [], expanded: new Set(st.expanded || []), tsel: st.tsel || 0, sidebar: st.sidebar, chat: st.chat });
  buildTree();
  for (const b of st.bufs || []) {
    if (!b.lines && !fs.existsSync(b.path)) continue;
    openFile(b.path);
    const nb = buf();
    if (!nb || nb.path !== path.resolve(b.path)) continue;
    if (b.lines) { nb.lines = b.lines; nb.dirty = true; }
    Object.assign(nb, { cx: b.cx, cy: b.cy, sx: b.sx, sy: b.sy, want: b.cx });
  }
  S.cur = clamp(st.cur, -1, S.bufs.length - 1);
  Object.assign(CH, st.ch || {});
  if (st.note) CH.msgs.push({ role: 'tool', text: st.note });
  S.focus = st.focus === 'editor' && !buf() ? 'tree' : st.focus;
  return true;
}
function pickerVisible() {
  const P = S.picker, q = P.q.toLowerCase();
  return q ? P.items.filter(it => (it.title + ' ' + it.sub + ' ' + (it.note || '')).toLowerCase().includes(q)) : P.items;
}

// ─────────────── /rewind: regresar a un mensaje anterior ───────────────
function sessionFile(id) {
  const base = path.join(require('os').homedir(), '.claude', 'projects');
  for (const d of readDir(base)) { const p = path.join(base, d.name, id + '.jsonl'); if (fs.existsSync(p)) return p; }
  return null;
}
function promptText(j) {
  if (j.type !== 'user' || !j.message || j.isMeta || j.isSidechain) return null;
  const c = j.message.content;
  if (Array.isArray(c) && c.some(x => x.type === 'tool_result')) return null;
  const t = typeof c === 'string' ? c : (Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join('\n') : '');
  return t && !t.startsWith('<') ? t : null;
}
function openRewind() {
  if (CH.proc) return flash('Espera a que Claude termine (o Esc para detenerlo)');
  const file = CH.session && sessionFile(CH.session);
  if (!file) return flash(tr('Todavía no hay conversación para regresar', 'There is no conversation to go back to yet'));
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const items = [];
  lines.forEach((line, idx) => {
    let j; try { j = JSON.parse(line); } catch { return; }
    const t = promptText(j);
    if (!t) return;
    const cp = CH.checkpoints[t];
    items.push({ title: t.replace(/^\[IDE[^\]]*\]\s*/, '').replace(/\s+/g, ' '), sub: cp && Object.keys(cp).length ? `regresa ${Object.keys(cp).length} archivo(s) + conversación` : 'regresa la conversación', idx, full: t });
  });
  if (!items.length) return flash('No hay mensajes para regresar');
  items.reverse();
  openPicker('Regresar a antes de…', items, it => doRewind(file, lines, it, items));
}
function doRewind(file, lines, it, items) {
  // 1) archivos: del checkpoint más nuevo al elegido, así gana el contenido más antiguo
  const later = items.slice(0, items.indexOf(it) + 1);
  let restored = 0;
  for (const x of later) {
    const cp = CH.checkpoints[x.full];
    if (!cp) continue;
    for (const [p, content] of Object.entries(cp)) {
      try { if (content === null) { if (fs.existsSync(p)) fs.unlinkSync(p); } else { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, content); } restored++; } catch {}
    }
    delete CH.checkpoints[x.full];
  }
  for (const b of S.bufs) b.dirty = false;
  // 2) conversación: copia hasta antes de ese mensaje, con un id nuevo
  const id = require('crypto').randomUUID();
  const out = lines.slice(0, it.idx).filter(Boolean).map(l => { try { const j = JSON.parse(l); if (j.sessionId) j.sessionId = id; return JSON.stringify(j); } catch { return l; } });
  const nf = path.join(path.dirname(file), id + '.jsonl');
  fs.writeFileSync(nf, out.join('\n') + '\n');
  CH.session = id; CH.scroll = 0;
  CH.msgs = loadHistory(nf);
  CH.msgs.push({ role: 'tool', text: `Regresaste a antes de "${it.title.slice(0, 60)}"${restored ? ` · ${restored} archivo(s) restaurado(s)` : ''}` });
  CH.input = it.title;
  S.picker = null;
  for (const b of S.bufs) { b.dirty = false; }
  reloadFromDisk();
  S.bufs = S.bufs.filter(b => fs.existsSync(b.path));
  S.cur = Math.min(S.cur, S.bufs.length - 1);
}
function pickSession(it) {
  S.picker = null; CH.checkpoints = {};
  CH.session = it.id; CH.scroll = 0;
  CH.msgs = loadHistory(it.file);
  if (fs.existsSync(it.cwd)) {
    S.home = it.cwd; // la conversación sigue corriendo desde su carpeta original
    const proj = projectOfSession(it.file, it.cwd);
    if (proj !== S.root) setRoot(proj, true);
    CH.msgs.push({ role: 'tool', text: `Conversación retomada · proyecto ${path.basename(proj) || proj}` });
  } else CH.msgs.push({ role: 'tool', text: `Conversación retomada · la carpeta ${it.cwd} ya no existe` });
}
// ¿En qué carpeta trabajó Claude en esa conversación? Cuenta los archivos que leyó y editó
// (los más recientes pesan más) y devuelve la carpeta de proyecto, no el disco completo.
function projectOfSession(file, cwd) {
  const score = new Map();
  let n = 0;
  try {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      if (!line.includes('tool_use')) continue;
      let j; try { j = JSON.parse(line); } catch { continue; }
      const c = j.message && j.message.content;
      if (!Array.isArray(c)) continue;
      for (const x of c) {
        const fp = x.type === 'tool_use' && x.input && (x.input.file_path || x.input.path);
        if (!fp || !/^(Write|Edit|MultiEdit|Read|NotebookEdit)$/.test(x.name)) continue;
        const abs = path.resolve(cwd, fp);
        let proj;
        if (isInside(abs, cwd)) {
          const rel = path.relative(cwd, abs);
          proj = rel.includes(path.sep) ? path.join(cwd, rel.split(path.sep)[0]) : cwd;
        } else if (x.name === 'Read') continue; // leer algo de afuera (una imagen, un ejemplo) no lo vuelve el proyecto
        else proj = path.dirname(abs);
        n++;
        score.set(proj, (score.get(proj) || 0) + 1 + n * 0.1);
      }
    }
  } catch {}
  let best = cwd, top = 0;
  for (const [p, s] of score) if (s > top && fs.existsSync(p)) { best = p; top = s; }
  return best;
}
function openFullClaude(text, extra = [], banner) {
  leaveScreen();
  process.stdin.setRawMode(false);
  const a = [...extra];
  if (CH.session && SAFE_ID.test(CH.session)) a.push('--resume', CH.session);
  if (CH.model && SAFE_ID.test(CH.model)) a.push('--model', CH.model);
  for (const d of extraDirs()) a.push('--add-dir', quote(d));
  if (text) a.push(quote(text));
  process.stdout.write(`${fg(C.accent)}${B}◆ ${banner || tr('Claude Code completo · escribe /exit para volver a CLI Claude', 'Full Claude Code · type /exit to return to CLI Claude')}${R}\n\n`);
  try { claudeSpawnSync(a, { cwd: S.home, stdio: 'inherit' }); } catch {}
  process.stdin.setRawMode(true);
  enterScreen();
  CH.msgs.push({ role: 'tool', text: `Volviste de Claude Code${text ? ' (' + text + ')' : ''}` });
  reloadFromDisk();
}
// ─────────────── cuenta: iniciar sesión con `claude auth` (abre tu navegador) ───────────────
const ACCOUNTS = [
  ['cuenta', ['auth', 'login', '--claudeai'], 'Cuenta de Claude', 'Tu suscripción Pro, Max o Team · abre el navegador', 'Claude account', 'Your Pro, Max or Team subscription · opens the browser'],
  ['api', ['auth', 'login', '--console'], 'API (Anthropic Console)', 'Se cobra por uso · abre el navegador', 'API (Anthropic Console)', 'Billed by usage · opens the browser'],
  ['sso', ['auth', 'login', '--claudeai', '--sso'], 'SSO de empresa', 'Con el inicio de sesión de tu trabajo', 'Company SSO', 'With your work sign-in'],
  ['otra', null, 'Otra plataforma', 'Bedrock, Vertex o Foundry · pantalla oficial de Claude Code', 'Another platform', 'Bedrock, Vertex or Foundry · official Claude Code screen'],
  ['estado', 'status', 'Ver cuenta actual', 'Con qué cuenta estás trabajando', 'Current account', 'Which account you are using'],
  ['salir', ['auth', 'logout'], 'Cerrar sesión', 'Sale de la cuenta en todo Claude Code de este equipo', 'Sign out', 'Signs out of all of Claude Code on this computer'],
];
function openAccounts(arg) {
  if (CH.proc) return flash(tr('Espera a que Claude termine para cambiar de cuenta', 'Wait for Claude to finish before switching accounts'));
  const direct = ACCOUNTS.find(a => a[0] === String(arg || '').toLowerCase());
  if (direct) return useAccount(direct);
  openPicker(tr('Cuenta', 'Account'), ACCOUNTS.map(a => ({ title: tr(a[2], a[4]), sub: tr(a[3], a[5]), a })), x => { S.picker = null; useAccount(x.a); });
}
function showAccount() { // priv: tu correo no se manda al celular
  let info = null;
  try { info = JSON.parse(claudeSpawnSync(['auth', 'status', '--json'], { cwd: privDir(), encoding: 'utf8', timeout: 15000 }).stdout); } catch {}
  const text = !info ? tr('No pude leer el estado de la cuenta', 'Could not read the account status')
    : !info.loggedIn ? tr('No hay ninguna sesión iniciada · escribe /cuenta', 'Not signed in · type /cuenta')
    : tr('Sesión activa: ', 'Signed in: ') + [info.email, info.orgName, info.subscriptionType, info.authMethod].filter(Boolean).join(' · ')
      + (process.env.ANTHROPIC_API_KEY ? tr(' · ojo: tienes ANTHROPIC_API_KEY definida y tiene prioridad', ' · note: ANTHROPIC_API_KEY is set and takes priority') : '');
  CH.msgs.push({ role: 'tip', priv: true, text });
  requestRender();
}
function useAccount([id, args]) {
  if (args === 'status') return showAccount();
  rcReset(); // el control remoto pertenece a la cuenta anterior
  LIM.five = LIM.week = null;
  if (!args) return openFullClaude('/login'); // "otra plataforma": la pantalla oficial, a propósito
  // Sin pantalla completa: claude corre por debajo, CLI Claude abre el navegador con el enlace y muestra el progreso aquí
  let shown = false, buf = '';
  let p;
  try { p = claudeSpawn(args, { cwd: privDir(), stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { return CH.msgs.push({ role: 'error', text: e.message }) && requestRender(); }
  CH.proc = p; CH.status = tr('esperando el inicio de sesión en el navegador', 'waiting for sign-in in the browser');
  CH.msgs.push({ role: 'tool', text: tr('Abriendo el navegador para iniciar sesión… (Esc cancela)', 'Opening the browser to sign in… (Esc cancels)') });
  requestRender();
  const onOut = d => {
    if (shown) return;
    buf = (buf + d).slice(-8000);
    const m = buf.match(/https:\/\/[^\s"'<>)\]]+/);
    if (!m) return;
    shown = true;
    openUrl(m[0]);
    CH.msgs.push({ role: 'tip', priv: true, text: tr('Si tu navegador no se abrió, abre este enlace: ', 'If your browser did not open, open this link: ') + m[0] });
    requestRender();
  };
  p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
  p.stdout.on('data', onOut); p.stderr.on('data', onOut);
  p.on('error', e => { if (CH.proc === p) { CH.proc = null; CH.status = ''; CH.msgs.push({ role: 'error', text: tr('No pude iniciar el inicio de sesión: ', 'Could not start sign-in: ') + e.message }); requestRender(); } });
  p.on('close', code => {
    if (CH.proc !== p) return; // cancelado con Esc: ya se avisó
    CH.proc = null; CH.status = '';
    if (code === 0) { rcReset(); showAccount(); }
    else CH.msgs.push({ role: 'error', text: tr('No se completó el inicio de sesión · tu cuenta anterior sigue igual', 'Sign-in was not completed · your previous account is unchanged') });
    requestRender();
  });
}
// Abre una URL en el navegador predeterminado sin pasar por la terminal ni por un shell
function openUrl(url) {
  if (!/^https:\/\/[^\s"'<>]+$/.test(url) || SNAPSHOT) return; // las pruebas no abren navegadores
  try {
    const p = IS_WIN ? spawn(path.join(process.env.SystemRoot || 'C:\\Windows', 'explorer.exe'), [url], { windowsHide: true, stdio: 'ignore' })
      : spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore' });
    p.on('error', () => {}); p.unref();
  } catch {}
}
const SPIN = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
function chatPush(role, text) {
  const last = CH.msgs[CH.msgs.length - 1];
  if (role === 'assistant' && last && last.role === 'assistant') last.text += text;
  else CH.msgs.push({ role, text });
}
function toolSummary(c) {
  const i = c.input || {};
  let arg = i.file_path ? path.relative(S.root, i.file_path) : (i.command || i.pattern || i.url || i.query || i.description || '');
  return `${c.name} ${String(arg).replace(/\s+/g, ' ')}`.slice(0, 300);
}
// Opcional (solo Windows): pasar los límites de uso, como JSON por stdin, a un programa tuyo
// (por ejemplo, las luces de un teclado). En ~/.cli-claude.json, como lista y sin shell:
//   "limitsCommand": ["py", "C:\\ruta\\mi_script.py", "limites"]
function sendLimits(w) {
  if (!IS_WIN) return;
  const cmd = loadConfig().limitsCommand;
  if (!Array.isArray(cmd) || !cmd.length || !cmd.every(x => typeof x === 'string')) return;
  try {
    const p = spawn(which(String(cmd[0])), cmd.slice(1), { windowsHide: true, stdio: ['pipe', 'ignore', 'ignore'] });
    p.on('error', () => {}); p.stdin.on('error', () => {}); // si falla, el IDE ni se entera
    p.stdin.end(JSON.stringify(w));
    p.unref();
  } catch {}
}
function onClaudeEvent(e) {
  if (e.session_id) CH.session = e.session_id;
  // /compact o autocompactado: Claude Code avisa con un evento de sistema "compact_boundary" (o similar)
  if (e.type === 'system' && /compact/i.test(e.subtype || '') && !CH.compactSeen) {
    const m = e.compact_metadata || {};
    if (m.post_tokens) TOK.ctx = m.post_tokens;
    const auto = m.trigger === 'auto' || m.trigger === 'automatic' || !CH.compactingManual;
    const info = m.pre_tokens ? ` ${fmtK(m.pre_tokens)} → ${fmtK(m.post_tokens || 0)} tokens.` : '';
    CH.msgs.push({ role: 'tool', text: tr(`Conversación ${auto ? 'autocompactada' : 'resumida'}.${info} Claude conserva lo importante.`, `Conversation ${auto ? 'auto-compacted' : 'summarized'}.${info} Claude keeps what matters.`) });
    CH.compactSeen = true; // un solo aviso por turno aunque lleguen varios eventos
    TOK.tipsShown.delete('ctx70'); TOK.tipsShown.delete('ctx150');
  }
  if (e.type === 'rate_limit_event' && e.rate_limit_info) {
    const w = e.rate_limit_info.unifiedWindows || {};
    if (w.five_hour) LIM.five = w.five_hour;
    if (w.seven_day) LIM.week = w.seven_day;
    sendLimits(w);
  }
  if (e.type === 'stream_event' && e.event) { // tokens en vivo (también de subagentes)
    const ev = e.event;
    if (ev.type === 'message_start') TURN.base = TURN.out;
    else if (ev.type === 'content_block_delta' && ev.delta) TURN.est += ((ev.delta.text || ev.delta.thinking || ev.delta.partial_json || '').length) / 4;
    else if (ev.type === 'message_delta' && ev.usage) { TURN.out = TURN.base + (ev.usage.output_tokens || 0); TURN.est = 0; }
  }
  if (e.parent_tool_use_id) return;
  if (e.type === 'stream_event') {
    const ev = e.event;
    if (ev.type === 'content_block_delta' && ev.delta && ev.delta.type === 'text_delta') { chatPush('assistant', ev.delta.text); CH.status = 'escribiendo'; }
    else if (ev.type === 'content_block_start' && ev.content_block && ev.content_block.type === 'tool_use') CH.status = 'usando ' + ev.content_block.name;
    else if (ev.type === 'content_block_start' && ev.content_block && ev.content_block.type === 'thinking') CH.status = 'pensando';
  } else if (e.type === 'assistant' && e.message) {
    const u = e.message.usage;
    if (u) TOK.ctx = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
    for (const c of e.message.content || []) if (c.type === 'tool_use') {
      TOK.usedTools = true;
      CH.msgs.push({ role: 'tool', text: toolSummary(c) });
      const toolMsg = CH.msgs[CH.msgs.length - 1];
      const fp = c.input && (c.input.file_path || c.input.path);
      if (fp && /^(Write|Edit|MultiEdit|NotebookEdit|Read)$/.test(c.name)) followProject(path.resolve(S.home, fp), c.name === 'Write');
      if (fp && CH.curCp && /^(Write|Edit|MultiEdit|NotebookEdit)$/.test(c.name)) {
        const abs = path.resolve(S.home, fp);
        if (!(abs in CH.curCp)) { try { CH.curCp[abs] = fs.existsSync(abs) ? fs.readFileSync(abs) : null; } catch {} }
        if (!(abs in CH.turnStart)) CH.turnStart[abs] = CH.curCp[abs];
      }
      if (fp && /^(Write|Edit|MultiEdit)$/.test(c.name)) {
        const i = c.input;
        const snippet = i.new_string || (i.edits && i.edits[0] && i.edits[0].new_string) || '';
        const abs = path.resolve(S.home, fp);
        let before = null; // contenido justo antes de ESTA edición, para contar sus +/−
        try { before = fs.existsSync(abs) ? fs.readFileSync(abs) : null; } catch {}
        CH.pending[c.id] = { p: abs, snippet, msg: toolMsg, before };
      }
    }
  } else if (e.type === 'user' && e.message && Array.isArray(e.message.content)) {
    for (const c of e.message.content) {
      const pend = c.type === 'tool_result' && CH.pending[c.tool_use_id];
      if (!pend) continue;
      delete CH.pending[c.tool_use_id];
      reloadFromDisk();
      if (!c.is_error) {
        showInEditor(pend.p, pend.snippet);
        const d = markChanges(pend.p, pend.before);
        if (d && pend.msg) { pend.msg.add = d.add; pend.msg.del = d.del; }
      }
    }
  } else if (e.type === 'result') {
    CH.gotResult = true;
    onUsage(e);
    if (e.is_error) CH.msgs.push({ role: 'error', text: String(e.result || 'Error') });
    const den = (e.permission_denials || []).map(d => d.tool_name);
    if (den.length) CH.msgs.push({ role: 'error', text: `Sin permiso para: ${[...new Set(den)].join(', ')} · escribe /permisos para dejarme ejecutar comandos` });
  }
}
// ─────────────── /movil: el mismo chat desde el celular ───────────────
// Servidor HTTP chico dentro de este mismo proceso; solo se enciende al escribir /movil.
//   /movil        → red local (misma WiFi)
//   /movil fuera  → cualquier lugar, por un túnel cifrado de Cloudflare (escucha solo en 127.0.0.1)
// Se entra con una clave de un solo uso que vence en 5 minutos y se anula tras 5 intentos fallidos.
// Desde el celular no se corren comandos con /.
const MOVIL = { server: null, outside: false, tunnel: null, url: '', code: null, codeExp: 0, fails: 0, sessions: new Map(), retried: false };
const MOVIL_IDLE = 12 * 60 * 60 * 1000; // una sesión sin usarse 12 h se cierra
const MOVIL_PAGE = String.raw`<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
<title>CLI Claude</title>
<style>
:root{/*VARS*/}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--bg);color:var(--fg);font:14px/1.5 ui-monospace,"Cascadia Code",Consolas,Menlo,monospace}
body{display:flex;flex-direction:column;height:100dvh}
[hidden]{display:none!important}
header{display:flex;justify-content:space-between;gap:8px;padding:10px 12px;background:var(--bar);white-space:nowrap}
header b{color:var(--accent)} header span{color:var(--dim);overflow:hidden;text-overflow:ellipsis}
#app{flex:1;display:flex;flex-direction:column;min-height:0}
#log{flex:1;overflow:auto;padding:8px 12px;background:var(--panel)}
#log div{white-space:pre-wrap;overflow-wrap:anywhere}
.head{margin-top:14px;font-weight:700;color:var(--accent)}
.body{padding-left:2ch}
.ai{color:var(--fg2)} .code,code{color:var(--str);font:inherit} .h{color:var(--accent);font-weight:700} b{color:var(--hi)}
.scroll{overflow-x:auto;margin:6px 0}
table{border-collapse:collapse;white-space:normal} td,th{border:1px solid var(--border);padding:3px 8px;text-align:left;vertical-align:top;color:var(--fg2)} th{color:var(--accent)}
.cp{display:block;border:0;background:none;color:var(--dim);padding:4px 0 4px 2ch;font-size:12px}
#use{padding:0 12px 6px;background:var(--bar);color:var(--dim);font-size:12px}
.mark{display:flex;gap:1ch;margin-top:4px}
.mark i{font-style:normal;color:var(--accent);flex:none}
.tool{color:var(--dim)} .tip,.error{color:var(--fg2)} .error i{color:var(--key)}
.add{color:var(--str);font-weight:700} .del{color:var(--key);font-weight:700}
#busy{padding:4px 12px;background:var(--panel);color:var(--accent);font-weight:700}
#prev{display:flex;gap:10px;align-items:center;padding:8px 12px;background:var(--bar)}
#prev img{height:56px;border-radius:4px}
footer{background:var(--bar);padding:8px 8px calc(8px + env(safe-area-inset-bottom))}
.in{display:flex;gap:8px;align-items:flex-end}
.in s{text-decoration:none;color:var(--accent);font-weight:700;padding:10px 0 10px 4px}
textarea{flex:1;resize:none;border:1px solid var(--border);border-radius:6px;padding:9px;background:var(--bg);color:var(--fg);font:16px ui-monospace,Consolas,monospace;height:44px;max-height:120px}
button{border:1px solid var(--border);border-radius:6px;padding:9px 12px;background:var(--panel);color:var(--fg);font:inherit}
button.go{border-color:var(--accent);color:var(--accent);font-weight:700;height:44px}
.tools{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
#login{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px;text-align:center}
#login p{margin:0;color:var(--dim)}
#code{font:28px ui-monospace,Consolas,monospace;letter-spacing:6px;width:240px;text-align:center;padding:10px;border-radius:6px;border:1px solid var(--border);background:var(--panel);color:var(--fg);text-transform:uppercase}
#err{color:var(--key);min-height:20px}
</style></head>
<body>
<header><b>◆ CLI Claude</b><span id="st"></span></header>
<div id="use" hidden></div>
<div id="login" hidden><p id="lp"></p><input id="code" maxlength="8" autocomplete="one-time-code" autocapitalize="characters" autocorrect="off" spellcheck="false"><button class="go" id="enter"></button><div id="err"></div></div>
<div id="app" hidden>
<div id="log"></div>
<div id="busy" hidden></div>
<div id="prev" hidden><img id="thumb" alt=""><button id="drop">✕</button></div>
<footer>
<div class="in"><s>❯</s><textarea id="t" rows="1"></textarea><button class="go" id="send">⏎</button></div>
<div class="tools"><button id="cam"></button><button id="gal"></button><button id="run" hidden></button><button id="stop" hidden></button></div>
</footer>
<input type="file" id="fcam" accept="image/*" capture="environment" hidden><input type="file" id="fgal" accept="image/*" hidden>
</div>
<script>
var L=__L__;
var $=function(i){return document.getElementById(i)};
var ver='',photo='',sending=false,tick=0;
var TICK=String.fromCharCode(96),INL=new RegExp('(\\*\\*[^*]+\\*\\*|'+TICK+'[^'+TICK+']+'+TICK+')');
function inline(d,text){text.split(INL).forEach(function(p){if(!p)return;var e;
  if(p.length>4&&p.slice(0,2)==='**'&&p.slice(-2)==='**'){e=document.createElement('b');e.textContent=p.slice(2,-2).split(TICK).join('')}
  else if(p.length>2&&p.charAt(0)===TICK&&p.slice(-1)===TICK){e=document.createElement('code');e.textContent=p.slice(1,-1)}
  else e=document.createTextNode(p);
  d.appendChild(e)})}
function copy(text,b,label){var t=document.createElement('textarea');t.value=text;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();t.setSelectionRange(0,text.length);
  var ok=false;try{ok=document.execCommand('copy')}catch(e){}t.remove();b.textContent=ok?'✓ '+L.copied:'✗ '+L.fail2;setTimeout(function(){b.textContent='⧉ '+label},1500)}
function cp(parent,label,text){var b=document.createElement('button');b.className='cp';b.textContent='⧉ '+label;b.onclick=function(){copy(text,b,label)};parent.appendChild(b)}
function plain(s){return s.split('**').join('').split(TICK).join('')}
function table(box,lines){
  cp(box,L.copytable,lines.filter(function(l,i){return i!==1}).map(function(l){return l.trim().replace(/^\||\|$/g,'').split('|').map(function(c){return plain(c.trim())}).join('\t')}).join('\n'));var wrap=el(box,'scroll'),t=document.createElement('table');wrap.appendChild(t);
  lines.forEach(function(l,i){if(i===1)return;var tr=t.insertRow();l.trim().replace(/^\||\|$/g,'').split('|').forEach(function(c){var x=document.createElement(i?'td':'th');inline(x,c.trim());tr.appendChild(x)})})}
$('lp').textContent=L.ask;$('enter').textContent=L.enter;$('t').placeholder=L.write;
$('cam').textContent='◉ '+L.cam;$('gal').textContent='▣ '+L.gal;$('stop').textContent='■ '+L.stop;$('run').textContent='▶ '+L.run;
function api(p,b){return fetch(p,{method:b?'POST':'GET',credentials:'same-origin',headers:b?{'Content-Type':'application/json'}:{},body:b?JSON.stringify(b):null}).then(function(r){return r.json().catch(function(){return {}}).then(function(j){return {ok:r.ok,status:r.status,j:j}})})}
function el(parent,cls,text){var d=document.createElement('div');d.className=cls;if(text!==undefined)d.textContent=text;parent.appendChild(d);return d}
function mark(log,cls,sym,text){var d=el(log,'mark '+cls);var i=document.createElement('i');i.textContent=sym;d.appendChild(i);var s=document.createElement('span');s.textContent=text;d.appendChild(s);return s}
function assistant(log,text){var fence=TICK+TICK+TICK,code=false,box=el(log,'body'),src=text.replace(/^\n+/,'').split('\n');
  for(var i=0;i<src.length;i++){var raw=src[i];
    if(raw.trim().indexOf(fence)===0){code=!code;if(!code){el(box,'tool','────────');continue}
      var z=i+1;while(z<src.length&&src[z].trim().indexOf(fence)!==0)z++;cp(box,L.copycode,src.slice(i+1,z).join('\n'));continue}
    if(code){el(box,'code',raw||' ');continue}
    if(/^\s*\|/.test(raw)&&/^[\s|:-]*-[\s|:-]*$/.test(src[i+1]||'')){var j=i;while(j<src.length&&/^\s*\|/.test(src[j]))j++;table(box,src.slice(i,j));i=j-1;continue}
    var head=/^#+\s/.test(raw);
    var d=el(box,head?'h':'ai');inline(d,head?raw.replace(/^#+\s/,''):raw.replace(/^(\s*)[-*]\s+/,'$1• ')||' ')}}
function draw(msgs){var log=$('log'),bottom=log.scrollHeight-log.scrollTop-log.clientHeight<60,prev='';log.textContent='';
  msgs.forEach(function(m){
    if(m.role==='user'){el(log,'head',L.you);el(log,'body',m.text);cp(log,L.copy,m.text)}
    else if(m.role==='assistant'){if(prev!=='assistant')el(log,'head','◆ Claude');assistant(log,m.text);cp(log,L.copy,m.text)}
    else if(m.role==='plan'){el(log,'head','◇ '+L.plan);el(log,'body ai',m.text);cp(log,L.copy,m.text)}
    else if(m.role==='tool'){var s=mark(log,'tool','›',m.text);if(m.add!==undefined){[['add','  +'+m.add],['del',' −'+m.del]].forEach(function(x){var b=document.createElement('span');b.className=x[0];b.textContent=x[1];s.appendChild(b)})}}
    else mark(log,m.role,m.role==='error'?'✗':'✦',m.text);
    if(m.role==='user'||m.role==='assistant'||m.role==='plan')prev=m.role});
  if(bottom)log.scrollTop=log.scrollHeight}
function show(app){$('app').hidden=!app;$('login').hidden=app}
function poll(){return api('/api/state?v='+ver).then(function(r){
  if(r.status===401){show(false);$('st').textContent='';ver='';return}
  if(!r.ok)return;
  show(true);var s=r.j;
  $('st').textContent=s.project+' · '+s.model+' · '+s.mode;
  if(s.msgs){ver=s.v;draw(s.msgs)}
  $('use').hidden=!s.usage;$('use').textContent=s.usage||'';
  $('busy').hidden=!s.busy;$('stop').hidden=!s.busy;$('run').hidden=!s.plan||s.busy;
  if(s.busy)$('busy').textContent='✻✶✽✢'.charAt(tick++%4)+' '+s.status+'… '+s.secs+'s';
}).catch(function(){$('st').textContent=L.offline})}
function loop(){poll().then(function(){setTimeout(loop,document.hidden?5000:1200)})}
$('enter').onclick=function(){api('/api/login',{code:$('code').value.trim().toUpperCase()}).then(function(r){if(r.ok){$('err').textContent='';$('code').value='';poll()}else $('err').textContent=r.j.error||'error'})};
$('code').onkeydown=function(e){if(e.key==='Enter')$('enter').onclick()};
function post(body,done){if(sending)return;sending=true;$('send').disabled=true;
  var end=function(){sending=false;$('send').disabled=false};
  api('/api/send',body).then(function(r){end();if(!r.ok)alert(r.j.error||L.fail);else{if(done)done();$('log').scrollTop=$('log').scrollHeight;poll()}},function(){end();alert(L.fail)})}
function clearPhoto(){photo='';$('prev').hidden=true;$('fcam').value='';$('fgal').value=''}
$('send').onclick=function(){var t=$('t').value.trim();if(!t&&!photo)return;var b={text:t};if(photo)b.image=photo.split(',')[1];post(b,function(){$('t').value='';clearPhoto()})};
$('run').onclick=function(){post({run:true})};
$('stop').onclick=function(){api('/api/stop',{}).then(poll)};
$('drop').onclick=clearPhoto;
$('cam').onclick=function(){$('fcam').click()};$('gal').onclick=function(){$('fgal').click()};
function pick(){var f=this.files[0];if(!f)return;var url=URL.createObjectURL(f),img=new Image();
  img.onload=function(){var k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');
    c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    photo=c.toDataURL('image/jpeg',0.8);$('thumb').src=photo;$('prev').hidden=false;URL.revokeObjectURL(url)};
  img.onerror=function(){URL.revokeObjectURL(url);alert(L.fail)};img.src=url}
$('fcam').onchange=pick;$('fgal').onchange=pick;
loop();
</script></body></html>`;
function movilPage() { // colores del tema actual y textos en el idioma del IDE
  const vars = ['bg', 'panel', 'bar', 'fg', 'fg2', 'hi', 'dim', 'accent', 'str', 'key', 'border'].map(k => `--${k}:rgb(${C[k].join(',')})`).join(';');
  const L = {
    ask: tr('Escribe la clave que muestra CLI Claude en tu computadora (vence en 5 minutos).', 'Type the code shown by CLI Claude on your computer (expires in 5 minutes).'),
    enter: tr('Entrar', 'Enter'), write: tr('Escribe a Claude…', 'Message Claude…'), cam: tr('foto', 'photo'), gal: tr('galería', 'gallery'),
    stop: tr('parar', 'stop'), run: tr('ejecutar plan', 'run plan'), you: tr('Tú', 'You'), plan: tr('Plan de Opus', "Opus' plan"),
    offline: tr('sin conexión', 'offline'), copy: tr('copiar', 'copy'), copycode: tr('copiar código', 'copy code'), copytable: tr('copiar tabla', 'copy table'), copied: tr('copiado', 'copied'), fail2: tr('no se pudo', 'failed'), fail: tr('No se pudo enviar', 'Could not send'),
  };
  return MOVIL_PAGE.replace('/*VARS*/', () => vars).replace('__L__', () => JSON.stringify(L).replace(/</g, '\\u003c'));
}
function movilIPs() {
  const out = [];
  for (const list of Object.values(require('os').networkInterfaces())) for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.push(i.address);
  return out;
}
function movilState(seen) {
  const msgs = CH.msgs.filter(m => !m.priv && /^(user|assistant|tool|error|tip|plan)$/.test(m.role)).slice(-80)
    .map(m => ({ role: m.role, text: String(m.text || ''), add: m.add, del: m.del }));
  const v = require('crypto').createHash('sha1').update(JSON.stringify(msgs)).digest('hex').slice(0, 16);
  const usage = [['5h', LIM.five], [tr('semana', 'week'), LIM.week]].filter(x => x[1]).map(([l, w]) => `${l} ${Math.round((w.utilization || 0) * 100)}% ${resetAt(w)}`.trim()).join('  ·  ');
  return { v, usage, msgs: v === seen ? undefined : msgs, // si no cambió nada no se vuelve a mandar (ahorra datos)
    busy: !!CH.proc, status: CH.status || TURN.word, secs: CH.proc ? Math.floor((Date.now() - TURN.start) / 1000) : 0, plan: !!ORCH.pending,
    model: ORCH.on ? tr('orquestado', 'orchestrated') : modelName(), mode: (MODES.find(m => m.id === CH.mode) || MODES[0]).name, project: path.basename(S.root) || S.root };
}
function movilBody(req, reply, max, cb) {
  if (!/^application\/json/i.test(req.headers['content-type'] || '')) return reply(415, { error: 'JSON' });
  const parts = [];
  let size = 0, over = false;
  req.on('data', c => { size += c.length; if (size > max) { if (!over) { over = true; reply(413, { error: tr('Demasiado grande', 'Too large') }); req.destroy(); } } else parts.push(c); });
  req.on('end', () => {
    if (over) return;
    let j = {};
    try { j = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}') || {}; } catch {}
    try { cb(j); } catch (e) { reply(500, { error: e.message }); }
  });
}
function movilHandle(req, res) {
  const crypto = require('crypto');
  const reply = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(obj)); };
  const [url, query = ''] = req.url.split('?');
  if (req.method === 'GET' && url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src data: blob:; base-uri 'none'; frame-ancestors 'none'" });
    return res.end(movilPage());
  }
  if (req.method === 'POST' && url === '/api/login') return movilBody(req, reply, 4096, body => {
    const code = Buffer.from(String(body.code || '').toUpperCase()), want = Buffer.from(MOVIL.code || '');
    const good = want.length > 0 && Date.now() < MOVIL.codeExp && code.length === want.length && crypto.timingSafeEqual(code, want);
    if (!good) {
      if (MOVIL.code && ++MOVIL.fails >= 5) { MOVIL.code = null; CH.msgs.push({ role: 'tip', priv: true, text: tr('5 claves equivocadas desde el celular: la clave se anuló. Escribe /movil para otra.', '5 wrong codes from the phone: the code was cancelled. Type /movil for a new one.') }); requestRender(); }
      return reply(401, { error: tr('Clave incorrecta o vencida. Escribe /movil en la computadora para una nueva.', 'Wrong or expired code. Type /movil on the computer for a new one.') });
    }
    const sid = crypto.randomBytes(32).toString('hex');
    MOVIL.sessions.set(sid, Date.now()); MOVIL.code = null;
    res.setHeader('Set-Cookie', 'cli_sid=' + sid + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400' + (MOVIL.outside ? '; Secure' : ''));
    CH.msgs.push({ role: 'tip', priv: true, text: tr('Un celular se conectó.', 'A phone connected.') }); requestRender();
    reply(200, { ok: true });
  });
  const sid = (/(?:^|;\s*)cli_sid=([a-f0-9]{64})/.exec(req.headers.cookie || '') || [])[1];
  if (!sid || !(Date.now() - MOVIL.sessions.get(sid) < MOVIL_IDLE)) return reply(401, { error: tr('Necesitas la clave que muestra CLI Claude', 'You need the code shown by CLI Claude') });
  MOVIL.sessions.set(sid, Date.now());
  if (req.method === 'GET' && url === '/api/state') return reply(200, movilState((/(?:^|&)v=([a-f0-9]+)/.exec(query) || [])[1]));
  if (req.method === 'POST' && url === '/api/send') return movilBody(req, reply, 9 * 1024 * 1024, body => {
    let text = String(body.text || '').trim();
    if (text.length > 8000) return reply(400, { error: tr('Mensaje demasiado largo', 'Message too long') });
    if (text.startsWith('/') && text !== '/cancelar') return reply(400, { error: tr('Los comandos con / se escriben en la computadora', 'Commands starting with / are typed on the computer') });
    if (MOVIL.outside && CH.mode === 'bypassPermissions') return reply(403, { error: tr('Por seguridad, desde fuera no se puede usar el modo Todo. Cambia de modo en la computadora.', 'For safety, All mode cannot be used from outside. Change the mode on the computer.') });
    const run = body.run === true && !!ORCH.pending;
    if (body.image) {
      const img = Buffer.from(String(body.image), 'base64');
      if (img.length > 6 * 1024 * 1024 || img[0] !== 0xff || img[1] !== 0xd8 || img[2] !== 0xff) return reply(400, { error: tr('La foto no es válida o es muy grande', 'The photo is invalid or too large') });
      const file = path.join(privDir(), `celular-${Date.now()}.jpg`);
      fs.writeFileSync(file, img, { mode: 0o600 });
      const tok = `[Imagen ${CH.imgN = (CH.imgN || 0) + 1}]`;
      CH.tokens[tok] = { img: file };
      text = (text + ' ' + tok).trim();
    }
    if (!text && !run) return reply(400, { error: tr('Mensaje vacío', 'Empty message') });
    const keep = CH.input; CH.input = text; sendChat(); CH.input = keep; requestRender();
    reply(200, { ok: true });
  });
  if (req.method === 'POST' && url === '/api/stop') { cancelChat(); requestRender(); return reply(200, { ok: true }); }
  reply(404, { error: 'No existe' });
}
function movilShow() {
  const port = MOVIL.server.address().port;
  const urls = MOVIL.outside ? MOVIL.url : movilIPs().map(ip => 'http://' + ip + ':' + port).join('  o  ') || tr('no encontré una red WiFi o LAN', 'no WiFi or LAN network found');
  CH.msgs.push({ role: 'tip', text: (MOVIL.outside ? tr('Abre en tu celular (desde cualquier red): ', 'Open on your phone (from any network): ') : tr('Desde tu celular (misma WiFi) abre: ', 'From your phone (same WiFi) open: ')) + urls });
  CH.msgs.push({ role: 'tip', priv: true, text: tr('Clave: ', 'Code: ') + MOVIL.code + tr(' (vence en 5 minutos y sirve una vez)', ' (expires in 5 minutes, single use)') }); // priv: no se manda al celular
  if (MOVIL.outside) CH.msgs.push({ role: 'tip', priv: true, text: tr('Queda accesible por internet (con clave) hasta que escribas /movil-off o cierres CLI Claude.', 'Reachable from the internet (with the code) until you type /movil-off or close CLI Claude.') });
  requestRender();
}
function movilTunnel(port) { // cloudflared abre una conexión de salida: no se abren puertos ni se expone tu IP
  const bin = process.env.CLI_CLAUDE_CLOUDFLARED || 'cloudflared';
  const args = ['tunnel', '--url', 'http://127.0.0.1:' + port, '--no-autoupdate'];
  const p = bin.endsWith('.js') ? spawn(process.execPath, [bin, ...args], { windowsHide: true }) : spawn(which(bin), args, { windowsHide: true });
  MOVIL.tunnel = p;
  let out = '';
  const fail = msg => { if (MOVIL.tunnel !== p) return; movilClose(); CH.msgs.push({ role: 'error', text: msg }); requestRender(); };
  const timer = setTimeout(() => fail(tr('El túnel no respondió en 40 segundos. Puede que tu red lo bloquee.', 'The tunnel did not answer in 40 seconds. Your network may be blocking it.')), 40000);
  timer.unref();
  const read = d => {
    if (MOVIL.url) return;
    out = (out + d).slice(-4000);
    const m = out.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/);
    if (m && MOVIL.tunnel === p) { clearTimeout(timer); MOVIL.url = m[0]; MOVIL.codeExp = Date.now() + 5 * 60 * 1000; movilShow(); }
  };
  p.stdout.on('data', read); p.stderr.on('data', read);
  p.on('error', e => { clearTimeout(timer); fail(e.code === 'ENOENT'
    ? tr('Falta cloudflared (gratis, de Cloudflare). Instálalo con:  winget install --id Cloudflare.cloudflared  y abre CLI Claude de nuevo.', 'cloudflared is missing (free, by Cloudflare). Install it with:  winget install --id Cloudflare.cloudflared  and reopen CLI Claude.')
    : tr('No pude abrir el túnel: ', 'Could not open the tunnel: ') + e.message); });
  p.on('close', code => { clearTimeout(timer); fail(tr('El túnel se cerró', 'The tunnel closed') + (MOVIL.url ? '' : ` (${code}) ${out.trim().split('\n').pop().slice(-200)}`)); });
}
function movilStart(arg) {
  if (loadConfig().empresa === true) return flash(tr('Modo empresa: el acceso desde el celular está desactivado', 'Company mode: phone access is disabled'));
  const outside = /^(fuera|tunel|túnel|internet|outside|tunnel)$/i.test(arg || '');
  if (MOVIL.server && MOVIL.outside !== outside) movilClose(); // cambiar de modo cierra las sesiones anteriores
  MOVIL.outside = outside;
  // fuera de casa la clave es más larga (8 letras y números, sin los que se confunden)
  const rnd = require('crypto').randomInt, abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const test = process.env.CLI_CLAUDE_MOVIL_CODE || ''; // solo para las pruebas automáticas
  MOVIL.code = /^[A-Z0-9]{6,8}$/.test(test) ? test : outside ? Array.from({ length: 8 }, () => abc[rnd(abc.length)]).join('') : String(rnd(100000, 1000000));
  MOVIL.codeExp = Date.now() + 5 * 60 * 1000;
  MOVIL.fails = 0;
  if (MOVIL.server) {
    if (MOVIL.server.listening && (!outside || MOVIL.url)) return movilShow();
    return flash(tr('Abriendo el acceso…', 'Opening access…'));
  }
  const host = outside ? '127.0.0.1' : '0.0.0.0';
  const want = /^\d+$/.test(process.env.CLI_CLAUDE_MOVIL_PORT || '') ? +process.env.CLI_CLAUDE_MOVIL_PORT : outside ? 0 : 8765;
  const server = MOVIL.server = require('http').createServer(movilHandle);
  MOVIL.retried = false;
  server.once('listening', () => {
    if (!outside) return movilShow();
    CH.msgs.push({ role: 'tool', text: tr('Abriendo el túnel cifrado…', 'Opening the encrypted tunnel…') }); requestRender();
    movilTunnel(server.address().port);
  });
  server.on('error', e => {
    if (e.code === 'EADDRINUSE' && !MOVIL.retried) { MOVIL.retried = true; server.listen(0, host); return; } // puerto ocupado: otro libre
    movilClose(); flash(tr('✗ No pude abrir el acceso desde el celular: ', '✗ Could not open phone access: ') + e.message);
  });
  server.listen(want, host);
}
function movilClose() {
  const t = MOVIL.tunnel, s = MOVIL.server;
  MOVIL.tunnel = null; MOVIL.server = null; MOVIL.url = ''; MOVIL.code = null; MOVIL.sessions.clear();
  if (t) try { t.kill(); } catch {}
  if (s) try { s.close(); if (s.closeAllConnections) s.closeAllConnections(); } catch {}
}
function movilStop() {
  movilClose();
  flash(tr('Acceso desde el celular apagado', 'Phone access turned off'));
}
// `claude -p` no pregunta si confías en la carpeta: sus hooks y servidores MCP se ejecutarían solos.
function folderRisk(dir) {
  if (path.resolve(dir) === path.resolve(require('os').homedir())) return null; // ahí viven tus ajustes de siempre
  const found = [];
  for (const rel of ['.claude/settings.json', '.claude/settings.local.json', '.mcp.json']) {
    let raw, j;
    try { raw = fs.readFileSync(path.join(dir, rel), 'utf8'); } catch { continue; }
    try { j = JSON.parse(raw.replace(/^\uFEFF/, '')) || {}; } catch { found.push([rel, raw]); continue; }
    const keys = rel === '.mcp.json' ? ['mcpServers'] : ['hooks', 'env', 'apiKeyHelper', 'awsAuthRefresh', 'awsCredentialExport', 'otelHeadersHelper', 'statusLine', 'enableAllProjectMcpServers', 'enabledMcpjsonServers'];
    const risky = keys.filter(k => j[k] && (typeof j[k] !== 'object' || Object.keys(j[k]).length)).map(k => [k, j[k]]);
    const perm = j.permissions || {};
    if (perm.defaultMode) risky.push(['permissions.defaultMode', perm.defaultMode]);
    // en settings.local.json los permisos los va guardando Claude cada vez que dices "permitir siempre"
    if (rel === '.claude/settings.json' && perm.allow && perm.allow.length) risky.push(['permissions.allow', perm.allow]);
    if (risky.length) found.push([rel, risky]);
  }
  if (!found.length) return null;
  return {
    hash: require('crypto').createHash('sha256').update(JSON.stringify(found)).digest('hex'),
    what: found.map(([rel, r]) => rel + (Array.isArray(r) ? ' (' + r.map(x => x[0]).join(', ') + ')' : '')).join(' · '),
  };
}
function trustedFolder() {
  const risk = folderRisk(S.home);
  if (!risk || (loadConfig().trusted || {})[path.resolve(S.home)] === risk.hash) return true;
  CH.msgs.push({ role: 'error', text: tr('No envié nada: esta carpeta trae ajustes que ejecutan cosas solas: ', 'Nothing was sent: this folder has settings that run things on their own: ') + risk.what
    + tr('. Revisa esos archivos y, si confías en ellos, escribe /confiar.', '. Check those files and, if you trust them, type /confiar.') });
  requestRender();
  return false;
}
function trustFolder() {
  const risk = folderRisk(S.home);
  if (!risk) return flash(tr('Esta carpeta no necesita confirmación', 'This folder needs no confirmation'));
  saveConfig({ trusted: { ...loadConfig().trusted, [path.resolve(S.home)]: risk.hash } });
  flash(tr('✓ Carpeta marcada como de confianza · vuelve a enviar tu mensaje', '✓ Folder marked as trusted · send your message again'));
}
function sendChat() {
  const text = CH.input.trim();
  if (ORCH.pending && !CH.proc) { // hay un plan de Opus esperando: Enter lo ejecuta, texto = ajustes
    const P = ORCH.pending; CH.input = '';
    if (/^\/(cancelar|cancel)$/i.test(text)) { ORCH.pending = null; return flash('Plan descartado'); }
    if (text) CH.msgs.push({ role: 'user', text });
    return execPlan(P, text);
  }
  if (!text) return;
  if (CH.proc) { // Claude está ocupado: el mensaje espera su turno
    CH.queue.push(text); CH.input = '';
    return flash(tr(`En cola (${CH.queue.length}) · se envía cuando Claude termine`, `In queue (${CH.queue.length}) · sent when Claude finishes`));
  }
  CH.input = ''; CH.scroll = 0;
  if (text.startsWith('/')) {
    const cmd = text.split(/\s+/)[0].toLowerCase(), arg = text.slice(cmd.length).trim();
    switch (cmd) {
      case '/nuevo': case '/clear': CH.msgs = []; CH.session = null; return flash(tr('Conversación nueva', 'New conversation'));
      case '/permisos': case '/modo':
        return openPicker(tr('Modo de trabajo', 'Work mode'), MODES.map(m => ({ title: (m.id === CH.mode ? '● ' : '  ') + m.name, sub: m.desc, m })),
          x => { CH.mode = x.m.id; saveConfig({ mode: CH.mode }); S.picker = null; flash(`Modo ${x.m.name}: ${x.m.desc}`); });
      case '/modelo': case '/model':
        if (arg) {
          if (!SAFE_ID.test(arg)) return flash(tr('✗ Nombre de modelo no válido', '✗ Invalid model name'));
          CH.model = arg; saveConfig({ model: arg }); return flash(`Modelo: ${arg}`);
        }
        return openPicker(tr('Elegir modelo', 'Choose model'), MODELS.map(([id, name, desc, en, endesc]) => ({
          title: (CH.model === id ? '● ' : '  ') + tr(name, en), sub: tr(desc, endesc), id,
        })), x => { CH.model = x.id; saveConfig({ model: x.id }); S.picker = null; flash(`✓ Modelo: ${modelName()}`); });
      case '/add-dir': {
        if (!arg) return flash('Uso: /add-dir E:\\');
        CH.dirs.push(path.resolve(S.root, arg)); return flash(`✓ Ahora puedo trabajar en ${path.resolve(S.root, arg)}`);
      }
      case '/proyecto': {
        const p = path.resolve(S.root, arg || '.');
        if (!fs.existsSync(p) || !fs.statSync(p).isDirectory()) return flash('✗ Esa carpeta no existe');
        return setRoot(p, true);
      }
      case '/volver': return goBack();
      case '/version': case '/versión': {
        let disk = '';
        try { disk = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'package.json'), 'utf8')).version; } catch {}
        if (disk && disk !== VERSION) return restartInPlace(`✓ Cargada la v${disk} (tenías abierta la v${VERSION})`);
        CH.msgs.push({ role: 'tool', text: `CLI Claude v${VERSION} · es la versión que tienes instalada` });
        return checkUpdate(true);
      }
      case '/actualizar': case '/update': return UPD.available || diskVersion() !== VERSION ? doUpdate() : (checkUpdate(false), undefined);
      case '/resume': case '/continuar': return openResume();
      case '/tema': case '/theme': return openThemes();
      case '/imagen': case '/image': return pasteImage();
      case '/revisar': return openReview();
      case '/aceptar': { const n = REVIEW.size; for (const p of [...REVIEW.keys()]) acceptChange(p); return flash(`✓ Aceptados los cambios en ${n} archivo(s)`); }
      case '/rechazar': { const n = REVIEW.size; for (const p of [...REVIEW.keys()]) rejectChange(p); return flash(`↺ Rechazados los cambios en ${n} archivo(s)`); }
      case '/buscar': return arg ? searchProject(arg) : ask('Buscar en el proyecto: ', S.search, v => { S.search = v; searchProject(v); });
      case '/copiar': return copyLastCode();
      case '/create-theme': case '/crear-tema': return createTheme(arg);
      case '/rewind': case '/regresar': return openRewind();
      case '/confiar': case '/trust': return trustFolder();
      case '/remote-control': case '/remoto': case '/rc': return startRemote(arg);
      case '/remote-off': case '/remoto-off': return stopRemote();
      case '/skills': return openSkills();
      case '/consejos': case '/tokens': return showTips();
      case '/rendimiento': case '/perf': return showPerf();
      case '/claude': return openFullClaude('');
      case '/cuenta': case '/account': case '/login': return openAccounts(arg);
      case '/logout': return openAccounts('salir');
      case '/orquestar': case '/orchestrate':
        if (arg) { CH.forceOrch = true; CH.input = arg; return sendChat(); } // forzar el orquestador para esta tarea
        ORCH.on = !ORCH.on; saveConfig({ orch: ORCH.on });
        return CH.msgs.push({ role: 'tip', text: ORCH.on
          ? 'Orquestador encendido. Preguntas cortas → Haiku; tareas chicas → Sonnet directo; tareas grandes → Haiku busca, Opus planea y Sonnet ejecuta. /orquestar otra vez para apagarlo.'
          : 'Orquestador apagado: todo va al modelo que elegiste con /modelo.' });
      case '/idioma': case '/language': case '/lang': {
        const pick = arg.toLowerCase();
        const apply = code => { LANG = code; saveConfig({ lang: code }); S.picker = null; flash(code === 'en' ? 'Language: English' : 'Idioma: español'); };
        if (pick === 'es' || pick === 'en') return apply(pick);
        return openPicker(tr('Idioma', 'Language'), [['es', 'Español', 'Interfaz en español'], ['en', 'English', 'Interface in English']]
          .map(([code, title, sub]) => ({ title: (LANG === code ? '● ' : '  ') + title, sub, code })), x => apply(x.code));
      }
      case '/movil': case '/celular': return movilStart(arg);
      case '/movil-off': return movilStop();
      case '/tutorial': case '/ayuda': S.tut = { page: 0, back: 'chat' }; S.focus = 'tut'; return;
      // Comandos que Claude Code sabe correr sin pantalla: se quedan dentro del IDE
      case '/compact':
        if (!CH.session) return flash(tr('Todavía no hay conversación que resumir', 'There is no conversation to summarize yet'));
        break;
      case '/init': case '/review': case '/security-review': case '/pr-comments':
        break;
      default:
        if (!(S.skillNames && S.skillNames.has(cmd.slice(1)))) return openFullClaude(text);
        // es una skill: se manda a Claude como mensaje normal
    }
  }
  if (!trustedFolder()) { CH.input = text; return; }
  for (const x of S.bufs) x.marks = null;
  CH.turnStart = {}; TOK.lastPromptLen = text.length; TOK.usedTools = false;
  // adjuntos: etiquetas [Imagen N] / [archivo:líneas], rutas de imágenes arrastradas y menciones @archivo
  const { found, rest } = takeImagePaths(text);
  const toks = Object.keys(CH.tokens).filter(t => text.includes(t));
  const imgs = [...new Set([...toks.filter(t => CH.tokens[t].img).map(t => CH.tokens[t].img), ...found])];
  const codes = toks.filter(t => CH.tokens[t].code !== undefined).map(t => {
    const c = CH.tokens[t];
    return `${t} es este código de "${c.file}" (líneas ${c.from}-${c.to}):\n\`\`\`\n${c.code}\n\`\`\``;
  });
  const mentions = [...new Set([...text.matchAll(/(?:^|\s)@([^\s@]+)/g)].map(m => path.resolve(S.root, m[1])).filter(p => fs.existsSync(p)))];
  CH.lastText = text;
  const body = rest || (imgs.length ? 'Mira la imagen adjunta.' : text);
  CH.msgs.push({ role: 'user', text: body });
  S.start = null; // ya empezó una conversación: el inicio deja de mostrar las sesiones
  const b = buf();
  const ctx = `[IDE: proyecto abierto en el explorador "${S.root}"` + (b ? `, archivo abierto "${b.path}", cursor en la línea ${b.cy + 1}${b.dirty ? ', con cambios sin guardar' : ''}` : '') + ']\n'
    + (imgs.length ? `[El usuario adjuntó ${imgs.length} imagen(es). Ábrelas con la herramienta Read antes de responder: ${imgs.map(f => '"' + f + '"').join(', ')}]\n` : '')
    + (mentions.length ? `[Archivos que el usuario mencionó con @ (léelos si hace falta): ${mentions.map(f => '"' + f + '"').join(', ')}]\n` : '')
    + (codes.length ? codes.join('\n') + '\n' : '') + '\n';
  // Un comando (/compact, /init, una skill…) debe ir al inicio del mensaje para que Claude Code lo reconozca:
  // el contexto del IDE va después, no antes.
  const sent = body.startsWith('/') ? body + (body.startsWith('/compact') ? '' : '\n\n' + ctx.trim()) : ctx + body;
  const addDirs = [...new Set(imgs.map(f => path.dirname(f)))].filter(d => !isInside(d, S.home));
  let model = CH.model;
  if ((ORCH.on || CH.forceOrch) && !body.startsWith('/') && !RC.proc) { // el orquestador decide (sin gastar tokens) qué camino toma
    const r = CH.forceOrch ? { kind: 'grande' } : routeTask(body);
    CH.forceOrch = false;
    if (r.kind === 'grande') return orchestrate(body, ctx, addDirs);
    CH.msgs.push({ role: 'tool', text: r.kind === 'pregunta' ? tr('Pregunta corta → Haiku directo (lo más barato)', 'Short question → Haiku directly (the cheapest)') : tr('Tarea chica → Sonnet directo (sin orquestar, para ahorrar)', 'Small task → Sonnet directly (no orchestration, to save)') });
    model = r.model;
  }
  // con control remoto el contexto va después, para que en el celular se lea primero tu mensaje
  launchTurn(RC.proc && !body.startsWith('/') ? body + '\n\n' + ctx.trim() : sent, { model, addDirs, status: body.startsWith('/compact') ? tr('resumiendo la conversación', 'summarizing the conversation') : '' });
}
function launchTurn(sent, { model, addDirs = [], status = '' } = {}) {
  if (RC.proc) {
    if (CH.session === RC.session) return rcTurn(sent);
    rcReset(); CH.msgs.push({ role: 'tool', text: tr('Cambiaste de conversación: apagué el control remoto. Escribe /remote-control para encenderlo en esta.', 'You switched conversations: remote control was turned off. Type /remote-control to turn it on here.') });
  }
  const args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--permission-mode', CH.mode];
  for (const d of addDirs) args.push('--add-dir', quote(d));
  if (CH.session && SAFE_ID.test(CH.session)) args.push('--resume', CH.session);
  if (CH.session && CH.forkNext) args.push('--fork-session'); // la sesión está ocupada en otro lado: seguir en una copia
  CH.forkNext = false;
  if (model && SAFE_ID.test(model)) args.push('--model', model);
  for (const d of extraDirs()) args.push('--add-dir', quote(d));
  let p;
  // detached solo fuera de Windows (grupo de procesos propio para poder detenerlo entero).
  // En Windows, detached deja a claude sin consola y termina con código 1.
  try { p = claudeSpawn(args, { cwd: S.home, detached: !IS_WIN }); }
  catch (e) { return CH.msgs.push({ role: 'error', text: e.message }); }
  CH.proc = p; CH.status = status; CH.gotResult = false;
  CH.compactSeen = false; CH.compactingManual = !!status; // status solo viene de /compact
  Object.assign(TURN, { start: Date.now(), out: 0, base: 0, est: 0, word: WORDSL()[Math.floor(Math.random() * WORDSL().length)] });
  CH.curCp = CH.checkpoints[sent] = {};
  p.stdin.end(sent);
  p.stdout.setEncoding('utf8');
  let acc = '', err = '';
  p.stdout.on('data', d => {
    acc += d;
    let i;
    while ((i = acc.indexOf('\n')) >= 0) {
      const line = acc.slice(0, i); acc = acc.slice(i + 1);
      if (line.trim()) { try { onClaudeEvent(JSON.parse(line)); } catch {} }
    }
    requestRender();
  });
  p.stderr.on('data', d => { err += d; });
  p.on('error', e => { CH.msgs.push({ role: 'error', text: 'No pude iniciar claude: ' + e.message }); });
  p.on('close', code => {
    if (CH.proc !== p) return;
    CH.proc = null; CH.status = '';
    if (code && !CH.gotResult) CH.msgs.push({ role: 'error', text: err.trim().split('\n').slice(-3).join(' ') || `claude terminó con código ${code}` });
    // La conversación la tiene abierta otra sesión (p. ej. control remoto): reintentar en una copia, sin mostrar el error
    const last = CH.msgs[CH.msgs.length - 1];
    if (last && last.role === 'error' && /running in the background|already running/i.test(last.text) && !CH.retried) {
      CH.msgs.pop();
      const u = CH.msgs.map(m => m.role).lastIndexOf('user');
      if (u >= 0) CH.msgs.splice(u, 1);
      CH.msgs.push({ role: 'tool', text: tr('Esta conversación está abierta en el control remoto · sigo aquí en una copia con todo el historial', 'This conversation is open in remote control · I continue here in a copy with the full history') });
      CH.retried = true; CH.forkNext = true; CH.input = CH.lastText;
      setTimeout(() => { sendChat(); CH.retried = false; requestRender(); }, 50);
      return requestRender();
    }
    collectReview();
    if (Date.now() - TURN.start > 10000 && !SNAPSHOT) process.stdout.write('\x07'); // aviso: terminó una respuesta larga
    if (CH.queue.length) setTimeout(() => { if (!CH.proc && CH.queue.length) { CH.input = CH.queue.shift(); sendChat(); requestRender(); } }, 50);
    reloadFromDisk(); requestRender();
  });
}
function cancelChat() {
  const p = CH.proc;
  if (!p) return;
  if (p === RC.proc) { RC.stopping = true; CH.status = 'deteniendo'; rcControl('stop', { subtype: 'interrupt' }); return CH.msgs.push({ role: 'error', text: tr('Cancelado', 'Cancelled') }); }
  CH.proc = null; CH.status = '';
  // shell:true crea un proceso intermedio: hay que cerrar todo el grupo, no solo el shell
  try { IS_WIN ? spawnSync(path.join(SYS32, 'taskkill.exe'), ['/pid', String(p.pid), '/T', '/F']) : process.kill(-p.pid, 'SIGTERM'); } catch { try { p.kill(); } catch {} }
  CH.msgs.push({ role: 'error', text: 'Cancelado' });
  reloadFromDisk();
}
function reloadFromDisk() {
  for (const b of S.bufs) {
    if (b.dirty || !fs.existsSync(b.path)) continue;
    try {
      let t = fs.readFileSync(b.path, 'utf8');
      if (t.charCodeAt(0) === 0xfeff) t = t.slice(1);
      const lines = t.split(/\r?\n/);
      if (lines.join('\n') !== b.lines.join('\n')) { b.undo.push({ lines: b.lines, cx: b.cx, cy: b.cy }); b.lines = lines; }
    } catch {}
  }
  buildTree(); S.files = null;
}
setInterval(() => { if (CH.proc) { CH.tick++; requestRender(); } }, 120).unref();
function wrap(text, width) {
  const out = [];
  for (const para of text.replace(/\t/g, '  ').split('\n')) {
    let line = '';
    for (const wd of para.split(/(\s+)/)) {
      if ((line + wd).length > width) {
        if (line.trim()) out.push(line.trimEnd());
        line = wd.trimStart();
        while (line.length > width) { out.push(line.slice(0, width)); line = line.slice(width); }
      } else line += wd;
    }
    out.push(line);
  }
  return out;
}
// ─────────────── formato del chat: negritas, código, listas y tablas ───────────────
function mdRuns(text, base, P) { // tramos [texto, estilo]
  return text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/).filter(Boolean).map(p =>
    p.length > 4 && p.startsWith('**') && p.endsWith('**') ? [p.slice(2, -2).replace(/`/g, ''), P + fg(C.hi) + B]
    : p.length > 2 && p[0] === '`' && p.endsWith('`') ? [p.slice(1, -1), P + fg(C.str)] : [p, base]);
}
function wrapRuns(runs, width) { // como wrap(), pero conservando el estilo de cada tramo
  const lines = [[]];
  let n = 0;
  const put = (t, st) => { lines[lines.length - 1].push([t, st]); n += t.length; };
  const nl = () => { lines.push([]); n = 0; };
  for (const [text, st] of runs) for (let word of text.split(/(\s+)/)) {
    if (!word) continue;
    if (n + word.length > width) {
      if (/^\s+$/.test(word)) { nl(); continue; }
      if (n) nl();
      while (word.length > width) { put(word.slice(0, width), st); nl(); word = word.slice(width); }
    }
    put(word, st);
  }
  return lines;
}
const mdCells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(s => s.trim());
function mdTable(block, width, P) {
  const data = block.filter((l, i) => i !== 1).map(mdCells), n = Math.max(...data.map(r => r.length));
  const len = s => mdRuns(s, '', P).reduce((a, x) => a + x[0].length, 0);
  const w = Array.from({ length: n }, (_, i) => Math.max(1, ...data.map(r => len(r[i] || ''))));
  const room = width - 3 * (n - 1), total = () => w.reduce((a, b) => a + b, 0);
  while (total() > room) { const k = w.indexOf(Math.max(...w)); if (w[k] <= 5) break; w[k]--; }
  const out = [], line = P + fg(C.border);
  if (total() > room) { // no cabe ni apretada: cada fila como lista "columna: valor"
    for (const r of data.slice(1)) {
      r.forEach((v, i) => wrapRuns(mdRuns((data[0][i] ? '**' + data[0][i].replace(/\*/g, '') + '**: ' : '') + v, P + fg(C.fg2), P), width).forEach(l => out.push(l)));
      out.push([['─'.repeat(Math.min(width, 20)), line]]);
    }
    return out;
  }
  const sep = () => out.push([[w.map(x => '─'.repeat(x)).join('─┼─'), line]]);
  const cell = data.map((r, ri) => w.map((cw, i) => wrapRuns(mdRuns(r[i] || '', P + (ri ? fg(C.fg2) : fg(C.accent) + B), P), cw)));
  const tall = cell.some(r => r.some(x => x.length > 1)); // con celdas de varias líneas, se separa cada fila
  cell.forEach((r, ri) => {
    if (ri === 1 || (ri > 1 && tall)) sep();
    const h = Math.max(...r.map(x => x.length));
    for (let y = 0; y < h; y++) {
      const row = [];
      r.forEach((x, i) => {
        const runs = x[y] || [], used = runs.reduce((a, s) => a + s[0].length, 0);
        row.push(...runs, [' '.repeat(Math.max(0, w[i] - used)), P], [i < n - 1 ? ' │ ' : '', line]);
      });
      out.push(row);
    }
  });
  return out;
}
function copyRow(label, text, P, lead = [['  ', P]]) { // fila con botón: al hacerle clic se copia `text`
  const done = CH.copied && CH.copied.id === label + text && Date.now() - CH.copied.at < 4000; // recién copiado
  const row = [...lead, done ? ['✓ ' + tr('copiado', 'copied'), P + fg(C.str) + B] : ['⧉ ' + label, P + fg(C.dim)]];
  row.copy = text;
  row.copyId = label + text;
  return row;
}
const mdPlain = s => s.replace(/\*\*|`/g, '');
function mdRows(text, tw, P) {
  const rows = [], src = text.replace(/^\n+/, '').split('\n');
  const add = (row, pad = '  ') => rows.push([[pad, P], ...row]);
  let code = false;
  for (let i = 0; i < src.length; i++) {
    const raw = src[i];
    if (/^\s*```/.test(raw)) {
      code = !code;
      if (!code) { add([['─'.repeat(Math.min(tw, 20)), P + fg(C.guide)]]); continue; }
      let j = i + 1;
      while (j < src.length && !/^\s*```/.test(src[j])) j++;
      rows.push(copyRow(tr('copiar código', 'copy code'), src.slice(i + 1, j).join('\n'), P, [['  ── ', P + fg(C.guide)]]));
      continue;
    }
    if (code) { for (const l of wrap(raw, tw)) add([[l, P + fg(C.str)]]); continue; }
    if (/^\s*\|/.test(raw) && /^[\s|:-]*-[\s|:-]*$/.test(src[i + 1] || '')) {
      let j = i;
      while (j < src.length && /^\s*\|/.test(src[j])) j++;
      const tsv = src.slice(i, j).filter((l, k) => k !== 1).map(l => mdCells(l).map(mdPlain).join('\t')).join('\n'); // se pega bien en Excel
      rows.push(copyRow(tr('copiar tabla', 'copy table'), tsv, P));
      for (const row of mdTable(src.slice(i, j), tw, P)) add(row);
      i = j - 1; continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(raw)) { add([['─'.repeat(Math.min(tw, 30)), P + fg(C.guide)]]); continue; }
    const head = raw.match(/^#+\s+(.*)/);
    if (head) { for (const l of wrap(head[1].replace(/\*\*|`/g, ''), tw)) add([[l, P + fg(C.accent) + B]]); continue; }
    const item = raw.match(/^(\s*)([-*]|\d+[.)])\s+(.*)/);
    if (item) { // viñetas y números, con sangría al continuar
      const mark = item[1] + (/\d/.test(item[2]) ? item[2] : '•') + ' ';
      wrapRuns(mdRuns(item[3], P + fg(C.fg2), P), Math.max(8, tw - mark.length))
        .forEach((l, k) => add([[k ? ' '.repeat(mark.length) : mark, P + fg(C.accent)], ...l]));
      continue;
    }
    for (const l of wrapRuns(mdRuns(raw, P + fg(C.fg2), P), tw)) add(l);
  }
  return rows;
}
function chatLines(width) {
  const P = R + bg(C.panel), rows = [], tw = Math.max(8, width - 3);
  if (S.picker) {
    const PK = S.picker, vis = pickerVisible();
    PK.sel = clamp(PK.sel, 0, Math.max(0, vis.length - 1));
    const head = [
      [' ' + PK.title + (vis.length ? `  ${vis.length}` : ''), P + fg(C.accent) + B],
      [' ⌕ ' + (PK.q || 'escribe para buscar'), P + fg(PK.q ? C.fg : C.gutter)],
      [' ' + '─'.repeat(Math.max(0, width - 2)), P + fg(C.border)],
    ];
    if (!vis.length) return head.concat([['', P], ['   Sin resultados', P + fg(C.dim)]]);
    let selTop = 0, selBot = 0, group = null;
    vis.forEach((it, i) => {
      const on = i === PK.sel;
      if (it.group && it.group !== group) {
        group = it.group;
        rows.push(['', P], [' ' + (/[\\/.]/.test(group) ? group : group.toUpperCase()), P + fg(/[\\/.]/.test(group) ? C.accent : C.gutter) + B]); // rutas tal cual; fechas en mayúsculas
      }
      if (on) selTop = rows.length;
      const st = R + bg(on ? C.selF : C.panel);
      rows.push([(on ? ' ▌ ' : '   ') + it.title.slice(0, tw - 2), st + fg(on ? C.hi : C.fg) + B]);
      if (it.sub) rows.push(['   ' + it.sub.slice(0, tw - 2), st + fg(on ? C.accent : C.dim)]);
      if (it.note) rows.push(['   ' + it.note.slice(0, tw - 2), st + fg(C.gutter)]);
      if (on) selBot = rows.length;
      if (it.sub) rows.push(['', P]); // los resultados de búsqueda (sin descripción) van compactos
    });
    const body = dims().H - 3 - head.length - 1;
    let start = 0;
    if (selBot > body) start = selBot - body;
    if (selTop - 2 < start) start = Math.max(0, selTop - 2);
    return head.concat(rows.slice(start, start + body), [[tr(' ↑↓ elegir · Enter abrir · Esc cancelar', ' ↑↓ choose · Enter open · Esc cancel'), P + fg(C.gutter)]]);
  }
  if (!CH.msgs.length) {
    rows.push(['', P], [tr(' Hola, soy Claude.', ' Hi, I\'m Claude.'), P + fg(C.accent) + B], ['', P]);
    for (const l of wrap(tr('Pídeme lo que quieras sobre tu proyecto: explicar código, arreglar errores, crear archivos o refactorizar. Veo el archivo que tienes abierto.', 'Ask me anything about your project: explain code, fix bugs, create files or refactor. I can see the file you have open.'), tw)) rows.push([' ' + l, P + fg(C.fg)]);
    rows.push(['', P], [tr(' /resume    seguir un proyecto anterior', ' /resume    continue a previous project'), P + fg(C.dim)], [tr(' /nuevo     conversación nueva', ' /nuevo     new conversation'), P + fg(C.dim)], [tr(' /          ver todos los comandos', ' /          all commands'), P + fg(C.dim)]);
    return rows.concat(paletteRows(width));
  }
  let prev = null;
  for (const m of CH.msgs) {
    if (m.role === 'user') {
      rows.push(['', P], copyRow(tr('copiar', 'copy'), m.text, P, [[' Tú', P + fg(C.accent) + B], ['   ', P]]));
      for (const l of wrap(m.text, tw)) rows.push(['  ' + l, P + fg(C.fg)]);
    } else if (m.role === 'assistant') {
      if (prev === 'user') rows.push(['', P], [' ◆ Claude', P + fg(C.accent) + B]);
      rows.push(...mdRows(m.text, tw, P), copyRow(tr('copiar', 'copy'), m.text, P));
    } else if (m.role === 'tool') {
      const counts = m.add !== undefined ? `   +${m.add} −${m.del}` : '';
      const lines = wrap(m.text, Math.max(8, tw - 3 - counts.length));
      lines.forEach((l, i) => {
        const row = [[(i ? '    ' : '  › ') + l, P + fg(C.dim)]];
        if (counts && i === lines.length - 1) row.push(['   ', P], ['+' + m.add, P + fg(C.str) + B], [' ', P], ['−' + m.del, P + fg(C.key) + B]); // + verde, − rojo
        rows.push(row);
      });
    } else if (m.role === 'plan') {
      rows.push(['', P], [' ◇ Plan de Opus', P + fg(C.kw) + B]);
      rows.push(...mdRows(m.text, tw - 1, P), copyRow(tr('copiar plan', 'copy plan'), m.text, P));
    } else if (m.role === 'usage') {
      wrap(m.text, tw - 3).forEach((l, i) => rows.push([(i ? '    ' : '  ◦ ') + l, P + fg(C.gutter)]));
    } else if (m.role === 'tip') {
      wrap(m.text, tw - 3).forEach((l, i) => rows.push([[i ? '    ' : '  ✦ ', P + fg(C.accent)], [l, P + fg(C.fg2)]]));
    } else if (m.role === 'remote') {
      rows.push(['', P], [' ● Control remoto activo', P + fg(C.str) + B]);
      wrap(tr('Ábrelo en el celular (app de Claude) o en el navegador:', 'Open it on your phone (Claude app) or in the browser:'), tw - 2).forEach(l => rows.push(['  ' + l, P + fg(C.fg)]));
      wrap(m.text, tw - 2).forEach(l => rows.push(['  ' + l, P + fg(C.fn) + '\x1b[4m']));
      wrap(tr('Es la misma conversación: lo que escribas aquí se ve en el celular y al revés. Deja CLI Claude abierto · /remote-off para apagarlo', 'Same conversation: what you type here shows on your phone and back. Keep CLI Claude open · /remote-off to turn it off'), tw - 2).forEach(l => rows.push(['  ' + l, P + fg(C.dim)]));
    } else wrap(m.text, tw - 3).forEach((l, i) => rows.push([(i ? '    ' : '  ✗ ') + l, P + fg(C.key)]));
    prev = /^(tool|usage|tip|remote|plan)$/.test(m.role) ? prev : m.role;
  }
  if (CH.proc) {
    const secs = Math.floor((Date.now() - TURN.start) / 1000);
    const time = secs >= 60 ? `${Math.floor(secs / 60)}m ${secs % 60}s` : `${secs}s`;
    const toks = Math.round(TURN.out + TURN.est);
    if (CH.tick % 35 === 0 && CH.tick) TURN.word = WORDSL()[Math.floor(Math.random() * WORDSL().length)];
    rows.push(['', P], ['  ' + '✻✶✽✢·✢✽✶'[CH.tick % 8] + ' ' + (CH.status ? CH.status[0].toUpperCase() + CH.status.slice(1) : TURN.word) + '…', P + fg(C.accent) + B]);
    rows.push([`    ${time} · ↓ ${fmtK(toks)} tokens · Esc para detener`, P + fg(C.dim)]);
  }
  for (const q of CH.queue) wrap(q, tw - 4).forEach((l, i) => rows.push([(i ? '      ' : '  ◷ ') + l, P + fg(C.gutter)]));
  return rows.concat(paletteRows(width));
}
function paletteMatches() {
  if (S.focus !== 'chat') return [];
  const at = CH.input.match(/(?:^|\s)@([^\s@]*)$/); // @archivo: autocompletar rutas del proyecto
  if (at) return topMatches(at[1], 8).map(f => ['@' + f.replace(/\\/g, '/'), 'archivo del proyecto']);
  if (!/^\/\S*$/.test(CH.input)) return [];
  const q = CH.input.toLowerCase();
  if (!S.skillList) { S.skillList = listSkills(); S.skillNames = new Set(S.skillList.map(s => s.name.toLowerCase())); }
  const skills = S.skillList.map(s => ['/' + s.name, '★ skill · ' + (s.desc || '')]);
  return CMDS.map(([c, d, e]) => [c, tr(d, e)]).concat(skills).filter(([c]) => c.toLowerCase().startsWith(q));
}
function paletteRows(width) {
  const m = paletteMatches();
  if (!m.length) return [];
  const P = R + bg(C.bar);
  const sel = S.palSel = clamp(S.palSel || 0, 0, m.length - 1);
  const show = clamp(dims().H - 10, 5, 14); // cuántos caben
  const start = clamp(sel - Math.floor(show / 2), 0, Math.max(0, m.length - show)); // la lista sigue a la selección
  const rows = m.slice(start, start + show).map(([c, d], j) => {
    const on = start + j === sel;
    return [`${on ? '▸' : ' '}${c.padEnd(17)}${d}`.padEnd(width).slice(0, width), (on ? R + bg(C.selF) + fg(C.accent) + B : P + fg(C.dim))];
  });
  const more = m.length > show ? `${sel + 1} de ${m.length} · ` : '';
  return [['', R + bg(C.panel)], ...(start > 0 ? [[`  ▲ ${start} ${tr('más arriba', 'more above')}`, P + fg(C.gutter)]] : []), ...rows,
    ...(start + show < m.length ? [[`  ▼ ${m.length - start - show} ${tr('más abajo', 'more below')}`, P + fg(C.gutter)]] : []),
    [` ${more}↑↓ elegir · Tab completa · Enter ejecuta`, R + bg(C.panel) + fg(C.gutter)]];
}
const palPick = m => m[clamp(S.palSel || 0, 0, m.length - 1)][0]; // el comando marcado en la lista
// hora en que se reinicia un límite (resetsAt viene en segundos); si no es hoy, con el día
function resetAt(w) {
  if (!w || !w.resetsAt || w.resetsAt * 1000 < Date.now()) return '';
  const d = new Date(w.resetsAt * 1000), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const day = d.toDateString() === new Date().toDateString() ? '' : tr(['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][d.getDay()], ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]) + ' ';
  return '↻ ' + day + hm;
}
function usageBar(md, cw, P) {
  const build = (cells, hint) => {
    const segs = [[' ' + md.icon + ' ' + md.name + ' ', P + fg(md.color()) + B], [hint ? '(⇧Tab) ' : '', P + fg(C.gutter)]];
    for (const [lbl, w] of [['5h', LIM.five], [tr('sem', 'week'), LIM.week]]) {
      if (!w) continue;
      const pct = Math.round((w.utilization || 0) * 100), n = clamp(Math.round(pct * cells / 100), 0, cells);
      const col = pct >= 85 ? C.key : pct >= 60 ? C.type : C.str, at = resetAt(w);
      segs.push([' ' + lbl + ' ', P + fg(C.dim)], ['▰'.repeat(n), P + fg(col)], ['▱'.repeat(cells - n), P + fg(C.guide)], [` ${pct}%`, P + fg(col)], [at ? ' ' + at : '', P + fg(C.gutter)]);
    }
    return segs;
  };
  if (!LIM.five && !LIM.week) return build(0, true).concat([[tr(' uso: aparece tras el primer mensaje', ' usage: shows after your first message'), P + fg(C.gutter)]]);
  let segs;
  for (const [cells, hint] of [[10, true], [5, true], [5, false], [0, false]]) { // lo que quepa en el ancho
    segs = build(cells, hint);
    if (segs.reduce((n, s) => n + s[0].length, 0) <= cw) break;
  }
  return segs;
}
function inputLines(cw, H) {
  return wrap(CH.input, Math.max(8, cw - 4)).slice(-clamp(H - 6, 1, 6));
}
function chatRow(r, cw, H, lines) {
  const P = R + bg(C.panel);
  if (r === 0) {
    const focus = S.focus === 'chat';
    return seg([[' ◆ CLAUDE ', P + fg(focus ? C.accent : C.dim) + B], [UPD.available ? '↑ /actualizar ' : '', P + fg(C.str) + B], [RC.url ? '● remoto ' : RC.proc ? '○ remoto… ' : '', P + fg(C.str) + B], [ORCH.on ? '◈ orquestado ' : `· ${modelName()}`, P + fg(ORCH.on ? C.kw : C.dim)]], cw, P);
  }
  const il = inputLines(cw, H), body = H - 2 - il.length;
  if (r <= body) {
    const start = Math.max(0, lines.length - body - CH.scroll);
    const L = lines[start + r - 1];
    (CH.shown || (CH.shown = []))[r] = L && L.copy !== undefined ? { text: L.copy, id: L.copyId } : undefined;
    return L ? seg(Array.isArray(L[0]) ? L : [L], cw, P) : seg([], cw, P); // una fila puede tener varios colores
  }
  if (r === body + 1) { // línea de estado: modo + mini barra de uso
    const md = MODES.find(m => m.id === CH.mode) || MODES[0];
    return seg(usageBar(md, cw, P), cw, P);
  }
  const n = r - (body + 2), more = wrap(CH.input, Math.max(8, cw - 4)).length > il.length;
  if (!CH.input && S.focus !== 'chat') return seg([[' ❯ ', P + fg(C.dim)], ['Ctrl+L para hablar con Claude', P + fg(C.gutter)]], cw, P);
  return seg([[n === 0 ? (more ? ' ↑ ' : ' ❯ ') : '   ', P + fg(C.accent) + B], [il[n] || '', P + fg(C.fg)]], cw, P);
}
// Muchas terminales (en Windows sobre todo) no avisan que algo es pegado: cada salto de línea llega como Enter.
const ENTER = { timer: null, pastedAt: 0 };
function submitChat() {
  const m = paletteMatches();
  if (m.length && m[0][0][0] === '@') { CH.input = CH.input.replace(/@[^\s@]*$/, palPick(m) + ' '); S.palSel = 0; return; } // completar @archivo
  if (m.length && (S.palSel || !CMDS.some(([c]) => c === CH.input))) CH.input = palPick(m);
  S.palSel = 0;
  sendChat();
}
function chatKey(str, k) {
  if (S.picker) {
    const P = S.picker, vis = pickerVisible();
    if (k.name === 'up') P.sel = Math.max(0, P.sel - 1);
    else if (k.name === 'down') P.sel = Math.min(vis.length - 1, P.sel + 1);
    else if (k.name === 'pageup') P.sel = Math.max(0, P.sel - 5);
    else if (k.name === 'pagedown') P.sel = Math.min(vis.length - 1, P.sel + 5);
    else if (k.name === 'return' || k.name === 'enter') { if (vis[P.sel]) P.onPick(vis[P.sel]); return; }
    else if (k.name === 'backspace') { P.q = P.q.slice(0, -1); P.sel = 0; }
    else if (isPrintable(str, k)) { P.q += str; P.sel = 0; }
    const now = pickerVisible()[P.sel];
    if (P.onMove && now) P.onMove(now);
    return;
  }
  switch (k.name) {
    case 'return': case 'enter':
      // pegado: con aviso de la terminal, o justo después de otro salto pegado, no se envía solo
      if (S.pasting || Date.now() - ENTER.pastedAt < 80) CH.input += '\n';
      else ENTER.timer = setTimeout(() => { ENTER.timer = null; submitChat(); requestRender(); }, 40);
      return;
    case 'tab': {
      if (S.pasting || Date.now() - ENTER.pastedAt < 80) { CH.input += '  '; return; } // tabulador pegado
      if (k.shift) { // ⇧Tab: siguiente modo
        const i = MODES.findIndex(m => m.id === CH.mode);
        CH.mode = MODES[(i + 1) % MODES.length].id;
        saveConfig({ mode: CH.mode });
        const md = MODES.find(m => m.id === CH.mode);
        return flash(`Modo ${md.name}: ${md.desc}`);
      }
      const m = paletteMatches();
      if (m.length && m[0][0][0] === '@') CH.input = CH.input.replace(/@[^\s@]*$/, palPick(m) + ' ');
      else if (m.length) CH.input = palPick(m) + ' ';
      S.palSel = 0;
      return;
    }
    case 'backspace': {
      const m = CH.input.match(/(\[[^\]]+\]) ?$/); // una etiqueta completa ([Imagen 1], [app.js:3-9]) se borra de una vez
      if (m && CH.tokens[m[1]]) { CH.input = CH.input.slice(0, m.index); return; }
      CH.input = CH.input.slice(0, -1); S.palSel = 0; return;
    }
    case 'up': if (paletteMatches().length) { S.palSel = Math.max(0, (S.palSel || 0) - 1); return; } CH.scroll += 2; return;
    case 'down': { const m = paletteMatches(); if (m.length) { S.palSel = Math.min(m.length - 1, (S.palSel || 0) + 1); return; } CH.scroll = Math.max(0, CH.scroll - 2); return; }
    case 'pageup': CH.scroll += dims().H - 5; return;
    case 'pagedown': CH.scroll = Math.max(0, CH.scroll - (dims().H - 5)); return;
  }
  if (k.ctrl && k.name === 'u') { CH.input = ''; return; }
  if (isPrintable(str, k) || (S.pasting && str === '\t')) { CH.input += str; S.palSel = 0; }
}
function edGeom(b, ew) { const gw = Math.max(3, String(b.lines.length).length) + 3; return { gw, tw: Math.max(1, ew - gw) }; }

// ─────────────────────── explorador ───────────────────────
const IGNORE = new Set(['node_modules', '.git', '__pycache__', '.venv', 'venv', '.next', '.cache', '$RECYCLE.BIN', 'System Volume Information']);
function readDir(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter(d => !IGNORE.has(d.name))
      .sort((a, b) => (b.isDirectory() - a.isDirectory()) || a.name.localeCompare(b.name));
  } catch { return []; }
}
function buildTree() {
  const out = [];
  const walk = (dir, d) => {
    for (const e of readDir(dir)) {
      const p = path.join(dir, e.name), isDir = e.isDirectory();
      out.push({ p, name: e.name, d, isDir });
      if (isDir && S.expanded.has(p)) walk(p, d + 1);
    }
  };
  walk(S.root, 0);
  S.tree = out;
  S.tsel = clamp(S.tsel, 0, Math.max(0, out.length - 1));
  if (!SNAPSHOT) refreshGit();
}
function toggleDir(p) { S.expanded.has(p) ? S.expanded.delete(p) : S.expanded.add(p); buildTree(); }
function reveal(p) {
  let d = path.dirname(p);
  while (d.startsWith(S.root) && d !== S.root) { S.expanded.add(d); const n = path.dirname(d); if (n === d) break; d = n; }
  buildTree();
  const i = S.tree.findIndex(t => t.p === p);
  if (i >= 0) S.tsel = i;
}
function indexFiles() {
  const out = [];
  const walk = (d, depth) => {
    if (out.length > 8000 || depth > 12) return;
    for (const e of readDir(d)) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p, depth + 1); else out.push(path.relative(S.root, p));
    }
  };
  walk(S.root, 0);
  return out;
}
function bestMatch(q) {
  q = q.toLowerCase().trim();
  if (!q) return null;
  let best = null, bs = Infinity;
  for (const f of S.files) {
    const fl = f.toLowerCase(), base = path.basename(fl);
    let s;
    if (base.startsWith(q)) s = 0; else if (base.includes(q)) s = 1; else if (fl.includes(q)) s = 2;
    else { let j = 0; for (let i = 0; i < fl.length && j < q.length; i++) if (fl[i] === q[j]) j++; s = j === q.length ? 3 : -1; }
    if (s < 0) continue;
    s += fl.length / 10000;
    if (s < bs) { bs = s; best = f; }
  }
  return best;
}

// ──────────────────────── buffers ────────────────────────
function openFile(p) {
  p = path.resolve(p);
  const i = S.bufs.findIndex(b => b.path === p);
  if (i >= 0) { S.cur = i; S.focus = 'editor'; S.help = false; return; }
  let text = '';
  if (fs.existsSync(p)) {
    if (fs.statSync(p).size > 5 * 1024 * 1024) return flash(tr('✗ Archivo demasiado grande (más de 5 MB)', '✗ File too large (over 5 MB)'));
    const raw = fs.readFileSync(p);
    if (raw.subarray(0, 8000).includes(0)) return flash(tr('✗ Es un archivo binario, no se puede editar aquí', '✗ It is a binary file and cannot be edited here'));
    text = raw.toString('utf8');
  }
  const bom = text.charCodeAt(0) === 0xfeff;
  if (bom) text = text.slice(1);
  const lines = text.split(/\r?\n/);
  const ext = path.extname(p).slice(1).toLowerCase();
  let unit = ext === 'py' ? '    ' : '  ';
  for (const l of lines) {
    if (/^\t/.test(l)) { unit = '\t'; break; }
    const m = l.match(/^( +)\S/);
    if (m && (m[1].length === 2 || m[1].length === 4)) { unit = m[1]; break; }
  }
  S.bufs.push({ path: p, lines, eol: text.includes('\r\n') ? '\r\n' : '\n', bom, ext, unit, lang: LANGS[ext] || null,
    cx: 0, cy: 0, sx: 0, sy: 0, want: 0, dirty: false, undo: [], redo: [], lastKind: '', lastEdit: 0 });
  S.cur = S.bufs.length - 1; S.focus = 'editor'; S.help = false;
}
function save() {
  const b = buf();
  if (!b) return;
  try {
    fs.mkdirSync(path.dirname(b.path), { recursive: true });
    fs.writeFileSync(b.path, (b.bom ? '﻿' : '') + b.lines.join(b.eol));
    b.dirty = false;
    refreshGit();
    flash(`✓ Guardado ${path.basename(b.path)}`);
    if (!S.tree.some(t => t.p === b.path)) { buildTree(); S.files = null; }
  } catch (e) { flash('✗ ' + e.message); }
}
function closeTab() {
  const b = buf();
  if (!b) return;
  if (b.dirty && !S.closeArmed) { S.closeArmed = true; return flash(tr('Cambios sin guardar · Ctrl+W otra vez para cerrar sin guardar', 'Unsaved changes · Ctrl+W again to close without saving')); }
  S.bufs.splice(S.cur, 1);
  S.cur = Math.min(S.cur, S.bufs.length - 1);
  if (S.cur < 0) S.focus = 'tree';
  S.match = null;
}

// ─────────────────────── edición ───────────────────────
function snap(b, kind) {
  if (S.pasting) kind = 'paste';
  const now = Date.now();
  if (kind !== b.lastKind || now - b.lastEdit > 1200 || kind === 'x') {
    b.undo.push({ lines: b.lines.slice(), cx: b.cx, cy: b.cy });
    if (b.undo.length > 500) b.undo.shift();
    b.redo = [];
  }
  b.lastKind = kind; b.lastEdit = now; b.dirty = true; S.match = null;
}
function undo(b, redo) {
  const from = redo ? b.redo : b.undo, to = redo ? b.undo : b.redo;
  const s = from.pop();
  if (!s) return flash(redo ? 'Nada que rehacer' : 'Nada que deshacer');
  to.push({ lines: b.lines.slice(), cx: b.cx, cy: b.cy });
  Object.assign(b, { lines: s.lines, cx: s.cx, cy: s.cy, want: s.cx, dirty: true, lastKind: '' });
}
function insert(b, str) {
  snap(b, 'type');
  let line = b.lines[b.cy];
  if (!S.pasting && str.length === 1 && '}])'.includes(str) && /^[\t ]+$/.test(line.slice(0, b.cx)) && line.slice(0, b.cx).endsWith(b.unit)) {
    line = line.slice(0, b.cx - b.unit.length) + line.slice(b.cx);
    b.cx -= b.unit.length;
  }
  b.lines[b.cy] = line.slice(0, b.cx) + str + line.slice(b.cx);
  b.cx += str.length; b.want = b.cx;
}
function newline(b) {
  snap(b, 'nl');
  const line = b.lines[b.cy], before = line.slice(0, b.cx), after = line.slice(b.cx);
  const ind = S.pasting ? '' : before.match(/^[\t ]*/)[0];
  const pc = before.trimEnd().slice(-1);
  const extra = !S.pasting && pc && ('{[('.includes(pc) || (pc === ':' && b.ext === 'py')) ? b.unit : '';
  const rest = S.pasting ? after : after.trimStart();
  b.lines[b.cy] = before;
  if (extra && rest && '}])'.includes(rest[0])) b.lines.splice(b.cy + 1, 0, ind + extra, ind + rest);
  else b.lines.splice(b.cy + 1, 0, ind + extra + rest);
  b.cy++; b.cx = (ind + extra).length; b.want = b.cx;
}
function backspace(b) {
  if (b.cx > 0) {
    snap(b, 'del');
    const line = b.lines[b.cy], before = line.slice(0, b.cx);
    let n = 1;
    if (!S.pasting && b.unit !== '\t' && /^ +$/.test(before)) n = ((before.length - 1) % b.unit.length) + 1;
    else if (/[\udc00-\udfff]/.test(line[b.cx - 1]) && b.cx > 1) n = 2;
    b.lines[b.cy] = line.slice(0, b.cx - n) + line.slice(b.cx);
    b.cx -= n;
  } else if (b.cy > 0) {
    snap(b, 'del');
    const prev = b.lines[b.cy - 1];
    b.lines[b.cy - 1] = prev + b.lines[b.cy];
    b.lines.splice(b.cy, 1);
    b.cy--; b.cx = prev.length;
  }
  b.want = b.cx;
}
function del(b) {
  const line = b.lines[b.cy];
  if (b.cx < line.length) { snap(b, 'del'); b.lines[b.cy] = line.slice(0, b.cx) + line.slice(b.cx + 1); }
  else if (b.cy < b.lines.length - 1) { snap(b, 'del'); b.lines[b.cy] = line + b.lines[b.cy + 1]; b.lines.splice(b.cy + 1, 1); }
}
function vert(b, dy) { b.cy = clamp(b.cy + dy, 0, b.lines.length - 1); b.cx = Math.min(b.want, b.lines[b.cy].length); }
function horiz(b, dx) {
  if (dx < 0) { if (b.cx > 0) b.cx--; else if (b.cy > 0) { b.cy--; b.cx = b.lines[b.cy].length; } }
  else { if (b.cx < b.lines[b.cy].length) b.cx++; else if (b.cy < b.lines.length - 1) { b.cy++; b.cx = 0; } }
  b.want = b.cx;
}
function word(b, dir) {
  const line = b.lines[b.cy];
  if (dir < 0) {
    if (b.cx === 0) return horiz(b, -1);
    let i = b.cx;
    while (i > 0 && /\s/.test(line[i - 1])) i--;
    const w = /\w/.test(line[i - 1] || '');
    while (i > 0 && /\w/.test(line[i - 1]) === w && !/\s/.test(line[i - 1])) i--;
    b.cx = i;
  } else {
    if (b.cx >= line.length) return horiz(b, 1);
    let i = b.cx;
    const w = /\w/.test(line[i]);
    while (i < line.length && /\w/.test(line[i]) === w && !/\s/.test(line[i])) i++;
    while (i < line.length && /\s/.test(line[i])) i++;
    b.cx = i;
  }
  b.want = b.cx;
}
function moveLine(b, dir) {
  const j = b.cy + dir;
  if (j < 0 || j >= b.lines.length) return;
  snap(b, 'x');
  [b.lines[b.cy], b.lines[j]] = [b.lines[j], b.lines[b.cy]];
  b.cy = j;
}
function findNext(q, skip) {
  const b = buf();
  if (!b || !q) return;
  const ql = q.toLowerCase(), n = b.lines.length;
  for (let k = 0; k <= n; k++) {
    const y = (b.cy + k) % n;
    const i = b.lines[y].toLowerCase().indexOf(ql, k === 0 ? b.cx + (skip ? 1 : 0) : 0);
    if (i >= 0) { b.cy = y; b.cx = i; b.want = i; S.match = { b, y, x: i, len: q.length }; return; }
  }
  S.match = null;
  flash(`Sin resultados para "${q}"`);
}
function ensureVisible(b) {
  const { EH: H, ew } = dims(), { tw } = edGeom(b, ew);
  b.cy = clamp(b.cy, 0, b.lines.length - 1);
  b.cx = clamp(b.cx, 0, b.lines[b.cy].length);
  if (b.free) return; // el usuario está desplazando con la rueda: no regresar la vista al cursor
  if (b.cy < b.sy) b.sy = b.cy;
  if (b.cy >= b.sy + H) b.sy = b.cy - H + 1;
  const vx = vcol(b.lines[b.cy], b.cx);
  if (vx < b.sx) b.sx = vx;
  if (vx >= b.sx + tw) b.sx = vx - tw + 1;
}

// ─────────────────────── ejecutar ───────────────────────
// ?1000h/?1006h: clics y rueda del mouse en formato SGR
// ?1002h además reporta el movimiento con el botón presionado (para seleccionar arrastrando)
function enterScreen() { process.stdout.write('\x1b]0;CLI Claude\x07\x1b[?1049h\x1b[?7l\x1b[2J\x1b[?2004h\x1b[6 q\x1b[?1000h\x1b[?1002h\x1b[?1006h'); }
function leaveScreen() { process.stdout.write('\x1b[?1002l\x1b[?1000l\x1b[?1006l\x1b[0m\x1b[?7h\x1b[?2004l\x1b[0 q\x1b[?25h\x1b[?1049l'); }
function runCommand(cmd, cwd) {
  leaveScreen();
  process.stdin.setRawMode(false);
  process.stdout.write(`${fg(C.accent)}${B}❯ ${cmd}${R}\n\n`);
  let st;
  try { st = spawnSync(cmd, { cwd, stdio: 'inherit', shell: true }).status; } catch (e) { st = e.message; }
  process.stdout.write(`\n${fg(C.dim)}── terminó (código ${st}) · presiona cualquier tecla para volver al editor ──${R}`);
  process.stdin.setRawMode(true);
  S.waitKey = true; S.files = null;
  buildTree();
}
function runFile() {
  const b = buf();
  if (!b) return flash('Abre un archivo para ejecutarlo');
  if (b.dirty) save();
  if (IS_WIN && /["%^&|<>]/.test(b.path)) return flash(tr('✗ El nombre de este archivo tiene caracteres especiales; ejecútalo con Ctrl+T', '✗ This file name has special characters; run it with Ctrl+T'));
  const f = shellArg(b.path); // escapado: un nombre como $(…).py no puede ejecutar nada
  const opener = process.platform === 'win32' ? 'start ""' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const cmd = {
    js: `node ${f}`, mjs: `node ${f}`, cjs: `node ${f}`, ts: `npx -y tsx ${f}`, py: `${IS_WIN ? 'python' : 'python3'} ${f}`, sh: `bash ${f}`,
    ps1: `${IS_WIN ? 'powershell' : 'pwsh'} -NoProfile -File ${f}`, bat: f, cmd: f, go: `go run ${f}`, rb: `ruby ${f}`,
    php: `php ${f}`, java: `java ${f}`, lua: `lua ${f}`, html: `${opener} ${f}`, htm: `${opener} ${f}`,
  }[b.ext];
  if (!cmd) return flash(tr(`No sé cómo ejecutar .${b.ext} · usa Ctrl+T para escribir el comando`, `I don't know how to run .${b.ext} · use Ctrl+T to type the command`));
  if (/^(start|open|xdg-open)\b/.test(cmd)) return runCommand(cmd, path.dirname(b.path)); // abrir en el navegador
  termRun(cmd, path.dirname(b.path), { NoDefaultCurrentDirectoryInExePath: '1' });
}

// ─────────────────────── prompt ───────────────────────
function ask(label, init, onSubmit, onChange) { S.prompt = { label, value: init || '', onSubmit, onChange, hint: '' }; if (onChange) onChange(S.prompt.value); }
const isPrintable = (str, k) => !!str && !k.ctrl && !k.meta && str[0] !== '\x1b' && !/[\x00-\x1f\x7f]/.test(str);
function promptKey(str, k) {
  const P = S.prompt;
  if (k.name === 'escape') { S.prompt = null; return; }
  if (k.name === 'return' || k.name === 'enter') { S.prompt = null; P.onSubmit(P.value); return; }
  if (k.name === 'backspace') P.value = P.value.slice(0, -1);
  else if (k.ctrl && k.name === 'u') P.value = '';
  else if (isPrintable(str, k)) P.value += str;
  else return;
  if (P.onChange) P.onChange(P.value);
}
function createPath(v) {
  if (!v.trim()) return;
  const p = path.resolve(S.root, v);
  try {
    if (/[\\/]$/.test(v)) { fs.mkdirSync(p, { recursive: true }); S.expanded.add(p); reveal(p); flash('✓ Carpeta creada'); }
    else {
      fs.mkdirSync(path.dirname(p), { recursive: true });
      if (!fs.existsSync(p)) fs.writeFileSync(p, '');
      reveal(p); openFile(p); flash('✓ Archivo creado');
    }
    S.files = null;
  } catch (e) { flash('✗ ' + e.message); }
}

// ─────────────────────── teclado ───────────────────────
function onKey(str, k) {
  const name = k.name;
  if (S.waitKey) { S.waitKey = false; enterScreen(); return; }
  if (ENTER.timer) { // había un Enter esperando en el chat
    if (name === 'enter' && S.lastKey === 'return') { S.lastKey = name; return; } // CRLF
    clearTimeout(ENTER.timer); ENTER.timer = null;
    if (name === 'return' || name === 'enter' || name === 'tab' || name === 'paste-start' || isPrintable(str, k)) { CH.input += '\n'; ENTER.pastedAt = Date.now(); }
    else submitChat(); // era un Enter normal
  }
  if (name === 'paste-start') { S.pasting = true; return; }
  if (name === 'paste-end') { S.pasting = false; return; }
  if (S.pasting && name === 'enter' && S.lastKey === 'return') { S.lastKey = ''; return; } // CRLF pegado
  S.lastKey = name;
  if (!(k.ctrl && name === 'q')) S.quitArmed = false;
  if (!(k.ctrl && name === 'w')) S.closeArmed = false;
  if (S.prompt) return promptKey(str, k);
  const b = buf();

  if (S.focus === 'term' && k.ctrl && name === 'c') return termKey(str, k);
  if (k.meta && name === 't') { TERM.visible = !TERM.visible; S.focus = TERM.visible ? 'term' : (b ? 'editor' : 'tree'); return; }
  if (k.ctrl && !k.meta && name && name.length === 1) {
    if (S.focus === 'chat' && name === 'v') return pasteImage(); // si la terminal deja pasar Ctrl+V (portapapeles sin texto)
    if (S.focus === 'chat' && 'zydcx'.includes(name)) return;
    switch (name) {
      case 'q':
        if (S.bufs.some(x => x.dirty) && !S.quitArmed) { S.quitArmed = true; return flash(tr('Hay cambios sin guardar · Ctrl+Q otra vez para salir', 'There are unsaved changes · Ctrl+Q again to quit')); }
        leaveScreen(); process.exit(0);
      case 's': return save();
      case 'b': S.sidebar = !S.sidebar; if (!S.sidebar && b) S.focus = 'editor'; return;
      case 'e': {
        const order = ['tree', b ? 'editor' : null, TERM.visible ? 'term' : null, S.chat ? 'chat' : null].filter(Boolean);
        S.focus = order[(order.indexOf(S.focus) + 1) % order.length];
        if (S.focus === 'tree') S.sidebar = true;
        return;
      }
      case 'l':
        if (S.chat && S.focus === 'chat') { S.chat = false; S.focus = b ? 'editor' : 'tree'; }
        else { S.chat = true; S.focus = 'chat'; }
        return;
      case 'w': return closeTab();
      case 'r': return runFile();
      case 't': return askTerm();
      case 'n': {
        const it = S.tree[S.tsel];
        const base = it ? (it.isDir ? it.p : path.dirname(it.p)) : S.root;
        const rel = path.relative(S.root, base);
        return ask('Nuevo (termina en / para carpeta): ', rel ? rel + path.sep : '', createPath);
      }
      case 'o': return ask('Abrir ruta: ', '', v => {
        if (!v.trim()) return;
        const p = path.resolve(S.root, v.trim());
        if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
          setRoot(p, true); S.focus = 'tree';
        } else { openFile(p); reveal(p); }
      });
      case 'p':
        if (!S.files) S.files = indexFiles();
        return ask('Ir a archivo: ', '', v => {
          const f = bestMatch(v);
          if (!f) return flash('Sin coincidencias');
          const p = path.join(S.root, f); openFile(p); reveal(p);
        }, v => { S.prompt.hint = bestMatch(v) || (v ? 'sin coincidencias' : 'escribe parte del nombre'); });
      case 'f': if (b) ask('Buscar: ', S.search, v => { S.search = v; findNext(v, false); }); return;
      case 'g': if (b) ask(tr('Ir a línea: ', 'Go to line: '), '', v => { const n = parseInt(v, 10); if (n) { b.cy = clamp(n - 1, 0, b.lines.length - 1); b.cx = 0; b.want = 0; S.focus = 'editor'; } }); return;
      case 'z': if (b) undo(b, false); return;
      case 'y': if (b) undo(b, true); return;
      case 'd': if (b) { snap(b, 'x'); b.lines.splice(b.cy + 1, 0, b.lines[b.cy]); b.cy++; } return;
      case 'a': if (b && S.focus === 'editor') { b.anchor = { y: 0, x: 0 }; b.cy = b.lines.length - 1; b.cx = b.lines[b.cy].length; } return;
      case 'k': return sendSelectionToClaude();
      case 'c': if (b) {
        const t = selText(b);
        if (t) { setClipboard(t); return flash(`✓ Copiado al portapapeles (${t.split('\n').length} línea(s))`); }
        S.clip = b.lines[b.cy]; setClipboard(b.lines[b.cy] + '\n'); flash(tr('Línea copiada', 'Line copied'));
      } return;
      case 'x': if (b && selRange(b)) { const t = selText(b); setClipboard(t); deleteSel(b); return flash('✓ Cortado al portapapeles'); }
      if (b) {
        S.clip = b.lines[b.cy]; snap(b, 'x');
        if (b.lines.length > 1) b.lines.splice(b.cy, 1); else b.lines[0] = '';
        b.cx = 0; b.want = 0;
      } return;
      case 'v': if (b && S.clip !== null) { snap(b, 'x'); b.lines.splice(b.cy, 0, S.clip); b.cy++; } return;
    }
  }
  if (name === 'f1') { S.help = !S.help; return; }
  if (name === 'f3') return findNext(S.search, true);
  if (name === 'f5') { buildTree(); S.files = null; return flash('Explorador actualizado'); }
  if (name === 'escape') {
    if (S.tut) return endTutorial();
    if (S.picker) { const P = S.picker; S.picker = null; if (P.onCancel) P.onCancel(); return; }
    if (S.focus === 'chat' && CH.proc) return cancelChat();
    if (S.focus === 'start') { S.focus = 'chat'; return; }
    if (S.focus === 'chat' || S.focus === 'term') { S.focus = b ? 'editor' : 'tree'; return; }
    if (b && b.anchor) { b.anchor = null; return; }
    S.help = false; S.match = null; return;
  }
  if (b) b.free = false; // cualquier tecla regresa la vista al cursor
  if (k.meta && name === 'v') return pasteImage(); // Alt+V: pegar imagen del portapapeles
  if (k.meta && name === 'a') return reviewKey(true); // Alt+A: aceptar cambios de Claude en este archivo
  if (k.meta && name === 'r') return reviewKey(false); // Alt+R: rechazarlos
  if (k.meta && name === 'f') return ask('Buscar en el proyecto: ', S.search, v => { S.search = v; searchProject(v); });
  if (k.meta && name === 'k') return sendSelectionToClaude();
  if (k.meta && /^[1-9]$/.test(name || '')) { // Alt+1…9: ir a esa pestaña
    const i = +name - 1;
    if (S.bufs[i]) { S.cur = i; S.focus = 'editor'; S.match = null; S.help = false; }
    return;
  }
  if (S.focus === 'chat') return chatKey(str, k);
  if (S.focus === 'term') return termKey(str, k);
  if (S.focus === 'tut') { if (S.tut) return tutKey(str, k); S.focus = 'chat'; }
  if (S.focus === 'start') { if (S.start && S.start.length) return startKey(str, k); S.focus = 'chat'; }
  if (S.bufs.length && ((k.meta && (name === 'left' || name === 'right')) || (k.ctrl && (name === 'pageup' || name === 'pagedown')))) {
    const d = name === 'left' || name === 'pageup' ? -1 : 1;
    S.cur = (S.cur + d + S.bufs.length) % S.bufs.length; S.match = null; S.focus = 'editor';
    return;
  }
  if (S.focus === 'tree') return treeKey(str, k);
  if (b && !S.help) editorKey(str, k, b);
}

function treeKey(str, k) {
  if (k.name === 'backspace') return goBack();
  const T = S.tree;
  if (!T.length) return;
  const it = T[S.tsel], { H } = dims();
  switch (k.name) {
    case 'up': S.tsel = Math.max(0, S.tsel - 1); break;
    case 'down': S.tsel = Math.min(T.length - 1, S.tsel + 1); break;
    case 'pageup': S.tsel = Math.max(0, S.tsel - (H - 1)); break;
    case 'pagedown': S.tsel = Math.min(T.length - 1, S.tsel + (H - 1)); break;
    case 'home': S.tsel = 0; break;
    case 'end': S.tsel = T.length - 1; break;
    case 'return': case 'enter': case 'space': case 'right':
      if (it.isDir) { if (k.name === 'right' && S.expanded.has(it.p)) S.tsel = Math.min(T.length - 1, S.tsel + 1); else toggleDir(it.p); }
      else { openFile(it.p); if (k.name !== 'return' && k.name !== 'enter') S.focus = 'tree'; }
      break;
    case 'left':
      if (it.isDir && S.expanded.has(it.p)) toggleDir(it.p);
      else { const i = T.findIndex(x => x.p === path.dirname(it.p)); if (i >= 0) S.tsel = i; }
      break;
    default:
      if (isPrintable(str, k)) {
        const ch = str.toLowerCase();
        for (let j = 1; j <= T.length; j++) {
          const idx = (S.tsel + j) % T.length;
          if (T[idx].name.toLowerCase().startsWith(ch)) { S.tsel = idx; break; }
        }
      }
  }
}

// ─────────────── selección de texto y portapapeles del sistema ───────────────
function selRange(b) {
  if (!b || !b.anchor) return null;
  const p = { y: b.cy, x: b.cx }, a = b.anchor;
  if (a.y === p.y && a.x === p.x) return null;
  return (a.y < p.y || (a.y === p.y && a.x < p.x)) ? { a, z: p } : { a: p, z: a };
}
function selText(b) {
  const r = selRange(b);
  if (!r) return '';
  if (r.a.y === r.z.y) return b.lines[r.a.y].slice(r.a.x, r.z.x);
  return [b.lines[r.a.y].slice(r.a.x), ...b.lines.slice(r.a.y + 1, r.z.y), b.lines[r.z.y].slice(0, r.z.x)].join('\n');
}
function deleteSel(b) {
  const r = selRange(b);
  b.anchor = null;
  if (!r) return false;
  snap(b, 'x');
  b.lines.splice(r.a.y, r.z.y - r.a.y + 1, b.lines[r.a.y].slice(0, r.a.x) + b.lines[r.z.y].slice(r.z.x));
  b.cy = r.a.y; b.cx = r.a.x; b.want = b.cx;
  return true;
}
function setClipboard(text) {
  if (process.env.CLI_CLAUDE_CLIPBOARD) return fs.writeFileSync(process.env.CLI_CLAUDE_CLIPBOARD, text); // pruebas: no tocar tu portapapeles
  // OSC 52: la terminal copia al portapapeles (funciona hasta por SSH); además el comando del sistema por si la terminal no lo soporta
  process.stdout.write('\x1b]52;c;' + Buffer.from(text, 'utf8').toString('base64') + '\x07');
  try {
    let p;
    if (IS_WIN) p = spawn(POWERSHELL, ['-NoProfile', '-Command', '[Console]::InputEncoding=[Text.Encoding]::UTF8; Set-Clipboard -Value ([Console]::In.ReadToEnd())'], { windowsHide: true });
    else if (process.platform === 'darwin') p = spawn('pbcopy');
    else p = spawn(process.env.WAYLAND_DISPLAY ? 'wl-copy' : 'xclip', process.env.WAYLAND_DISPLAY ? [] : ['-selection', 'clipboard']);
    // si el comando del sistema falla, se avisa (antes el error se tragaba en silencio)
    let err = '';
    p.stderr && p.stderr.on('data', d => { err += d; });
    p.on('error', () => flash(tr('✗ No pude copiar al portapapeles', '✗ Could not copy to the clipboard')));
    p.on('close', code => { if (code) flash(tr('✗ No pude copiar al portapapeles', '✗ Could not copy to the clipboard')); });
    p.stdin.on('error', () => {});
    p.stdin.end(text);
  } catch {}
}

function editorKey(str, k, b) {
  const { EH: H } = dims();
  // Shift + movimiento: extiende la selección. Sin Shift: la quita.
  const moves = ['up', 'down', 'left', 'right', 'home', 'end', 'pageup', 'pagedown'];
  if (moves.includes(k.name) && !k.meta) {
    if (k.shift) { if (!b.anchor) b.anchor = { y: b.cy, x: b.cx }; }
    else b.anchor = null;
  }
  if (selRange(b) && (k.name === 'backspace' || k.name === 'delete')) { deleteSel(b); return; }
  if (selRange(b) && (k.name === 'return' || k.name === 'enter' || (isPrintable(str, k) && k.name !== 'tab'))) deleteSel(b);
  switch (k.name) {
    case 'up': return k.meta ? moveLine(b, -1) : vert(b, -1);
    case 'down': return k.meta ? moveLine(b, 1) : vert(b, 1);
    case 'left': return k.ctrl ? word(b, -1) : horiz(b, -1);
    case 'right': return k.ctrl ? word(b, 1) : horiz(b, 1);
    case 'pageup': b.sy = Math.max(0, b.sy - H); return vert(b, -H);
    case 'pagedown': b.sy = Math.min(Math.max(0, b.lines.length - H), b.sy + H); return vert(b, H);
    case 'home':
      if (k.ctrl) { b.cy = 0; b.cx = 0; }
      else { const fi = b.lines[b.cy].search(/\S|$/); b.cx = b.cx === fi ? 0 : fi; }
      b.want = b.cx; return;
    case 'end':
      if (k.ctrl) b.cy = b.lines.length - 1;
      b.cx = b.lines[b.cy].length; b.want = b.cx; return;
    case 'return': case 'enter': return newline(b);
    case 'backspace': return backspace(b);
    case 'delete': return del(b);
    case 'tab':
      if (k.shift) {
        const line = b.lines[b.cy], lead = line.match(/^[\t ]*/)[0];
        const n = lead.startsWith(b.unit) ? b.unit.length : Math.min(lead.length, 1);
        if (n) { snap(b, 'x'); b.lines[b.cy] = line.slice(n); b.cx = Math.max(0, b.cx - n); b.want = b.cx; }
        return;
      }
      if (S.pasting || b.unit === '\t') return insert(b, '\t');
      return insert(b, ' '.repeat(b.unit.length - (b.cx % b.unit.length)));
  }
  if (isPrintable(str, k)) insert(b, str);
}

// ─────────────────────── dibujo ───────────────────────
// Todo el texto que se dibuja pasa por aquí. Los caracteres de control (ESC, BEL, …) se cambian por "·":
// sin esto, un archivo, un nombre de archivo o una respuesta podrían mandar órdenes ocultas a la terminal
// (por ejemplo, cambiar lo que tienes en el portapapeles con OSC 52).
const CTRL = /[\x00-\x1f\x7f-\x9f]/g;
function seg(segs, width, fill) {
  let o = '', n = 0;
  for (const [raw, st] of segs) {
    if (n >= width) break;
    const s = String(raw).replace(/\t/g, ' ').replace(CTRL, '·');
    const t = s.slice(0, width - n);
    o += st + t; n += t.length;
  }
  if (n < width) o += fill + ' '.repeat(width - n);
  return o + R;
}
function tabBar(w) {
  const brand = ` ◆ CLI Claude v${VERSION} `;
  const segs = [[brand, R + bg(C.accent) + fg(C.dark) + B]];
  const tabs = S.bufs.map((b, i) => {
    const label = ` ${path.basename(b.path)}${b.dirty ? ' ●' : ''}  `;
    return { i, label, len: label.length + 2, b };
  });
  let start = 0;
  const room = w - brand.length;
  const width = (a, z) => tabs.slice(a, z + 1).reduce((s, t) => s + t.len, 0);
  while (start < S.cur && width(start, S.cur) > room) start++;
  S.tabHits = [];
  let x = brand.length + 1;
  for (const t of tabs.slice(start)) {
    S.tabHits.push({ i: t.i, x0: x, x1: x + t.len - 1 }); x += t.len;
    const act = t.i === S.cur;
    const tbg = act ? C.bg : C.bar;
    segs.push([act ? '▎' : ' ', R + bg(tbg) + fg(C.accent)]);
    segs.push(['● ', R + bg(tbg) + fg(ICON[t.b.ext] || C.dim)]);
    segs.push([t.label.slice(1), R + bg(tbg) + fg(act ? C.fg : C.dim) + (act ? B : '')]);
  }
  return seg(segs, w, R + bg(C.bar));
}
function sideRow(r, sw) {
  const P = R + bg(C.panel);
  if (r === 0) return seg([[S.hist.length ? ' ‹ ' : ' ', P + fg(C.accent) + B], [(path.basename(S.root) || S.root).toUpperCase(), P + fg(C.accent) + B]], sw, P);
  const it = S.tree[S.tscroll + r - 1];
  if (!it) return seg([], sw, P);
  const selected = S.tscroll + r - 1 === S.tsel;
  const b = buf();
  const rb = R + bg(selected ? (S.focus === 'tree' ? C.selF : C.sel) : C.panel);
  const ext = path.extname(it.name).slice(1).toLowerCase();
  const active = b && b.path === it.p;
  const gs = S.git && S.git.get(it.p);
  const gcol = gs === 'U' ? C.str : gs === 'D' ? C.key : gs === 'M' ? C.type : null;
  const segs = [
    [' ' + '  '.repeat(it.d), rb],
    [it.isDir ? (S.expanded.has(it.p) ? '▾ ' : '▸ ') : '● ', rb + fg(it.isDir ? C.dim : (ICON[ext] || C.gutter))],
    [it.name, rb + fg(active ? C.accent : gcol || (it.isDir ? C.fg : C.fg2)) + (it.isDir ? B : '')],
  ];
  if (gs && !it.isDir) { // letra de git alineada a la derecha
    const used = segs.reduce((s, [t]) => s + t.length, 0);
    segs.push([' '.repeat(Math.max(1, sw - used - 2)) + gs + ' ', rb + fg(gcol)]);
  }
  return seg(segs, sw, rb);
}
const HELP = [
  ['Ctrl+L', 'Hablar con Claude / ocultar chat'], ['Ctrl+P', 'Buscar archivo por nombre'], ['Ctrl+N', 'Nuevo archivo o carpeta'], ['Ctrl+O', 'Abrir ruta o cambiar carpeta'],
  ['Ctrl+S', 'Guardar'], ['Ctrl+R', 'Ejecutar archivo (en la terminal de abajo)'], ['Ctrl+T', 'Comando en la terminal de abajo'],
  ['Ctrl+F · F3', 'Buscar · siguiente'], ['Ctrl+G', 'Ir a línea'], ['Ctrl+Z · Ctrl+Y', 'Deshacer · rehacer'],
  ['Ctrl+X · C', 'Cortar · copiar (selección o línea)'], ['Ctrl+D', 'Duplicar línea'], ['Alt+↑ · Alt+↓', 'Mover línea'],
  ['Shift+flechas', 'Seleccionar (o arrastra el mouse)'], ['Ctrl+A', 'Seleccionar todo'], ['Ctrl+K', 'Mandar la selección a Claude'],
  ['Alt+A · Alt+R', 'Aceptar · rechazar cambio de Claude'], ['Alt+F', 'Buscar en todo el proyecto'], ['Alt+T', 'Mostrar / ocultar terminal'],
  ['Alt+← · Alt+→', 'Cambiar de pestaña'], ['Alt+1…9', 'Ir a la pestaña 1…9'], ['Alt+V', 'Pegar imagen en el chat'], ['Ctrl+W', 'Cerrar pestaña'], ['Ctrl+B', 'Mostrar / ocultar explorador'],
  ['Ctrl+E', 'Saltar entre explorador, editor y chat'], ['Backspace', 'Explorador: carpeta anterior'], ['/', 'En el chat: comandos de Claude'], ['F1', 'Mostrar / ocultar esta ayuda'], ['Ctrl+Q', 'Salir'],
];
const HELP_EN = {'Ctrl+L':'Talk to Claude / hide chat','Ctrl+P':'Open file by name','Ctrl+N':'New file or folder','Ctrl+O':'Open path or change folder','Ctrl+S':'Save','Ctrl+R':'Run file (in the terminal below)','Ctrl+T':'Command in the terminal below','Ctrl+F · F3':'Find · next','Ctrl+G':'Go to line','Ctrl+Z · Ctrl+Y':'Undo · redo','Ctrl+X · C':'Cut · copy (selection or line)','Ctrl+D':'Duplicate line','Alt+↑ · Alt+↓':'Move line','Shift+flechas':'Select (or drag the mouse)','Ctrl+A':'Select all','Ctrl+K':'Send selection to Claude','Alt+A · Alt+R':'Accept · reject Claude change','Alt+F':'Search the whole project','Alt+T':'Show / hide terminal','Alt+← · Alt+→':'Switch tab','Alt+1…9':'Go to tab 1…9','Alt+V':'Paste image into chat','Ctrl+W':'Close tab','Ctrl+B':'Show / hide explorer','Ctrl+E':'Jump between explorer, editor and chat','Backspace':'Explorer: previous folder','/':'In chat: Claude commands','F1':'Show / hide this help','Ctrl+Q':'Quit'};
// ─────────────── inicio: sesiones recientes en el panel central ───────────────
function startLines(ew) {
  const P = R + bg(C.bg), w = Math.min(ew - 4, 84), lines = [];
  lines.push([['◆  C L I   C L A U D E', P + fg(C.accent) + B]], [['v' + VERSION, P + fg(C.dim)]], []);
  lines.push([[tr('CONTINÚA DONDE TE QUEDASTE', 'CONTINUE WHERE YOU LEFT OFF').padEnd(w), P + fg(C.gutter) + B]], []);
  S.startHits = {};
  S.start.forEach((it, i) => {
    const on = i === S.startSel && S.focus === 'start';
    const st = R + bg(on ? C.selF : C.bg);
    const n = i < 9 ? `${i + 1}` : ' ';
    S.startHits[lines.length] = i;
    lines.push([[(on ? '▸ ' : '  ') + n + '  ', st + fg(C.accent) + B], [it.title.slice(0, w - 6).padEnd(w - 5), st + fg(on ? C.hi : C.fg) + B]]);
    S.startHits[lines.length] = i;
    lines.push([['     ' + `${path.basename(it.cwd) || it.cwd}  ·  ${it.count} ${tr(it.count === 1 ? 'mensaje' : 'mensajes', it.count === 1 ? 'message' : 'messages')}  ·  ${tr('hace ' + ago(it.t), ago(it.t) + ' ago')}`.slice(0, w - 5).padEnd(w - 5), st + fg(on ? C.accent : C.dim)]]);
    lines.push([]);
  });
  lines.push([[tr('↑↓ elegir · Enter o 1-9 continuar · escribe para una conversación nueva · F1 atajos', 'arrows choose · Enter or 1-9 continue · type for a new conversation · F1 shortcuts'), P + fg(C.gutter)]]);
  return { lines, w };
}
function startKey(str, k) {
  const n = S.start.length;
  switch (k.name) {
    case 'up': S.startSel = (S.startSel - 1 + n) % n; return;
    case 'down': S.startSel = (S.startSel + 1) % n; return;
    case 'return': case 'enter': return pickStart(S.startSel);
    case 'escape': S.focus = 'chat'; return;
  }
  if (/^[1-9]$/.test(str || '') && +str <= n) return pickStart(+str - 1);
  if (isPrintable(str, k)) { S.focus = 'chat'; CH.input += str; } // escribir = conversación nueva
}
function pickStart(i) {
  const it = S.start[i];
  S.start = null; S.focus = 'chat';
  if (it) pickSession(it);
}
function welcomeRow(r, ew, H) {
  const P = R + bg(C.bg);
  if (S.start && S.start.length && !S.help) {
    const { lines, w } = startLines(ew);
    const top = Math.max(0, Math.floor((H - lines.length) / 2));
    S.startTop = top;
    const L = lines[r - top];
    const pad = ' '.repeat(Math.max(0, Math.floor((ew - w) / 2)));
    return seg(L ? [[pad, P], ...L] : [], ew, P);
  }
  const lines = [
    [['╭──────────────────────────────╮', P + fg(C.accent)]],
    [['│     ◆  C L I   C L A U D E   │', P + fg(C.accent) + B]],
    [['╰──────────────────────────────╯', P + fg(C.accent)]],
    [[tr('editor de código ligero para tu terminal  ·  ', 'lightweight code editor for your terminal  ·  '), P + fg(C.dim)], ['v' + VERSION, P + fg(C.accent) + B]],
    [],
    ...HELP.map(([k, d]) => [[tr(k, k.replace('flechas', 'arrows')).padStart(16) + '   ', P + fg(C.accent) + B], [tr(d, HELP_EN[k]).padEnd(32), P + fg(C.fg)]]),
  ];
  const top = Math.max(0, Math.floor((H - lines.length) / 2));
  const L = lines[r - top];
  if (!L) return seg([], ew, P);
  const len = L.reduce((s, [t]) => s + t.length, 0);
  return seg([[' '.repeat(Math.max(0, Math.floor((ew - len) / 2))), P], ...L], ew, P);
}
// ─────────────── tutorial: solo la primera vez (o con /tutorial) ───────────────
const TUTORIAL = [
  ['Bienvenido a CLI Claude', [
    'Un editor de código ligero con Claude adentro. La pantalla tiene tres partes:',
    '',
    '  ◧  Explorador (izquierda): los archivos de tu proyecto.',
    '  ▤  Editor (centro): el código, con colores y pestañas.',
    '  ◆  Chat (derecha): aquí hablas con Claude.',
    '',
    'Ctrl+E salta entre las tres. Ctrl+L muestra u oculta el chat.']],
  ['Pídele cosas a Claude', [
    'Escribe en el chat y presiona Enter:  "crea una calculadora en HTML"',
    '',
    'Claude ve el archivo que tienes abierto, así que basta con "arregla esto".',
    'Lo que edite se abre solo en el centro, con una barra verde en lo que cambió.',
    '',
    '  Alt+V        pegar una captura de pantalla',
    '  Ctrl+K       mandarle el código que seleccionaste',
    '  @archivo     mencionar un archivo',
    '  Esc          detenerlo si va por mal camino']],
  ['Comandos y modos', [
    'Escribe  /  en el chat y verás todos los comandos (↑↓ para recorrerlos).',
    '',
    'Abajo del chat está el modo; cámbialo con ⇧Tab:',
    '  ▸ Manual   edita archivos, no ejecuta comandos',
    '  ⏵⏵ Auto     decide solo lo que es seguro',
    '  ‖ Plan     solo propone, no cambia nada',
    '  ↯ Todo     hace todo sin preguntar (cuidado)',
    '',
    'Junto al modo ves cuánto llevas de tu límite de 5 horas y semanal.']],
  ['Nunca pierdes tu trabajo', [
    '  /resume    seguir una conversación anterior (también salen al abrir)',
    '  /rewind    regresar archivos y conversación a un mensaje anterior',
    '  /compact   resumir una conversación larga para gastar menos',
    '  /nuevo     empezar de cero',
    '',
    'Y si cierras el IDE, todo queda guardado.']],
  ['Lo demás, cuando lo necesites', [
    '  Ctrl+T     terminal abajo, sin salir del IDE',
    '  Ctrl+P     abrir un archivo por nombre        Alt+F   buscar en todo el proyecto',
    '  /tema      cambiar colores                     /remote-control   seguir desde el celular',
    '  /actualizar   cuando veas ↑ arriba del chat',
    '',
    'F1 muestra todos los atajos. /tutorial vuelve a abrir esta guía.',
    '',
    '¡Listo! Presiona Enter para empezar.']],
];
const TUTORIAL_EN = [
  ['Welcome to CLI Claude', [
    'A lightweight code editor with Claude inside. The screen has three parts:',
    '',
    '  ◧  Explorer (left): the files in your project.',
    '  ▤  Editor (center): your code, with colors and tabs.',
    '  ◆  Chat (right): talk to Claude here.',
    '',
    'Ctrl+E jumps between the three. Ctrl+L shows or hides the chat.']],
  ['Ask Claude for things', [
    'Type in the chat and press Enter:  "make a calculator in HTML"',
    '',
    'Claude sees the file you have open, so "fix this" is enough.',
    'What it edits opens in the center, with a green bar on what changed.',
    '',
    '  Alt+V        paste a screenshot',
    '  Ctrl+K       send it the code you selected',
    '  @file        mention a file',
    '  Esc          stop it if it goes the wrong way']],
  ['Commands and modes', [
    'Type  /  in the chat to see all commands (↑↓ to browse).',
    '',
    'Below the chat is the mode; change it with ⇧Tab:',
    '  ▸ Manual   edits files, does not run commands',
    '  ⏵⏵ Auto     decides on its own what is safe',
    '  ‖ Plan     only proposes, changes nothing',
    '  ↯ All      does everything without asking (careful)',
    '',
    'Next to the mode you see how much of your 5-hour and weekly limit you have used.']],
  ['You never lose your work', [
    '  /resume    continue a previous conversation (also shown on open)',
    '  /rewind    go back files and conversation to an earlier message',
    '  /compact   summarize a long conversation to spend less',
    '  /nuevo     start over',
    '',
    'And if you close the IDE, everything stays saved.']],
  ['The rest, when you need it', [
    '  Ctrl+T     terminal at the bottom, without leaving the IDE',
    '  Ctrl+P     open a file by name        Alt+F   search the whole project',
    '  /tema      change colors              /remote-control   continue from your phone',
    '  /actualizar   when you see ↑ above the chat',
    '',
    'F1 shows all shortcuts. /tutorial opens this guide again.',
    '',
    'Done! Press Enter to start.']],
];
const TUT = () => (LANG === 'en' ? TUTORIAL_EN : TUTORIAL);
function tutRow(r, ew, H) {
  const P = R + bg(C.bg), [title, body] = TUT()[S.tut.page], w = Math.min(ew - 4, 84);
  const dots = TUT().map((_, i) => i === S.tut.page ? '●' : '○').join(' ');
  const lines = [
    [[`${tr('PASO', 'STEP')} ${S.tut.page + 1} ${tr('DE', 'OF')} ${TUT().length}`, P + fg(C.gutter) + B]], [],
    [[title, P + fg(C.accent) + B]], [],
    ...body.flatMap(l => { // las líneas largas pasan al siguiente renglón, con la misma sangría
      const ind = (l.match(/^\s*/) || [''])[0], st = P + fg(/^\s{2}\S/.test(l) ? C.fg : C.fg2);
      return l ? wrap(l.trim(), Math.max(20, w - ind.length - 2)).map(x => [[ind + x, st]]) : [[]];
    }), [],
    [[dots, P + fg(C.accent)]], [],
    [[(S.tut.page ? tr('← anterior · ', '← previous · ') : '') + (S.tut.page < TUT().length - 1 ? tr('→ o Enter siguiente', '→ or Enter next') : tr('Enter empezar', 'Enter to start')) + tr(' · Esc saltar', ' · Esc skip'), P + fg(C.gutter)]],
  ];
  const top = Math.max(0, Math.floor((H - lines.length) / 2)), L = lines[r - top];
  return seg(L ? [[' '.repeat(Math.max(0, Math.floor((ew - w) / 2))), P], ...L] : [], ew, P);
}
function tutKey(str, k) {
  const last = TUT().length - 1;
  if (k.name === 'left' && S.tut.page > 0) S.tut.page--;
  else if (k.name === 'right' || k.name === 'return' || k.name === 'enter' || k.name === 'space') {
    if (S.tut.page < last) S.tut.page++; else endTutorial();
  } else if (k.name === 'escape') endTutorial();
}
function endTutorial() {
  const back = S.tut.back;
  S.tut = null; saveConfig({ tutorialDone: true });
  S.focus = back || (S.start && S.start.length ? 'start' : 'chat');
}
function editorRow(r, ew, H) {
  if (S.tut) return tutRow(r, ew, H);
  const b = buf();
  if (!b || S.help) return welcomeRow(r, ew, H);
  const { gw, tw } = edGeom(b, ew), y = b.sy + r;
  if (y >= b.lines.length) return R + bg(C.bg) + fg(C.guide) + '~'.padStart(gw - 2) + ' '.repeat(tw + 2);
  const cur = y === b.cy, lbg = cur && S.focus === 'editor' ? C.line : C.bg;
  const mk = b.marks;
  const mark = mk && mk.add.has(y) ? fg(C.str) + '▌' : mk && mk.del.has(y) ? fg(C.key) + '▔' : ' ';
  let o = R + bg(lbg) + fg(cur ? C.accent : C.gutter) + String(y + 1).padStart(gw - 2) + ' ' + mark;
  const raw = b.lines[y], t = expand(raw), cols = highlight(t, b.lang);
  let mA = -1, mB = -1;
  const m = S.match;
  if (m && m.b === b && m.y === y) { mA = vcol(raw, m.x); mB = vcol(raw, m.x + m.len); }
  let sA = -1, sB = -1; // selección en esta línea (columnas visuales)
  const sr = selRange(b);
  if (sr && y >= sr.a.y && y <= sr.z.y) {
    sA = y === sr.a.y ? vcol(raw, sr.a.x) : 0;
    sB = y === sr.z.y ? vcol(raw, sr.z.x) : t.length + 1;
  }
  const lead = t.match(/^ */)[0].length, uw = b.unit === '\t' ? TAB : b.unit.length;
  let pc = null, pm = null;
  for (let i = b.sx; i < b.sx + tw; i++) {
    let ch = i < t.length ? t[i] : ' ', c = cols[i] || C.fg;
    if (ch < ' ' || ch === '\x7f') { ch = '·'; c = C.key; }
    if (i < lead && i % uw === 0 && i < t.length) { ch = '│'; c = C.guide; }
    const inM = i >= sA && i < sB ? 2 : i >= mA && i < mB ? 1 : 0;
    if (c !== pc || inM !== pm) { o += fg(c) + bg(inM === 2 ? C.selF : inM ? C.match : lbg); pc = c; pm = inM; }
    o += ch;
  }
  return o;
}
function statusBar(w) {
  const b = buf();
  const mode = S.focus === 'chat' ? ' CLAUDE ' : S.focus === 'tree' || !b ? tr(' EXPLORADOR ', ' EXPLORER ') : ' EDITOR ';
  const segs = [[mode, R + bg(C.accent) + fg(C.dark) + B]];
  let right = '';
  if (b) {
    segs.push([' ' + path.relative(S.root, b.path) + (b.dirty ? ' ●' : '') + ' ', R + bg(C.bar) + fg(C.fg)]);
    const sel = selText(b);
    if (sel) segs.push([tr(` ${sel.length} caracteres seleccionados · Ctrl+C copiar · Ctrl+K a Claude `, ` ${sel.length} characters selected · Ctrl+C copy · Ctrl+K to Claude `), R + bg(C.bar) + fg(C.fn)]);
    right = `Ln ${b.cy + 1}, Col ${b.cx + 1}  ·  ${b.unit === '\t' ? 'Tabs' : tr('Espacios: ', 'Spaces: ') + b.unit.length}  ·  ${b.lang ? b.lang.name : tr('Texto', 'Text')}  ·  ${b.eol === '\r\n' ? 'CRLF' : 'LF'}  ·  UTF-8 `;
  } else segs.push([' ' + (path.basename(S.root) || S.root) + ' ', R + bg(C.bar) + fg(C.dim)]);
  const gi = S.gitInfo;
  if (gi) right = ` ${gi.branch}${gi.ahead ? ' ↑' + gi.ahead : ''}${gi.behind ? ' ↓' + gi.behind : ''}${gi.host ? ' · ' + gi.host : ''}  ·  ` + right;
  right += ` ·  ${mb(PERF.rss)} `;
  const used = segs.reduce((s, [t]) => s + t.length, 0);
  segs.push([' '.repeat(Math.max(1, w - used - right.length)), R + bg(C.bar)]);
  segs.push([right, R + bg(C.bar) + fg(C.dim)]);
  return seg(segs, w, R + bg(C.bar));
}
function msgBar(w) {
  const P = R + bg(C.bg);
  if (S.prompt) {
    const p = S.prompt;
    return seg([[' ' + p.label, P + fg(C.accent) + B], [p.value, P + fg(C.fg)], [p.hint ? '   → ' + p.hint : '', P + fg(C.dim)]], w, P);
  }
  if (S.msg && Date.now() - S.msgAt < 3500) return seg([[' ' + S.msg, P + fg(S.msg.startsWith('✗') ? C.key : C.str)]], w, P);
  if (S.focus === 'tut') return seg([[' TUTORIAL ', P + fg(C.accent) + B], [tr('→ siguiente · ← anterior · Esc saltar', '→ next · ← previous · Esc skip'), P + fg(C.dim)]], w, P);
  const hints = S.focus === 'start'
    ? [['↑↓', tr('elegir', 'choose')], ['Enter', tr('continuar', 'continue')], ['1-9', tr('directo', 'direct')], ['escribe', tr('conversación nueva', 'new conversation')], ['F1', tr('atajos', 'shortcuts')], ['^Q', tr('salir', 'quit')]]
    : S.focus === 'chat'
    ? [['Enter', tr('enviar', 'send')], ['Esc', CH.proc ? tr('detener', 'stop') : tr('volver', 'back')], ['↑↓', tr('desplazar', 'scroll')], ['^E', tr('foco', 'focus')], ['^L', tr('ocultar chat', 'hide chat')], ['^Q', tr('salir', 'quit')]]
    : [['^L', 'Claude'], ['^S', tr('guardar', 'save')], ['^R', tr('ejecutar', 'run')], ['^T', tr('terminal', 'terminal')], ['^P', tr('archivo', 'file')], ['^F', tr('buscar', 'find')], ['^E', tr('foco', 'focus')], ['F1', tr('ayuda', 'help')], ['^Q', tr('salir', 'quit')]];
  return seg(hints.flatMap(([k, d]) => [[' ' + k + ' ', P + fg(C.accent) + B], [d + '  ', P + fg(C.dim)]]), w, P);
}
function render() {
  renderQueued = false;
  if (S.waitKey) return;
  const { w, h, H, sw, ex, ew, cw, EH, PH } = dims();
  const b = buf();
  if (b) ensureVisible(b);
  const rows = H - 1;
  if (S.tsel < S.tscroll) S.tscroll = S.tsel;
  if (S.tsel >= S.tscroll + rows) S.tscroll = S.tsel - rows + 1;
  const clines = cw ? chatLines(cw) : [];
  CH.scroll = clamp(CH.scroll, 0, Math.max(0, clines.length - (cw ? H - 2 - inputLines(cw, H).length : H - 3)));
  // ?2026h…?2026l: la terminal pinta el cuadro completo de una vez (sin parpadeo del cursor ni restos a medio dibujar)
  let o = '\x1b[?2026h\x1b[?25l\x1b[1;1H' + tabBar(w);
  for (let r = 0; r < H; r++) {
    o += `\x1b[${r + 2};1H`;
    if (S.sidebar) o += sideRow(r, sw) + bg(C.panel) + fg(C.border) + '│';
    o += r < EH ? editorRow(r, ew, EH) : termRow(r - EH, ew, PH);
    if (cw) o += bg(C.panel) + fg(S.focus === 'chat' ? C.accent : C.border) + '│' + chatRow(r, cw, H, clines);
  }
  o += `\x1b[${h - 1};1H` + statusBar(w) + `\x1b[${h};1H` + msgBar(w);
  if (S.prompt) o += `\x1b[${h};${Math.min(w, S.prompt.label.length + S.prompt.value.length + 2)}H\x1b[?25h`;
  else if (cw && S.focus === 'chat') {
    o += `\x1b[${H + 1};${ex + ew + 2 + 3 + Math.min(inputLines(cw, H).slice(-1)[0].length, cw - 4)}H\x1b[?25h`;
  } else if (b && S.focus === 'editor' && !S.help && b.cy >= b.sy && b.cy < b.sy + EH) {
    const { gw } = edGeom(b, ew);
    o += `\x1b[${b.cy - b.sy + 2};${ex + gw + vcol(b.lines[b.cy], b.cx) - b.sx + 1}H\x1b[?25h`;
  }
  process.stdout.write(o + '\x1b[?2026l');
}
let renderQueued = false;
function requestRender() { if (!renderQueued) { renderQueued = true; setImmediate(render); } }

// ═══════════════════════ imágenes ═══════════════════════
// Alt+V pega una imagen del portapapeles; arrastrar un archivo de imagen a la terminal también funciona.
// Carpeta temporal privada de esta sesión (0700): en Linux /tmp es compartido por todos los usuarios
let PRIV_DIR = null;
function privDir() {
  if (!PRIV_DIR) { PRIV_DIR = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cli-claude-')); try { fs.chmodSync(PRIV_DIR, 0o700); } catch {} }
  return PRIV_DIR;
}
const IMG_DIR_LAZY = () => privDir();
const IMG_RE = /\.(png|jpe?g|gif|webp|bmp)$/i;
function pasteImage() {
  const file = path.join(IMG_DIR_LAZY(), `imagen-${Date.now()}.png`);
  let ok = false;
  try {
    if (IS_WIN) {
      const ps = `Add-Type -AssemblyName System.Windows.Forms; $i=[Windows.Forms.Clipboard]::GetImage(); if ($i) { $i.Save('${file.replace(/'/g, "''")}', [Drawing.Imaging.ImageFormat]::Png); 'ok' }`;
      ok = /ok/.test(spawnSync(POWERSHELL, ['-NoProfile', '-STA', '-Command', ps], { encoding: 'utf8', windowsHide: true, timeout: 10000 }).stdout || '');
    } else if (process.platform === 'darwin') {
      const r = spawnSync('osascript', ['-e', `try\nset d to the clipboard as «class PNGf»\nset f to open for access POSIX file "${file}" with write permission\nwrite d to f\nclose access f\nreturn "ok"\nend try`], { encoding: 'utf8', timeout: 10000 });
      ok = /ok/.test(r.stdout || '');
    } else {
      for (const [cmd, args] of [['wl-paste', ['-t', 'image/png']], ['xclip', ['-selection', 'clipboard', '-t', 'image/png', '-o']]]) {
        const r = spawnSync(cmd, args, { timeout: 10000, maxBuffer: 64 << 20 });
        if (r.status === 0 && r.stdout && r.stdout.length > 100) { fs.writeFileSync(file, r.stdout); ok = true; break; }
      }
    }
  } catch {}
  if (!ok || !fs.existsSync(file)) return flash(IS_WIN || process.platform === 'darwin' ? 'No hay una imagen en el portapapeles · copia una captura (Win+Shift+S) y vuelve a Alt+V' : 'No hay imagen en el portapapeles (o falta wl-paste / xclip)');
  CH.imgN = (CH.imgN || 0) + 1;
  addToken(`[Imagen ${CH.imgN}]`, { img: file });
  flash(tr('Imagen agregada · Backspace la quita · escribe tu mensaje y Enter', 'Image added · Backspace removes it · type your message and press Enter'));
}
// Etiquetas dentro del texto del chat ([Imagen 1], [app.js:10-20]): Backspace las borra completas
CH.tokens = {};
function addToken(tok, data) {
  CH.tokens[tok] = data;
  CH.input += (CH.input && !CH.input.endsWith(' ') ? ' ' : '') + tok + ' ';
  S.chat = true; S.focus = 'chat';
}
function sendSelectionToClaude() { // Ctrl+K: manda a Claude el código seleccionado (o la línea actual)
  const b = buf();
  if (!b) return flash(tr('Abre un archivo y selecciona código para mandarlo a Claude', 'Open a file and select code to send it to Claude'));
  const r = selRange(b);
  const from = r ? r.a.y + 1 : b.cy + 1, to = r ? (r.z.x === 0 && r.z.y > r.a.y ? r.z.y : r.z.y + 1) : b.cy + 1;
  const code = r ? selText(b) : b.lines[b.cy];
  addToken(`[${path.basename(b.path)}:${from}${to !== from ? '-' + to : ''}]`, { code, file: b.path, from, to });
  b.anchor = null;
  flash(tr('Código agregado al chat · escribe qué quieres que haga y Enter', 'Code added to the chat · type what you want done and press Enter'));
}
function topMatches(q, n) {
  q = q.toLowerCase().trim();
  if (!S.files) S.files = indexFiles();
  const res = [];
  for (const f of S.files) {
    const fl = f.toLowerCase(), base = path.basename(fl);
    let s;
    if (!q) s = 5; else if (base.startsWith(q)) s = 0; else if (base.includes(q)) s = 1; else if (fl.includes(q)) s = 2;
    else { let j = 0; for (let i = 0; i < fl.length && j < q.length; i++) if (fl[i] === q[j]) j++; s = j === q.length ? 3 : -1; }
    if (s >= 0) res.push([s + fl.length / 10000, f]);
  }
  return res.sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
}
function takeImagePaths(text) { // rutas de imágenes arrastradas a la terminal → adjuntos
  const found = [];
  const rest = text.replace(/"([^"]+)"|'([^']+)'|(\S+)/g, (m, a, b, c) => {
    const p = (a || b || c || '').replace(/^file:\/\//, '');
    if (IMG_RE.test(p) && fs.existsSync(p)) { found.push(path.resolve(p)); return ''; }
    return m;
  }).replace(/[ \t]{2,}/g, ' ').trim();
  return { found, rest: found.length ? rest : text };
}

// ═══════════════════ control remoto: el mismo chat en el IDE y en la app de Claude ═══════════════════
// Mientras está encendido hay un solo proceso de Claude que se queda abierto. Lo que escribes aquí entra
// por él, y lo que escribes en el celular sale por él: es la misma conversación, sin copias.
const RC = { proc: null, url: '', state: '', session: null, sent: new Set(), mode: null, model: null, stopping: false };
const rcSend = o => { try { RC.proc && RC.proc.stdin.write(JSON.stringify(o) + '\n'); } catch {} };
const rcControl = (id, request) => rcSend({ type: 'control_request', request_id: id, request });
function rcReset() { // suelta el proceso (si sigue vivo se cierra solo al terminar su entrada)
  const p = RC.proc;
  if (!p) return;
  rcControl('off', { subtype: 'remote_control', enabled: false });
  RC.proc = null; RC.url = ''; RC.state = ''; RC.session = null; RC.sent.clear();
  if (CH.proc === p) { CH.proc = null; CH.status = ''; }
  try { p.stdin.end(); } catch {}
  setTimeout(() => { try { p.kill(); } catch {} }, 3000).unref();
}
function rcFail(msg) { rcReset(); CH.msgs.push({ role: 'error', text: msg }); requestRender(); }
function startRemote(name) {
  if (RC.proc) return RC.url ? showRemote() : flash(tr('El control remoto ya se está iniciando…', 'Remote control is already starting…'));
  if (CH.proc) return flash(tr('Espera a que Claude termine para encender el control remoto', 'Wait for Claude to finish before turning on remote control'));
  if (!trustedFolder()) return;
  const rcName = String(name || 'CLI Claude · ' + path.basename(S.root)).replace(/^-+/, '').slice(0, 80) || 'CLI Claude';
  const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--replay-user-messages', '--permission-mode', CH.mode];
  if (CH.session && SAFE_ID.test(CH.session)) args.push('--resume', CH.session);
  if (CH.model && SAFE_ID.test(CH.model)) args.push('--model', CH.model);
  for (const d of new Set([privDir(), ...extraDirs()])) args.push('--add-dir', quote(d));
  let p;
  try { p = claudeSpawn(args, { cwd: S.home, detached: !IS_WIN }); }
  catch (e) { return CH.msgs.push({ role: 'error', text: e.message }); }
  Object.assign(RC, { proc: p, url: '', state: 'iniciando', session: CH.session, mode: CH.mode, model: CH.model, name: rcName });
  CH.msgs.push({ role: 'tool', text: tr('Encendiendo el control remoto…', 'Turning on remote control…') });
  let acc = '', err = '';
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', d => {
    acc += d;
    let i;
    while ((i = acc.indexOf('\n')) >= 0) {
      const line = acc.slice(0, i); acc = acc.slice(i + 1);
      if (line.trim() && RC.proc === p) { try { rcEvent(JSON.parse(line)); } catch {} }
    }
    requestRender();
  });
  p.stderr.on('data', d => { err = (err + d).slice(-2000); });
  p.stdin.on('error', () => {});
  p.on('error', e => { if (RC.proc === p) rcFail(tr('No pude iniciar claude: ', 'Could not start claude: ') + e.message); });
  p.on('close', () => { if (RC.proc === p) rcFail(tr('El control remoto se apagó: ', 'Remote control stopped: ') + (err.trim().split('\n').pop() || tr('claude terminó', 'claude exited'))); });
  setTimeout(() => { if (RC.proc === p && !RC.url) rcFail(tr('El control remoto no respondió en 30 segundos', 'Remote control did not answer in 30 seconds')); }, 30000).unref();
  rcControl('init', { subtype: 'initialize' });
}
function rcBusy() { // empieza un turno (lo pediste aquí o desde el celular)
  if (CH.proc) return;
  CH.proc = RC.proc; CH.status = ''; CH.gotResult = false; RC.stopping = false;
  Object.assign(TURN, { start: Date.now(), out: 0, base: 0, est: 0, word: WORDSL()[Math.floor(Math.random() * WORDSL().length)] });
}
function rcTurnEnd() {
  CH.proc = null; CH.status = '';
  collectReview();
  if (Date.now() - TURN.start > 10000 && !SNAPSHOT) process.stdout.write('\x07');
  if (CH.queue.length) setTimeout(() => { if (!CH.proc && CH.queue.length) { CH.input = CH.queue.shift(); sendChat(); requestRender(); } }, 50);
  reloadFromDisk();
}
function rcTurn(sent) { // un mensaje escrito en el IDE, por el mismo proceso que ve el celular
  if (CH.mode !== RC.mode) { RC.mode = CH.mode; rcControl('mode', { subtype: 'set_permission_mode', mode: CH.mode }); }
  if (CH.model && CH.model !== RC.model) { RC.model = CH.model; rcControl('model', { subtype: 'set_model', model: CH.model }); }
  rcBusy();
  CH.curCp = CH.checkpoints[sent] = {};
  const uuid = require('crypto').randomUUID();
  RC.sent.add(uuid);
  rcSend({ type: 'user', uuid, session_id: CH.session || '', parent_tool_use_id: null, message: { role: 'user', content: sent } });
}
function rcEvent(e) {
  if (e.type === 'control_response') {
    const r = e.response || {};
    if (r.request_id === 'init') return rcControl('on', { subtype: 'remote_control', enabled: true, name: RC.name });
    if (r.request_id !== 'on') return;
    const url = r.subtype === 'success' && r.response && r.response.session_url;
    if (!url) return rcFail(tr('No pude encender el control remoto: ', 'Could not turn on remote control: ') + (r.error || tr('sin dirección', 'no address')));
    RC.url = url; RC.state = 'activo';
    return showRemote();
  }
  if (e.type === 'control_request') // nada que autorizar desde aquí: se contesta para no dejarlo esperando
    return rcSend({ type: 'control_response', response: { subtype: 'error', request_id: e.request_id, error: 'no disponible en CLI Claude' } });
  if (e.type === 'user' && e.message && !e.parent_tool_use_id && !e.isSynthetic) {
    const c = e.message.content;
    const toolResult = Array.isArray(c) && c.some(x => x.type === 'tool_result');
    if (!toolResult) {
      if (e.uuid && RC.sent.has(e.uuid)) return; // es el eco de lo que escribiste aquí
      const text = (typeof c === 'string' ? c : (c || []).map(x => x.type === 'text' ? x.text : x.type === 'image' ? '[imagen]' : '').join('\n')).trim();
      if (!text || text.startsWith('<') || text.startsWith('[Request interrupted')) return;
      CH.msgs.push({ role: 'user', text }); CH.scroll = 0; S.start = null;
      return rcBusy();
    }
  }
  if (e.type === 'stream_event' || e.type === 'assistant') rcBusy();
  if (e.type === 'result' && RC.stopping) e.is_error = false; // lo detuviste tú: no es un error
  onClaudeEvent(e);
  if (e.session_id) RC.session = e.session_id;
  if (e.type === 'result') rcTurnEnd();
}
function showRemote() {
  CH.msgs.push({ role: 'remote', text: RC.url });
}
function stopRemote() {
  if (!RC.proc) return flash(tr('El control remoto no está encendido', 'Remote control is not on'));
  rcReset();
  CH.msgs.push({ role: 'tool', text: tr('Control remoto apagado. La conversación sigue aquí.', 'Remote control off. The conversation stays here.') });
}

// ═══════════════════════ skills ═══════════════════════
function parseSkill(file) {
  try {
    const t = fs.readFileSync(file, 'utf8').slice(0, 4000);
    const fm = t.match(/^---\s*\n([\s\S]*?)\n---/);
    const get = k => { const m = fm && fm[1].match(new RegExp('^' + k + ':\\s*(.*)$', 'm')); return m ? m[1].replace(/^["']|["']$/g, '').trim() : ''; };
    return { name: get('name') || path.basename(path.dirname(file)), desc: get('description') };
  } catch { return null; }
}
function listSkills() {
  const out = [], seen = new Set();
  const scan = (dir, group, prefix, depth = 0) => {
    for (const e of readDir(dir)) {
      if (!e.isDirectory()) continue;
      const p = path.join(dir, e.name), f = path.join(p, 'SKILL.md');
      if (fs.existsSync(f)) {
        const s = parseSkill(f);
        const name = (prefix ? prefix + ':' : '') + (s ? s.name : e.name);
        if (s && !seen.has(name)) { seen.add(name); out.push({ name, desc: s.desc, group }); }
      } else if (depth < 1) scan(p, group, prefix, depth + 1);
    }
  };
  const home = require('os').homedir();
  scan(path.join(S.home, '.claude', 'skills'), 'Del proyecto');
  scan(path.join(home, '.claude', 'skills'), 'Tuyas');
  const plug = path.join(home, '.claude', 'plugins');
  const walk = (d, depth) => { // busca carpetas .../<plugin>/skills
    if (depth > 6) return;
    for (const e of readDir(d)) {
      if (!e.isDirectory()) continue;
      const p = path.join(d, e.name);
      if (e.name === 'skills') scan(p, 'De plugins', path.basename(d));
      else walk(p, depth + 1);
    }
  };
  walk(plug, 0);
  return out;
}
function openSkills() {
  const sk = listSkills();
  S.skillNames = new Set(sk.map(s => s.name.toLowerCase()));
  if (!sk.length) return CH.msgs.push({ role: 'tool', text: 'No encontré skills. Crea una en ~/.claude/skills/<nombre>/SKILL.md, o pídeme: "créame una skill que…".' });
  openPicker('Skills', sk.map(s => ({ group: s.group, title: '/' + s.name, sub: s.desc.slice(0, 160) || tr('sin descripción', 'no description'), s })), x => {
    S.picker = null; CH.input = '/' + x.s.name + ' '; S.focus = 'chat';
    flash(tr('Escribe qué quieres que haga la skill y presiona Enter', 'Type what you want the skill to do and press Enter'));
  });
}

// ═══════════════════════ tokens y consejos para gastar menos ═══════════════════════
const fmtK = n => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k' : String(n);
const TOK = { ctx: 0, total: 0, tipsShown: new Set(), turns: 0 };
function onUsage(e) {
  const u = e.usage || {};
  const spent = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.output_tokens || 0);
  const cached = u.cache_read_input_tokens || 0;
  TOK.total += spent; TOK.turns++;
  CH.msgs.push({ role: 'usage', text: `${fmtK(spent)} tokens nuevos${cached ? ` · ${fmtK(cached)} reutilizados de caché` : ''} · contexto ${fmtK(TOK.ctx)}` });
  const tip = (id, text) => { if (!TOK.tipsShown.has(id)) { TOK.tipsShown.add(id); CH.msgs.push({ role: 'tip', text }); } };
  if (TOK.ctx > 150000) tip('ctx150', `La conversación ya ocupa ${fmtK(TOK.ctx)} de contexto: cada mensaje la vuelve a enviar completa. Usa /compact para resumirla o /nuevo si cambias de tema.`);
  else if (TOK.ctx > 70000) tip('ctx70', `Llevas ${fmtK(TOK.ctx)} de contexto. Si ya terminaste esta tarea, /nuevo empieza limpio y gasta mucho menos.`);
  if (CH.model === 'opus' && TOK.lastPromptLen < 80 && !TOK.usedTools) tip('model', 'Para preguntas cortas, Sonnet o Haiku responden igual de bien y gastan menos. Cámbialo con /modelo.');
}
const TIPS = [
  'Un tema por conversación: cuando termines una tarea, /nuevo. Cada mensaje reenvía toda la conversación.',
  '/compact resume la conversación cuando ya es larga, sin perder lo importante.',
  'Di exactamente qué archivo y qué función: "en src/app.js, la función calcular…" evita que Claude lea de más.',
  'Para cambios simples usa Haiku o Sonnet (/modelo); deja Opus para lo difícil.',
  'Abre CLI Claude en la carpeta del proyecto, no en todo el disco: así no busca en miles de archivos.',
  'Pide varias cosas relacionadas en un solo mensaje en vez de una por una.',
  'Un CLAUDE.md corto con lo esencial del proyecto (/init) evita que Claude lo redescubra cada vez.',
];
function showTips() {
  CH.msgs.push({ role: 'tip', text: `Esta sesión: ${fmtK(TOK.total)} tokens en ${TOK.turns} respuesta(s) · contexto actual ${fmtK(TOK.ctx)}` });
  for (const t of TIPS) CH.msgs.push({ role: 'tip', text: t });
}

// ═══════════════════════ rendimiento ═══════════════════════
const PERF = { rss: process.memoryUsage().rss, cpu: 0, last: process.cpuUsage(), lastT: Date.now() };
setInterval(() => {
  const now = Date.now(), c = process.cpuUsage(PERF.last);
  PERF.cpu = ((c.user + c.system) / 1000) / (now - PERF.lastT) * 100;
  PERF.last = process.cpuUsage(); PERF.lastT = now; PERF.rss = process.memoryUsage().rss;
}, 2000).unref();
const mb = n => (n / 1048576).toFixed(0) + ' MB';
function showPerf() {
  const m = process.memoryUsage();
  CH.msgs.push({ role: 'tip', text: `CLI Claude usa ${mb(m.rss)} de RAM (${mb(m.heapUsed)} de JavaScript) · CPU ${PERF.cpu.toFixed(1)}% · ${S.bufs.length} archivo(s) abierto(s) · encendido hace ${ago(Date.now() - process.uptime() * 1000)}` });
  CH.msgs.push({ role: 'tip', text: 'Mientras Claude responde, el proceso "claude" usa su propia memoria aparte; se cierra solo al terminar cada respuesta.' });
}

// ═══════════════════════ git en el explorador ═══════════════════════
let gitTimer = null;
// Un repo descargado puede traer en .git/config un programa que Git ejecuta en cada `git status`
// (core.fsmonitor). Como el IDE consulta Git solo al abrir una carpeta, eso se desactiva siempre.
const GIT_SAFE = ['-c', 'core.fsmonitor=false', '-c', 'core.untrackedCache=false'];
function refreshGit() {
  clearTimeout(gitTimer);
  gitTimer = setTimeout(() => {
    const ex = require('child_process').execFile;
    ex(which('git'), [...GIT_SAFE, '-C', S.root, 'rev-parse', '--show-toplevel'], { windowsHide: true, timeout: 5000 }, (e, top) => {
      if (e) { S.git = new Map(); return requestRender(); }
      top = String(top).trim();
      // un .git traído en un zip puede definir filtros que `git status` ejecuta: ahí no se consulta
      try { if (/^\s*\[filter\s/m.test(fs.readFileSync(path.join(top, '.git', 'config'), 'utf8'))) { S.git = new Map(); return requestRender(); } } catch {}
      ex(which('git'), [...GIT_SAFE, '-C', S.root, 'status', '--porcelain', '-uall'], { windowsHide: true, timeout: 8000, maxBuffer: 8 << 20 }, (e2, out) => {
        const g = new Map();
        if (!e2) for (const line of String(out).split('\n')) {
          if (line.length < 4) continue;
          const code = line.slice(0, 2), file = line.slice(3).split(' -> ').pop().replace(/^"|"$/g, '');
          const st = code.includes('?') || code.includes('A') ? 'U' : code.includes('D') ? 'D' : 'M';
          let p = path.resolve(top, file);
          g.set(p, st);
          while (isInside(p, S.root) && p !== S.root) { p = path.dirname(p); if (!g.has(p)) g.set(p, 'M'); }
        }
        S.git = g; requestRender();
      });
      // rama, servidor (GitHub, Gitea, GitLab…) y commits por subir/bajar
      ex(which('git'), [...GIT_SAFE, '-C', S.root, 'rev-parse', '--abbrev-ref', 'HEAD'], { windowsHide: true, timeout: 5000 }, (e3, br) => {
        const info = { branch: e3 ? '' : String(br).trim(), host: '', ahead: 0, behind: 0 };
        ex(which('git'), [...GIT_SAFE, '-C', S.root, 'remote', 'get-url', 'origin'], { windowsHide: true, timeout: 5000 }, (e4, url) => {
          url = e4 ? '' : String(url).trim();
          if (url) {
            const h = (url.match(/^[a-z]+:\/\/(?:[^@/]+@)?([^/:]+)/i) || url.match(/^[^@]+@([^:]+):/) || [])[1] || '';
            info.host = /github\.com$/i.test(h) ? 'GitHub' : /gitlab/i.test(h) ? 'GitLab' : /bitbucket/i.test(h) ? 'Bitbucket'
              : /codeberg/i.test(h) ? 'Codeberg' : /gitea/i.test(h + url) ? 'Gitea' : h;
          }
          ex(which('git'), [...GIT_SAFE, '-C', S.root, 'rev-list', '--left-right', '--count', 'HEAD...@{u}'], { windowsHide: true, timeout: 5000 }, (e5, out) => {
            if (!e5) { const [a, b2] = String(out).trim().split(/\s+/).map(Number); info.ahead = a || 0; info.behind = b2 || 0; }
            S.gitInfo = info.branch ? info : null; requestRender();
          });
        });
      });
    });
  }, 250);
}

// ═══════════════════════ marcas de lo que cambió Claude ═══════════════════════
// Diff de líneas con el algoritmo de Myers (el de `git diff`): exacto y rápido cuando hay pocos cambios,
// aunque el archivo tenga miles de líneas. Devuelve las líneas agregadas (índices en b), los puntos donde
// se borró algo (índices en b) y cuántas líneas se agregaron y quitaron.
function lineDiff(a, b) {
  let s = 0; while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let ea = a.length, eb = b.length; while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
  const A = a.slice(s, ea), Bm = b.slice(s, eb), n = A.length, m = Bm.length;
  const add = new Set(), del = new Set();
  let nAdd = 0, nDel = 0;
  const max = n + m, off = max + 1, MAXD = 600;
  const v = new Int32Array(2 * max + 3), trace = [];
  let found = n === 0 && m === 0;
  for (let d = 0; d <= Math.min(max, MAXD) && !found; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = (k === -d || (k !== d && v[off + k - 1] < v[off + k + 1])) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && A[x] === Bm[y]) { x++; y++; }
      v[off + k] = x;
      if (x >= n && y >= m) { found = true; break; }
    }
  }
  if (!found) { // demasiados cambios para marcarlos uno por uno: se marca el bloque completo
    for (let i = s; i < eb; i++) add.add(i);
    if (n) del.add(eb);
    return { add, del, nAdd: m, nDel: n };
  }
  let x = n, y = m;
  for (let d = trace.length - 1; d > 0; d--) {
    const vv = trace[d], k = x - y;
    const pk = (k === -d || (k !== d && vv[off + k - 1] < vv[off + k + 1])) ? k + 1 : k - 1;
    const px = vv[off + pk], py = px - pk;
    while (x > px && y > py) { x--; y--; } // deshacer la diagonal (líneas iguales)
    if (x === px) { add.add(s + py); nAdd++; } // se agregó la línea py de b
    else { del.add(s + py); nDel++; } // se quitó la línea px de a (justo antes de py en b)
    x = px; y = py;
  }
  return { add, del, nAdd, nDel };
}
if (process.argv.includes('--selftest-route')) { // usado por test/run.js: a qué camino manda el orquestador cada pedido
  console.log(JSON.stringify(JSON.parse(process.argv[process.argv.length - 1]).map(t => routeTask(t).kind))); process.exit(0);
}
if (process.argv.includes('--selftest-diff')) { // usado por test/run.js
  const base = Array.from({ length: 3000 }, (_, i) => 'linea ' + i);
  const lejos = base.slice(); lejos[10] = 'cambio A'; lejos[2900] = 'cambio B';
  const inserta = base.slice(); inserta.splice(100, 0, 'n1', 'n2', 'n3', 'n4', 'n5');
  const quita = base.slice(); quita.splice(50, 3);
  const r = [lineDiff(base, lejos), lineDiff(base, inserta), lineDiff(base, quita)].map(d => [d.nAdd, d.nDel, [...d.add].slice(0, 5)]);
  console.log(JSON.stringify(r)); process.exit(0);
}
const toLines = buf => buf === null || buf === undefined ? [] : buf.toString('utf8').replace(/^﻿/, '').split(/\r?\n/);
function markChanges(p, beforeThisEdit) {
  const before = CH.turnStart[p];
  const b = S.bufs.find(x => x.path === p);
  if (!b || before === undefined) return null;
  b.marks = lineDiff(toLines(before), b.lines); // barras verdes: todo lo que cambió en esta respuesta
  if (beforeThisEdit === undefined) return null;
  const d = lineDiff(toLines(beforeThisEdit), b.lines); // +N −N: solo esta edición
  return { add: d.nAdd, del: d.nDel };
}

// ═══════════════════════ revisar cambios de Claude: aceptar / rechazar ═══════════════════════
const REVIEW = new Map(); // ruta → contenido antes de que Claude lo tocara (null = el archivo no existía)
function collectReview() {
  const changed = [];
  for (const [p, before] of Object.entries(CH.turnStart)) {
    let now = null;
    try { now = fs.existsSync(p) ? fs.readFileSync(p) : null; } catch {}
    const same = (before === null && now === null) || (before && now && Buffer.compare(before, now) === 0);
    if (same) continue;
    if (!REVIEW.has(p)) REVIEW.set(p, before);
    changed.push(p);
  }
  // Sin avisos: Claude hace los cambios directo. Si alguno no te gusta: /rewind, /rechazar o Alt+R en el archivo.
  return changed;
}
function acceptChange(p) {
  REVIEW.delete(p);
  const b = S.bufs.find(x => x.path === p);
  if (b) b.marks = null;
}
function rejectChange(p) {
  if (!REVIEW.has(p)) return;
  const before = REVIEW.get(p);
  try {
    if (before === null) { if (fs.existsSync(p)) fs.unlinkSync(p); }
    else fs.writeFileSync(p, before);
  } catch (e) { return flash('✗ ' + e.message); }
  REVIEW.delete(p);
  const i = S.bufs.findIndex(x => x.path === p);
  if (i >= 0) {
    if (before === null) { S.bufs.splice(i, 1); S.cur = Math.min(S.cur, S.bufs.length - 1); }
    else { S.bufs[i].dirty = false; S.bufs[i].marks = null; }
  }
  reloadFromDisk();
}
function reviewKey(accept) {
  const b = buf();
  if (!b || !REVIEW.has(b.path)) return flash(REVIEW.size ? tr('Este archivo no tiene cambios pendientes · /revisar', 'This file has no pending changes · /revisar') : tr('No hay cambios de Claude por revisar', 'No Claude changes to review'));
  const name = path.basename(b.path);
  accept ? acceptChange(b.path) : rejectChange(b.path);
  flash(accept ? `${tr('✓ Cambios aceptados en', '✓ Changes accepted in')} ${name}` : `${tr('↺ Cambios rechazados:', '↺ Changes rejected:')} ${name} ${tr('volvió a como estaba', 'went back to how it was')}`);
}
function openReview() {
  if (!REVIEW.size) return flash(tr('No hay cambios de Claude por revisar', 'No Claude changes to review'));
  openPicker(tr('Cambios de Claude', 'Claude changes'), [...REVIEW.keys()].map(p => ({ title: path.relative(S.root, p) || p, sub: REVIEW.get(p) === null ? tr('archivo nuevo', 'new file') : 'modificado · Enter para verlo', p })), x => {
    S.picker = null; openFile(x.p); reveal(x.p);
    const b = buf(); if (b && CH.turnStart[x.p] !== undefined) markChanges(x.p);
    S.focus = 'editor';
  });
}

// ═══════════════════════ buscar en todo el proyecto (Alt+F) ═══════════════════════
function searchProject(q) {
  if (!q) return;
  S.files = indexFiles();
  const ql = q.toLowerCase(), items = [];
  for (const f of S.files) {
    const p = path.join(S.root, f);
    let text;
    try { if (fs.statSync(p).size > 1024 * 1024) continue; const raw = fs.readFileSync(p); if (raw.subarray(0, 4000).includes(0)) continue; text = raw.toString('utf8'); } catch { continue; }
    if (!text.toLowerCase().includes(ql)) continue;
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length && items.length < 300; i++) {
      const x = lines[i].toLowerCase().indexOf(ql);
      if (x >= 0) items.push({ group: f.replace(/\\/g, '/'), title: `${i + 1}:  ${lines[i].trim().slice(0, 120)}`, sub: '', p, y: i, x });
    }
    if (items.length >= 300) break;
  }
  if (!items.length) return flash(`Sin resultados para "${q}" en el proyecto`);
  openPicker(`"${q}" · ${items.length}${items.length >= 300 ? '+' : ''} resultados`, items, it => {
    S.picker = null; openFile(it.p); reveal(it.p);
    const b = buf(); if (b) { b.cy = it.y; b.cx = it.x; b.want = it.x; S.match = { b, y: it.y, x: it.x, len: q.length }; }
    S.focus = 'editor';
  });
}

// /copiar: el último bloque de código de la respuesta de Claude
function copyLastCode() {
  for (let i = CH.msgs.length - 1; i >= 0; i--) {
    if (CH.msgs[i].role !== 'assistant') continue;
    const blocks = [...CH.msgs[i].text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)];
    if (blocks.length) { const code = blocks[blocks.length - 1][1].replace(/\n$/, ''); setClipboard(code); return flash(`✓ Copiado el último código de Claude (${code.split('\n').length} líneas)`); }
  }
  flash(tr('No hay bloques de código en las respuestas de Claude', "There are no code blocks in Claude's replies"));
}

// ═══════════════════════ mouse ═══════════════════════
// Separa las secuencias SGR del mouse (ESC[<b;x;yM) del resto del teclado.
function splitMouse(s) {
  s = s.replace(/\x1b\[<(\d+);(\d+);(\d+)([mM])/g, (_, b, x, y, t) => { try { onMouse(+b, +x, +y, t === 'm'); } catch {} return ''; });
  const cut = s.lastIndexOf('\x1b[<'); // secuencia partida entre dos lecturas
  if (cut >= 0 && !/[mM]/.test(s.slice(cut))) return { text: s.slice(0, cut), pend: s.slice(cut) };
  return { text: s, pend: '' };
}
function placeCursor(b, x, y) { // posición del mouse → línea y columna del archivo
  const { ex, ew, EH } = dims(), { gw } = edGeom(b, ew);
  const r = clamp(y - 2, 0, EH - 1);
  b.cy = clamp(b.sy + r, 0, b.lines.length - 1);
  const target = Math.max(0, x - 1 - ex - gw + b.sx), line = b.lines[b.cy];
  let cx = 0; while (cx < line.length && vcol(line, cx + 1) <= target) cx++;
  b.cx = cx; b.want = cx; b.free = false;
}
function onMouse(btn, x, y, release) {
  if (S.waitKey) return;
  if (release) { S.drag = false; return; }
  if ((btn & 32) && !(btn & 64)) { // arrastrar con el botón presionado: seleccionar
    const b = buf();
    if (S.drag && b) { placeCursor(b, x, y); requestRender(); }
    return;
  }
  const { H, sw, ex, ew, cw, EH, PH } = dims();
  let pane = S.sidebar && x <= sw ? 'tree' : x <= ex + ew ? 'editor' : cw ? 'chat' : 'editor';
  if (pane === 'editor' && TERM.visible && y - 2 >= EH && !(btn & 64)) { S.focus = 'term'; return requestRender(); }
  if (btn & 64) { // rueda
    const d = (btn & 1) ? 3 : -3;
    if (pane === 'chat') CH.scroll = Math.max(0, CH.scroll - d);
    else if (pane === 'tree') S.tsel = clamp(S.tsel + d, 0, Math.max(0, S.tree.length - 1));
    else { // la rueda mueve la vista, no el cursor
      const b = buf();
      if (TERM.visible && y - 2 >= EH) TERM.scroll = clamp(TERM.scroll - d, 0, Math.max(0, TERM.lines.length - PH + 1));
      else if (b) { b.sy = clamp(b.sy + d, 0, Math.max(0, b.lines.length - EH)); b.free = true; }
    }
    return requestRender();
  }
  if ((btn & 3) !== 0) return; // solo clic izquierdo
  if (y === 1) { // pestañas
    for (const t of S.tabHits || []) if (x >= t.x0 && x <= t.x1) { S.cur = t.i; S.focus = 'editor'; S.match = null; }
    return requestRender();
  }
  const r = y - 2;
  if (r < 0 || r >= H) return;
  if (pane === 'chat' && CH.shown && CH.shown[r] !== undefined && r <= H - 3) {
    const { text, id } = CH.shown[r];
    setClipboard(text);
    CH.copied = { id, at: Date.now() };
    setTimeout(requestRender, 4100).unref(); // el botón vuelve a "⧉ copiar"
    flash(tr(`✓ Copiado (${text.split('\n').length} línea(s))`, `✓ Copied (${text.split('\n').length} line(s))`));
    return requestRender();
  }
  if (pane === 'chat') { // diagnóstico: confirma que el clic llegó y en qué fila cayó
    flash(tr(`clic en el chat, fila ${y} · ${CH.shown && CH.shown[r] !== undefined ? 'botón ok' : 'aquí no hay botón'}`, `chat click, row ${y} · ${CH.shown && CH.shown[r] !== undefined ? 'button ok' : 'no button here'}`));
    return requestRender();
  }
  if (pane === 'tree') {
    S.focus = 'tree';
    if (r === 0) { if (S.hist.length) goBack(); return requestRender(); }
    const idx = S.tscroll + r - 1, it = S.tree[idx];
    if (it) { S.tsel = idx; if (it.isDir) toggleDir(it.p); else openFile(it.p); }
  } else if (pane === 'editor' && !buf() && S.start && S.start.length && !S.help) { // clic en una sesión del inicio
    const i = S.startHits && S.startHits[r - (S.startTop || 0)];
    if (i !== undefined) { if (S.focus === 'start' && S.startSel === i) return pickStart(i); S.startSel = i; S.focus = 'start'; }
  } else if (pane === 'editor') {
    const b = buf();
    if (!b || S.help) { S.focus = b ? 'editor' : S.focus; return requestRender(); }
    S.focus = 'editor';
    placeCursor(b, x, y);
    b.anchor = { y: b.cy, x: b.cx }; S.drag = true; // si arrastras, se selecciona desde aquí
  } else {
    S.focus = 'chat';
  }
  requestRender();
}

// Para pruebas: teclea una cadena como si fuera el usuario (\e = Esc, \r = Enter, \x7f = Backspace…)
function feedKeys(s) {
  const ks = new (require('stream').PassThrough)();
  readline.emitKeypressEvents(ks, { escapeCodeTimeout: 10 });
  ks.on('keypress', (str, key) => { try { onKey(str, key || {}); } catch (e) { flash('✗ ' + e.message); } });
  ks.write(s.replace(/\\e/g, '\x1b').replace(/\\r/g, '\r').replace(/\\x([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))));
}

// ─────────────────────── arranque ───────────────────────
const arg = process.argv.slice(2).find(a => !a.startsWith('-'));
const target = path.resolve(arg || '.');
if (fs.existsSync(target) && fs.statSync(target).isDirectory()) { S.root = target; buildTree(); }
else { S.root = path.dirname(target); buildTree(); openFile(target); reveal(target); }
S.home = S.root;
S.focus = 'chat';
// Al abrir sin un archivo: sesiones recientes en el panel central
if (!buf() && !process.env.CLI_CLAUDE_RESTORE && loadConfig().startScreen !== false) {
  try { S.start = listSessions().slice(0, 7); } catch { S.start = []; }
  S.startSel = 0;
  if (S.start.length) S.focus = 'start';
}
// Primera vez: tutorial corto (se recuerda en ~/.cli-claude.json)
if (!process.env.CLI_CLAUDE_RESTORE && !loadConfig().tutorialDone) { S.tut = { page: 0 }; S.focus = 'tut'; }
restoreState();

if (SNAPSHOT) {
  const size = (process.env.CLI_CLAUDE_SIZE || '').split('x').map(Number);
  if (size[0]) { process.stdout.columns = size[0]; process.stdout.rows = size[1]; }
  if (process.env.CLI_CLAUDE_FOCUS) S.focus = process.env.CLI_CLAUDE_FOCUS;
  if (process.env.CLI_CLAUDE_MOVIL) movilStart(process.env.CLI_CLAUDE_MOVIL);
  if (process.env.CLI_CLAUDE_INPUT) CH.input = process.env.CLI_CLAUDE_INPUT;
  if (process.env.CLI_CLAUDE_PICKER === 'resume') openResume();
  if (process.env.CLI_CLAUDE_PICKER === 'model') { CH.input = '/modelo'; sendChat(); }
  if (process.env.CLI_CLAUDE_RESUME) { openResume(); if (S.picker) { console.log('sesiones:', S.picker.items.length); const q = (process.env.CLI_CLAUDE_RESUME_Q || '').toLowerCase(); pickSession((S.picker.items.find(x => (x.title + x.sub).toLowerCase().includes(q)) || S.picker.items[0]).it); console.log('mensajes cargados:', CH.msgs.length, '· carpeta de la sesión:', S.home, '→ explorador:', S.root); process.exit(0); } }
  if (process.env.CLI_CLAUDE_OPEN) { const p = path.resolve(S.root, process.env.CLI_CLAUDE_OPEN); reveal(p); openFile(p); if (process.env.CLI_CLAUDE_FOCUS) S.focus = process.env.CLI_CLAUDE_FOCUS; }
  if (process.env.CLI_CLAUDE_OPEN2) { for (const f of process.env.CLI_CLAUDE_OPEN2.split(',')) openFile(path.resolve(S.root, f)); }
  if (process.env.CLI_CLAUDE_MOUSE) { render(); splitMouse(process.env.CLI_CLAUDE_MOUSE.replace(/\\e/g, '\x1b')); }
  if (process.env.CLI_CLAUDE_KEYS) feedKeys(process.env.CLI_CLAUDE_KEYS);
  if (process.env.CLI_CLAUDE_ASK) {
    CH.input = process.env.CLI_CLAUDE_ASK; sendChat();
    const t = setInterval(() => { if (!CH.proc && !S.themeBusy) { clearInterval(t);
      if (process.env.CLI_CLAUDE_MOUSE_AFTER) { // pruebas: clic ya con la respuesta en pantalla; espera a que el portapapeles termine
        render(); splitMouse(process.env.CLI_CLAUDE_MOUSE_AFTER.replace(/\\e/g, '\x1b'));
        return setTimeout(() => { render(); process.stdout.write(R + '\n'); process.exit(0); }, 3000);
      }
      if (process.env.CLI_CLAUDE_KEYS_AFTER) {
        feedKeys(process.env.CLI_CLAUDE_KEYS_AFTER);
        return setTimeout(() => { const w = setInterval(() => { if (!CH.proc) { clearInterval(w); render(); process.stdout.write(R + '\n'); process.exit(0); } }, 200); }, 300);
      }
      if (process.env.CLI_CLAUDE_REWIND) { openRewind(); S.picker.onPick(S.picker.items[0]); console.log('\nREWIND', JSON.stringify(CH.msgs.slice(-1)), 'input=', CH.input); process.exit(0); }
      render(); process.stdout.write(R + '\n'); process.exit(0); } }, 200);
  } else if (process.env.CLI_CLAUDE_WAIT) { setTimeout(() => { render(); process.stdout.write(R + '\n'); process.exit(0); }, +process.env.CLI_CLAUDE_WAIT); }
  else if (process.env.CLI_CLAUDE_GIT) { refreshGit(); setTimeout(() => { render(); process.stdout.write(R + '\n'); process.exit(0); }, 2500); }
  else setTimeout(() => { render(); process.stdout.write(R + '\n'); process.exit(0); }, process.env.CLI_CLAUDE_KEYS ? 300 : 0);
} else startInteractive();

function startInteractive() {
// Las secuencias del mouse se separan aquí; el resto del teclado pasa a readline por un stream intermedio.
const { PassThrough } = require('stream');
const keys = new PassThrough();
let pend = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', d => {
  const r = splitMouse(pend + d);
  pend = r.pend;
  if (r.text) keys.write(r.text);
});
readline.emitKeypressEvents(keys, { escapeCodeTimeout: 50 });
process.stdin.setRawMode(true);
process.stdin.resume();
S.keys = keys;
process.on('SIGINT', () => {}); // Ctrl+C mientras corre un comando no debe cerrar el editor
process.on('exit', () => {
  try { process.stdin.setRawMode(false); } catch {}
  if (PRIV_DIR) try { fs.rmSync(PRIV_DIR, { recursive: true, force: true }); } catch {} // imágenes pegadas y estado temporal
});
process.on('uncaughtException', e => { leaveScreen(); console.error(e); process.exit(1); });
keys.on('keypress', (str, key) => {
  try { onKey(str, key || {}); } catch (e) { flash('✗ ' + e.message); }
  requestRender();
});
process.stdout.on('resize', () => { if (!S.waitKey) process.stdout.write('\x1b[2J'); requestRender(); });
setInterval(() => { if (process.stdout._refreshSize) process.stdout._refreshSize(); }, 700).unref(); // emite 'resize' si cambió
enterScreen();
render();
setTimeout(() => checkUpdate(true), 1500);
}
