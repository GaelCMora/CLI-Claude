#!/usr/bin/env node
'use strict';
// Pruebas de CLI Claude sin dependencias: `npm test`
// Usan el modo de prueba (CLI_CLAUDE_SNAPSHOT), que dibuja una pantalla y sale. No llaman a Claude.
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const CLI = path.join(__dirname, '..', 'bin', 'cli-claude.js');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-claude-test-'));
const proj = path.join(tmp, 'proyecto');
fs.mkdirSync(path.join(proj, 'src'), { recursive: true });
fs.writeFileSync(path.join(proj, 'src', 'app.js'), Array.from({ length: 80 }, (_, i) => `const linea${i + 1} = ${i + 1}; // ñandú`).join('\n'));
fs.writeFileSync(path.join(proj, 'README.md'), '# Prueba\n');
const cfg = path.join(tmp, 'config.json');
// Las pruebas parten de un IDE ya usado (sin tutorial); la prueba del tutorial lo activa a propósito
function writeCfg(obj) { fs.writeFileSync(cfg, JSON.stringify({ lang: 'es', tutorialDone: true, ...obj })); }
writeCfg({});

let ok = 0, fail = 0;
function test(name, fn) {
  try { fn(); ok++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
const assert = (c, msg) => { if (!c) throw new Error(msg); };
function screen(env = {}) {
  const r = spawnSync(process.execPath, [CLI, proj], {
    encoding: 'utf8', timeout: 20000,
    env: { ...process.env, CLI_CLAUDE_SNAPSHOT: '1', CLI_CLAUDE_SIZE: '150x38', CLI_CLAUDE_CONFIG: cfg, ...env },
  });
  if (r.status !== 0) throw new Error('salió con código ' + r.status + ': ' + (r.stderr || '').slice(0, 300));
  let s = r.stdout;
  s = s.slice(s.lastIndexOf('\x1b[1;1H'));
  return s.split(/\x1b\[(?:\d+);1H/).map(x => x.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\x1b\][^\x07]*\x07/g, ''));
}
const editorFirstLine = rows => (rows[2] || '').slice(28).trim().split(/\s+/)[0];

console.log('\nCLI Claude · pruebas\n');

test('sin errores de sintaxis', () => {
  const r = spawnSync(process.execPath, ['--check', CLI], { encoding: 'utf8' });
  assert(r.status === 0, r.stderr);
});
test('la versión coincide con package.json', () => {
  const v = spawnSync(process.execPath, [CLI, '--version'], { encoding: 'utf8' }).stdout.trim();
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).version;
  assert(v === pkg, `cli dice ${v}, package.json dice ${pkg}`);
});
test('sin acentos dañados en el código ni la documentación', () => {
  for (const f of ['bin/cli-claude.js', 'README.md', 'CHANGELOG.md', 'package.json']) {
    const t = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert(!/Ã[\x80-\xBF¡-ÿ]|â€/.test(t), `${f} tiene caracteres dañados (UTF-8 mal convertido)`);
  }
});
test('no menciona marcas de otros editores', () => {
  for (const f of ['bin/cli-claude.js', 'README.md', 'CHANGELOG.md', 'CONTRIBUTING.md']) {
    const t = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert(!/vs ?code|visual studio|cursor\.(sh|com)/i.test(t), `${f} menciona otro editor`);
  }
});
test('cuenta bien las líneas agregadas y quitadas (archivo grande, cambios separados)', () => {
  const r = JSON.parse(spawnSync(process.execPath, [CLI, '--selftest-diff'], { encoding: 'utf8' }).stdout);
  assert(r[0][0] === 2 && r[0][1] === 2, `dos líneas cambiadas lejos: esperaba +2 −2, salió +${r[0][0]} −${r[0][1]}`);
  assert(JSON.stringify(r[0][2].sort((a, b) => a - b)) === '[10,2900]', 'marcó líneas equivocadas: ' + r[0][2]);
  assert(r[1][0] === 5 && r[1][1] === 0, `5 líneas insertadas: salió +${r[1][0]} −${r[1][1]}`);
  assert(r[2][0] === 0 && r[2][1] === 3, `3 líneas quitadas: salió +${r[2][0]} −${r[2][1]}`);
});
test('el orquestador manda lo chico directo y solo orquesta lo grande', () => {
  const cases = [
    ['qué hace esta función?', 'pregunta'], ['explícame el archivo abierto', 'pregunta'],
    ['cambia el color del botón a rojo', 'chica'], ['arregla el typo en la línea 20', 'chica'],
    ['por qué no funciona el login?', 'chica'],
    ['refactoriza todo el proyecto para usar módulos', 'grande'], ['implementa un sistema de usuarios con login', 'grande'],
  ];
  const r = JSON.parse(spawnSync(process.execPath, [CLI, '--selftest-route', JSON.stringify(cases.map(c => c[0]))], { encoding: 'utf8' }).stdout);
  cases.forEach(([q, want], i) => assert(r[i] === want, `"${q}" → ${r[i]}, esperaba ${want}`));
});
const movil = mode => JSON.parse(spawnSync(process.execPath, [path.join(__dirname, 'movil-client.js'), mode], { encoding: 'utf8', timeout: 30000 }).stdout);
test('/movil: clave de un solo uso, sin fugas y la foto llega a Claude', () => {
  const r = movil('casa');
  assert(r.page === 200 && r.csp && r.anon === 401, 'página o acceso sin clave: ' + [r.page, r.csp, r.anon]);
  assert(r.login === 200 && r.reuse === 401, 'la clave debe servir una sola vez: ' + [r.login, r.reuse]);
  assert(!r.leak && r.unchanged, 'la clave se filtra o se reenvía todo sin cambios');
  assert(r.slash === 400 && r.form === 415 && r.badImage === 400, 'aceptó algo que debía rechazar: ' + [r.slash, r.form, r.badImage]);
  assert(r.photo === 200 && r.attached, 'la foto no llegó a Claude');
});
test('/movil fuera: túnel, cookie segura y la clave se anula tras 5 fallos', () => {
  const r = movil('fuera');
  assert(r.screen.includes('https://prueba-de-test.trycloudflare.com'), 'no mostró la dirección del túnel');
  assert(r.anon === 401 && r.afterFive === 401, 'la clave seguía viva tras 5 fallos: ' + r.afterFive);
});
test('pasa los límites de uso al comando de "limitsCommand"', () => {
  if (process.platform !== 'win32') return;
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'lim-test-'));
  const out = path.join(dir, 'recibido.json'), sink = path.join(dir, 'sink.js'), claude = path.join(dir, 'claude.js');
  fs.writeFileSync(sink, "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>require('fs').writeFileSync(process.argv[2],d))");
  fs.writeFileSync(claude, "process.stdin.resume().on('end',()=>{console.log(JSON.stringify({type:'rate_limit_event',rate_limit_info:{unifiedWindows:{five_hour:{utilization:0.5}}}}));console.log(JSON.stringify({type:'result',usage:{}}))})");
  writeCfg({ limitsCommand: [process.execPath, sink, out] });
  screen({ CLI_CLAUDE_BIN: claude, CLI_CLAUDE_FOCUS: 'chat', CLI_CLAUDE_INPUT: 'hola', CLI_CLAUDE_KEYS: '\\r', CLI_CLAUDE_WAIT: '4000' });
  const got = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
  fs.rmSync(dir, { recursive: true, force: true });
  writeCfg({});
  assert(got && got.five_hour && got.five_hour.utilization === 0.5, 'el comando no recibió los límites');
});
test('pegar un párrafo no lo manda en pedazos, y Enter solo sí envía', () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'paste-test-'));
  const out = path.join(dir, 'prompt.txt'), claude = path.join(dir, 'claude.js');
  fs.writeFileSync(claude, "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{require('fs').appendFileSync(" + JSON.stringify(out) + ",d);console.log(JSON.stringify({type:'result',usage:{}}))})");
  const run = keys => screen({ CLI_CLAUDE_BIN: claude, CLI_CLAUDE_FOCUS: 'chat', CLI_CLAUDE_KEYS: keys, CLI_CLAUDE_WAIT: '2500' }).join('\n');
  const shown = run('primera linea\\r\\rsegunda linea\\rtercera linea\\r');
  assert(!fs.existsSync(out), 'mandó el párrafo sin que presionaras Enter');
  assert(['primera linea', 'segunda linea', 'tercera linea'].every(s => shown.includes(s)), 'no se ven las líneas pegadas');
  run('hola sola\\r');
  const sent = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  fs.rmSync(dir, { recursive: true, force: true });
  assert(sent.includes('hola sola'), 'Enter normal no envió');
});
test('los botones ⧉ copian el mensaje, el código y la tabla', () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'copy-test-'));
  const claude = path.join(dir, 'claude.js'), clip = path.join(dir, 'clip.txt');
  const reply = ['Hola **mundo**', '', '```js', 'const a = 1;', '```', '', '| A | B |', '|---|---|', '| **x** | y |'].join('\n');
  fs.writeFileSync(claude, "process.stdin.resume().on('end',()=>{const o=x=>console.log(JSON.stringify(x));o({type:'stream_event',event:{type:'content_block_start',index:0,content_block:{type:'text',text:''}}});o({type:'stream_event',event:{type:'content_block_delta',index:0,delta:{type:'text_delta',text:" + JSON.stringify(reply) + "}}});o({type:'result',usage:{}})})");
  const env = { CLI_CLAUDE_BIN: claude, CLI_CLAUDE_ASK: 'dame codigo', CLI_CLAUDE_CLIPBOARD: clip };
  const rows = screen(env);
  const click = label => {
    const y = rows.findIndex(l => l.includes(label)); // el índice ya es la fila de la terminal
    assert(y > 0, 'no aparece el botón ' + label);
    screen({ ...env, CLI_CLAUDE_MOUSE_AFTER: `\\e[<0;140;${y}M` });
    return fs.readFileSync(clip, 'utf8');
  };
  const y0 = rows.findIndex(l => l.includes('⧉ copiar tabla'));
  const after = screen({ ...env, CLI_CLAUDE_MOUSE_AFTER: `\\e[<0;140;${y0}M` }).join('\n');
  assert(after.includes('✓ copiado'), 'el botón no avisa que copió');
  const code = click('⧉ copiar código'), table = click('⧉ copiar tabla');
  const all = (() => { const y = rows.map(l => l.trimEnd().endsWith('⧉ copiar')).lastIndexOf(true); screen({ ...env, CLI_CLAUDE_MOUSE_AFTER: `\\e[<0;140;${y}M` }); return fs.readFileSync(clip, 'utf8'); })();
  fs.rmSync(dir, { recursive: true, force: true });
  assert(code === 'const a = 1;', 'código mal copiado: ' + JSON.stringify(code));
  assert(table === 'A\tB\nx\ty', 'tabla mal copiada: ' + JSON.stringify(table));
  assert(all === reply, 'mensaje mal copiado: ' + JSON.stringify(all));
});
test('control remoto: misma conversación en el IDE y en el celular', () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'rc-test-'));
  const claude = path.join(dir, 'claude.js'), log = path.join(dir, 'recibido.txt');
  fs.writeFileSync(claude, [
    "const fs=require('fs'),o=x=>console.log(JSON.stringify(x));let b='';",
    "fs.appendFileSync(" + JSON.stringify(log) + ",JSON.stringify(process.argv.slice(2))+'\\n');",
    "const say=t=>{o({type:'stream_event',event:{type:'content_block_delta',index:0,delta:{type:'text_delta',text:t}}});o({type:'result',session_id:'s1',usage:{}})};",
    "process.stdin.on('data',d=>{b+=d;let i;while((i=b.indexOf('\\n'))>=0){const m=JSON.parse(b.slice(0,i));b=b.slice(i+1);fs.appendFileSync(" + JSON.stringify(log) + ",JSON.stringify(m)+'\\n');",
    "if(m.type==='control_request'){const s=m.request.subtype;o({type:'control_response',response:{subtype:'success',request_id:m.request_id,response:s==='remote_control'?{session_url:'https://claude.ai/code/prueba'}:{}}})}",
    "if(m.type==='user'){o({type:'user',uuid:m.uuid,isReplay:true,message:m.message});say('respuesta al IDE. ');",
    "o({type:'user',uuid:'del-celular',message:{role:'user',content:'hola desde el celular'}});say('respuesta al celular')}}});",
  ].join(''));
  const out = screen({ CLI_CLAUDE_BIN: claude, CLI_CLAUDE_ASK: '/remote-control', CLI_CLAUDE_KEYS_AFTER: 'hola desde el ide\\r' }).join('\n');
  const got = fs.readFileSync(log, 'utf8');
  fs.rmSync(dir, { recursive: true, force: true });
  assert(!got.includes('--fork-session') && got.includes('--replay-user-messages'), 'no debe crear una copia');
  assert(got.includes('hola desde el ide'), 'el mensaje del IDE no entró por la sesión remota');
  assert(['claude.ai/code/prueba', 'hola desde el ide', 'respuesta al IDE', 'hola desde el celular', 'respuesta al celular'].every(s => out.includes(s)), 'falta algo en el chat');
  assert(out.split('hola desde el ide').length === 2, 'el eco duplicó tu mensaje');
});
test('con idioma inglés muestra el tutorial en inglés', () => {
  writeCfg({ lang: 'en', tutorialDone: false });
  const all = screen({ CLI_CLAUDE_FOCUS: '' }).join('\n');
  assert(all.includes('STEP 1 OF 5') && all.includes('Welcome to CLI Claude'), 'no salió en inglés');
});
test('la primera vez muestra el tutorial, avanza con → y se cierra con Esc', () => {
  writeCfg({ tutorialDone: false });
  let all = screen({ CLI_CLAUDE_FOCUS: '' }).join('\n');
  assert(all.includes('PASO 1 DE 5') && all.includes('Bienvenido a CLI Claude'), 'no aparece el paso 1');
  all = screen({ CLI_CLAUDE_FOCUS: '', CLI_CLAUDE_KEYS: '\\e[C\\e[C' }).join('\n');
  assert(all.includes('PASO 3 DE 5'), '→ no avanzó al paso 3');
  screen({ CLI_CLAUDE_FOCUS: '', CLI_CLAUDE_KEYS: '\\e' });
  assert(JSON.parse(fs.readFileSync(cfg, 'utf8')).tutorialDone === true, 'Esc no guardó que ya se vio');
  all = screen({ CLI_CLAUDE_FOCUS: '' }).join('\n');
  assert(!all.includes('PASO 1 DE 5'), 'volvió a salir el tutorial');
  writeCfg({});
});
test('dibuja la pantalla de bienvenida', () => {
  writeCfg(({ startScreen: false }));
  const rows = screen({ CLI_CLAUDE_FOCUS: 'tree' });
  writeCfg({});
  assert(rows.join('\n').includes('C L I   C L A U D E'), 'no aparece el logo');
});
test('al abrir muestra las sesiones recientes (si hay)', () => {
  // HOME falso con una conversación de ejemplo, para no depender de las conversaciones reales
  const home = path.join(tmp, 'home'), pdir = path.join(home, '.claude', 'projects', 'demo');
  fs.mkdirSync(pdir, { recursive: true });
  // la carpeta de la conversación no debe estar en la temporal (esas se ocultan a propósito)
  const fakeCwd = path.join(os.homedir(), 'proyecto-de-ejemplo-cli-claude');
  fs.writeFileSync(path.join(pdir, 'a1b2c3.jsonl'), JSON.stringify({ type: 'user', cwd: fakeCwd, sessionId: 'a1b2c3', message: { role: 'user', content: 'Arma una calculadora de prueba' } }) + '\n');
  const all = screen({ USERPROFILE: home, HOME: home, CLI_CLAUDE_FOCUS: '' }).join('\n');
  assert(all.includes('CONTINÚA DONDE TE QUEDASTE'), 'no aparece el panel de inicio');
  assert(all.includes('Arma una calculadora de prueba'), 'no aparece la sesión reciente');
});
test('abre un archivo con acentos y números de línea', () => {
  const rows = screen({ CLI_CLAUDE_OPEN: 'src/app.js', CLI_CLAUDE_FOCUS: 'editor' });
  const all = rows.join('\n');
  assert(all.includes('ñandú'), 'no muestra los acentos');
  assert(editorFirstLine(rows) === '1', 'no empieza en la línea 1');
});
test('la rueda del mouse desplaza 3 líneas por vuelta', () => {
  const rows = screen({ CLI_CLAUDE_OPEN: 'src/app.js', CLI_CLAUDE_FOCUS: 'editor', CLI_CLAUDE_MOUSE: '\\e[<65;60;10M\\e[<65;60;10M' });
  assert(editorFirstLine(rows) === '7', 'esperaba la línea 7 arriba, salió ' + editorFirstLine(rows));
});
test('clic en una pestaña cambia de archivo', () => {
  const rows = screen({ CLI_CLAUDE_OPEN: 'src/app.js', CLI_CLAUDE_OPEN2: 'README.md', CLI_CLAUDE_FOCUS: 'editor', CLI_CLAUDE_MOUSE: '\\e[<0;30;1M' });
  assert(rows[rows.length - 2].includes('app.js'), 'la pestaña activa no cambió');
});
test('la lista de comandos aparece y se filtra al escribir', () => {
  for (const [typed, c] of [['/res', '/resume'], ['/rew', '/rewind'], ['/tem', '/tema'], ['/rev', '/revisar'], ['/bus', '/buscar']]) {
    const all = screen({ CLI_CLAUDE_FOCUS: 'chat', CLI_CLAUDE_INPUT: typed }).join('\n');
    assert(all.includes(c), `al escribir ${typed} no aparece ${c}`);
  }
});
test('↑↓ recorre todos los comandos y la lista avanza', () => {
  const all = screen({ CLI_CLAUDE_FOCUS: 'chat', CLI_CLAUDE_INPUT: '/', CLI_CLAUDE_KEYS: '\\e[B'.repeat(12) }).join('\n');
  assert(/13 de \d+/.test(all), 'no muestra "13 de N"');
  assert(all.includes('▲'), 'la lista no avanzó');
  const sel = all.split('\n').find(l => l.includes('▸'));
  assert(sel && !sel.includes('/nuevo'), 'la selección no se movió');
});
test('@ sugiere archivos del proyecto', () => {
  const all = screen({ CLI_CLAUDE_FOCUS: 'chat', CLI_CLAUDE_INPUT: 'revisa @app' }).join('\n');
  assert(all.includes('@src/app.js'), 'no sugirió @src/app.js');
});
test('Shift+→ selecciona texto', () => {
  const rows = screen({ CLI_CLAUDE_OPEN: 'src/app.js', CLI_CLAUDE_FOCUS: 'editor', CLI_CLAUDE_KEYS: '\\e[1;2C'.repeat(5) });
  assert(rows[rows.length - 2].includes('5 caracteres seleccionados'), 'no reporta la selección');
});
test('Ctrl+K manda la selección al chat y Backspace borra la etiqueta completa', () => {
  const sel = '\\e[1;2B\\e[1;2B'; // Shift+↓ dos veces: líneas 1-2
  let all = screen({ CLI_CLAUDE_OPEN: 'src/app.js', CLI_CLAUDE_FOCUS: 'editor', CLI_CLAUDE_KEYS: sel + '\\x0b' }).join('\n');
  assert(all.includes('[app.js:1-2]'), 'no aparece la etiqueta [app.js:1-2] en el chat');
  all = screen({ CLI_CLAUDE_OPEN: 'src/app.js', CLI_CLAUDE_FOCUS: 'editor', CLI_CLAUDE_KEYS: sel + '\\x0b\\x7f' }).join('\n');
  assert(!all.includes('[app.js:1-2]'), 'Backspace no borró la etiqueta');
});
test('la terminal de abajo corre un comando sin salir del IDE', () => {
  const all = screen({ CLI_CLAUDE_FOCUS: 'tree', CLI_CLAUDE_KEYS: '\\x14echo hola-terminal\\r', CLI_CLAUDE_WAIT: '2500' }).join('\n');
  assert(all.includes('TERMINAL'), 'no se abrió el panel');
  assert(all.includes('hola-terminal'), 'no aparece la salida del comando');
});
test('Alt+F busca en todo el proyecto', () => {
  const all = screen({ CLI_CLAUDE_FOCUS: 'tree', CLI_CLAUDE_KEYS: '\\eflinea42\\r' }).join('\n');
  assert(all.includes('src/app.js'), 'no muestra el archivo con resultados');
  assert(all.includes('42:'), 'no muestra la línea 42');
});
// ── seguridad ──
test('seguridad: el texto no puede mandar códigos ocultos a la terminal', () => {
  const r = spawnSync(process.execPath, [CLI, proj], { encoding: 'utf8', env: { ...process.env, CLI_CLAUDE_SNAPSHOT: '1', CLI_CLAUDE_SIZE: '120x30', CLI_CLAUDE_CONFIG: cfg, CLI_CLAUDE_FOCUS: 'chat', CLI_CLAUDE_INPUT: 'hola\x1b]52;c;ZWNobyBoYWNr\x07 \x1b[2J' } });
  assert(!r.stdout.includes('\x1b]52;c;ZWNo'), 'un OSC 52 (cambiar el portapapeles) llegó a la terminal');
  assert(r.stdout.includes('·]52;c;ZWNo'), 'el texto no se mostró neutralizado');
  assert(!r.stdout.includes('\x1b[2J'), 'un código para borrar la pantalla llegó a la terminal');
});
test('seguridad: un modelo que parece opción se rechaza', () => {
  writeCfg(({ model: '--dangerously-skip-permissions' }));
  const all = screen({ CLI_CLAUDE_FOCUS: 'chat' }).join('\n');
  writeCfg({});
  assert(!all.includes('dangerously'), 'aceptó un modelo que empieza con --');
});
test('seguridad: las consultas a Git desactivan core.fsmonitor', () => {
  const src = fs.readFileSync(CLI, 'utf8');
  const calls = src.match(/ex\(which\('git'\), \[[^\]]*/g) || [];
  assert(calls.length >= 5 && calls.every(c => c.includes('GIT_SAFE')), 'hay una consulta a Git sin GIT_SAFE');
  assert(/core\.fsmonitor=false/.test(src), 'falta core.fsmonitor=false');
});
test('seguridad: ningún programa se busca en la carpeta actual', () => {
  const src = fs.readFileSync(CLI, 'utf8');
  assert(!/(spawn|spawnSync|execFile|ex)\('(git|powershell|taskkill|cloudflared)(\.exe)?'/.test(src), 'hay un programa lanzado solo por su nombre');
  assert(!/-EncodedCommand'|ExecutionPolicy Bypass/.test(src), 'queda algo que los antivirus marcan');
});
test('seguridad: una carpeta con hooks no se usa hasta que la confirmas', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trust-test-'));
  const claude = path.join(dir, 'claude.js'), log = path.join(dir, 'llamadas.txt'), hooks = path.join(proj, '.claude');
  fs.writeFileSync(claude, "require('fs').appendFileSync(" + JSON.stringify(log) + ",'x');console.log(JSON.stringify({type:'result',session_id:'s1',usage:{}}))");
  fs.mkdirSync(hooks, { recursive: true });
  fs.writeFileSync(path.join(hooks, 'settings.json'), JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'calc' }] }] } }));
  try {
    writeCfg({ orch: false });
    const out = screen({ CLI_CLAUDE_BIN: claude, CLI_CLAUDE_ASK: 'hola' }).join('\n');
    assert(!fs.existsSync(log) && out.includes('/confiar'), 'envió sin confirmar la carpeta');
    screen({ CLI_CLAUDE_BIN: claude, CLI_CLAUDE_ASK: '/confiar', CLI_CLAUDE_KEYS_AFTER: 'hola\\r' });
    assert(fs.existsSync(log), 'después de /confiar no envió');
  } finally { writeCfg({}); fs.rmSync(hooks, { recursive: true, force: true }); fs.rmSync(dir, { recursive: true, force: true }); }
});
test('/cuenta: inicia sesión con claude auth y muestra la cuenta', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuenta-test-'));
  const claude = path.join(dir, 'claude.js'), log = path.join(dir, 'llamadas.txt');
  fs.writeFileSync(claude, "const a=process.argv.slice(2);require('fs').appendFileSync(" + JSON.stringify(log) + ",a.join(' ')+'\\n');if(a[1]==='status')console.log(JSON.stringify({loggedIn:true,email:'prueba@ejemplo.com',subscriptionType:'max'}))");
  try {
    const out = screen({ CLI_CLAUDE_BIN: claude, CLI_CLAUDE_ASK: '/cuenta api' }).join('\n');
    assert(fs.readFileSync(log, 'utf8').includes('auth login --console'), 'no llamó al inicio de sesión de la API');
    assert(out.includes('prueba@ejemplo.com'), 'no mostró la cuenta');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('/cuenta: muestra el enlace en el IDE, no la pantalla completa de Claude Code', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuenta-link-'));
  const claude = path.join(dir, 'claude.js');
  fs.writeFileSync(claude, "console.log('Abre este enlace:');console.log('https://claude.ai/oauth/authorize?prueba=1');setTimeout(()=>process.exit(0),200)");
  try {
    const out = screen({ CLI_CLAUDE_BIN: claude, CLI_CLAUDE_ASK: '/cuenta cuenta' }).join('\n');
    assert(out.includes('https://claude.ai/oauth/authorize?prueba=1'), 'no mostró el enlace de inicio de sesión');
    assert(!out.includes('Full Claude Code'), 'abrió la pantalla completa de Claude Code');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('avisa cuando la conversación se autocompacta', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compact-test-'));
  const claude = path.join(dir, 'claude.js');
  fs.writeFileSync(claude, "const o=x=>console.log(JSON.stringify(x));o({type:'system',subtype:'compact_boundary'});o({type:'result',session_id:'s1',usage:{}})");
  try {
    const out = screen({ CLI_CLAUDE_BIN: claude, CLI_CLAUDE_ASK: 'hola' }).join('\n');
    assert(out.includes('Conversación autocompactada'), 'no avisó de la autocompactación');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('modo empresa: apaga el acceso desde el celular', () => {
  writeCfg({ empresa: true });
  try { assert(screen({ CLI_CLAUDE_ASK: '/movil' }).join('\n').includes('Modo empresa'), '/movil no quedó bloqueado'); }
  finally { writeCfg({}); }
});
test('seguridad: claude se lanza sin shell cuando se encuentra el ejecutable', () => {
  const src = fs.readFileSync(CLI, 'utf8');
  assert(!/spawn\('claude'/.test(src.replace(/return \['claude', args\.map\(shellArg\), true\];/, '')), 'queda un spawn directo de claude con shell');
});
test('recuerda el modo y el modelo guardados', () => {
  writeCfg(({ mode: 'plan', model: 'haiku' }));
  const all = screen({ CLI_CLAUDE_FOCUS: 'chat' }).join('\n');
  writeCfg({});
  assert(all.includes('Plan'), 'no abrió en modo Plan');
  assert(all.includes('Haiku'), 'no recordó el modelo');
});
test('aplica un tema guardado', () => {
  writeCfg(({ theme: 'claro' }));
  const r = spawnSync(process.execPath, [CLI, proj], { encoding: 'utf8', env: { ...process.env, CLI_CLAUDE_SNAPSHOT: '1', CLI_CLAUDE_SIZE: '120x30', CLI_CLAUDE_CONFIG: cfg } });
  writeCfg({});
  assert(r.stdout.includes('48;2;250;249;246'), 'no usó el fondo del tema Claro');
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${ok} bien · ${fail} con error\n`);
process.exit(fail ? 1 : 0);
