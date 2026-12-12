'use strict';
// Levanta el IDE con /movil encendido y se conecta como lo haría el celular.
// Usa un "claude" y un "cloudflared" falsos: no gasta tokens ni expone nada a internet.
const fs = require('fs'), os = require('os'), path = require('path'), net = require('net');
const { spawn } = require('child_process');
const outside = process.argv[2] === 'fuera';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'movil-test-'));
const file = (name, text) => { const f = path.join(dir, name); fs.writeFileSync(f, text); return f; };
const prompt = path.join(dir, 'prompt.txt');
const claude = file('claude.js', `let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{require('fs').writeFileSync(${JSON.stringify(prompt)},d);console.log(JSON.stringify({type:'result',usage:{},session_id:'abc'}))})`);
const cloudflared = file('cloudflared.js', `console.error('INF https://api.trycloudflare.com/x');console.error('INF |  https://prueba-de-test.trycloudflare.com  |');setInterval(()=>{},1000)`);
const freePort = () => new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const port = await freePort(), code = outside ? 'ABCD2345' : '482913', base = 'http://127.0.0.1:' + port;
  const cli = spawn(process.execPath, [path.join(__dirname, '..', 'bin', 'cli-claude.js'), dir], {
    env: { ...process.env, CLI_CLAUDE_SNAPSHOT: '1', CLI_CLAUDE_SIZE: '200x50', CLI_CLAUDE_WAIT: '6000',
      CLI_CLAUDE_CONFIG: file('config.json', '{"lang":"es","tutorialDone":true,"startScreen":false}'),
      CLI_CLAUDE_MOVIL: outside ? 'fuera' : '1', CLI_CLAUDE_MOVIL_CODE: code, CLI_CLAUDE_MOVIL_PORT: String(port),
      CLI_CLAUDE_BIN: claude, CLI_CLAUDE_CLOUDFLARED: cloudflared },
  });
  let screen = '';
  cli.stdout.on('data', d => { screen += d; });
  const done = new Promise(r => cli.on('close', r));
  const res = {};
  let cookie = '';
  const call = async (url, body, type = 'application/json') => {
    const r = await fetch(base + url, { method: body ? 'POST' : 'GET', headers: { cookie, ...(body ? { 'content-type': type } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const set = r.headers.get('set-cookie');
    if (set) { cookie = set.split(';')[0]; res.cookie = set; }
    return { status: r.status, headers: r.headers, text: await r.text() };
  };
  for (let i = 0; i < 50; i++) { try { await fetch(base); break; } catch { await sleep(100); } }
  await sleep(500);
  const page = await call('/');
  res.page = page.status;
  res.csp = !!page.headers.get('content-security-policy');
  res.anon = (await call('/api/state')).status;
  if (outside) {
    for (let i = 0; i < 5; i++) await call('/api/login', { code: 'ZZZZZZZZ' });
    res.afterFive = (await call('/api/login', { code })).status;
  } else {
    res.login = (await call('/api/login', { code })).status;
    res.reuse = (await call('/api/login', { code })).status;
    const state = JSON.parse((await call('/api/state')).text);
    res.leak = JSON.stringify(state).includes(code);
    res.unchanged = JSON.parse((await call('/api/state?v=' + state.v)).text).msgs === undefined;
    res.slash = (await call('/api/send', { text: '/nuevo' })).status;
    res.form = (await call('/api/send', { text: 'hola' }, 'text/plain')).status;
    res.badImage = (await call('/api/send', { text: 'x', image: Buffer.from('no soy una foto').toString('base64') })).status;
    res.photo = (await call('/api/send', { text: 'mira esto', image: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0xff, 0xd9]).toString('base64') })).status;
    for (let i = 0; i < 40 && !fs.existsSync(prompt); i++) await sleep(100);
    const sent = fs.existsSync(prompt) ? fs.readFileSync(prompt, 'utf8') : '';
    res.attached = /adjuntó 1 imagen/.test(sent) && /celular-\d+\.jpg/.test(sent) && sent.includes('mira esto');
  }
  await done;
  res.screen = screen.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '');
  console.log(JSON.stringify(res));
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
})();
