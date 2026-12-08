import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../go.html', import.meta.url), 'utf8');
const inline = html.match(/<script>\s*([\s\S]*?)<\/script>\s*<\/body>/);
assert.ok(inline, 'inline tutor controller exists');
new vm.Script(inline[1]);
console.log('PASS: inline tutor controller parses');

function functionSource(name, endMarker) {
  const start = html.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' exists');
  if (endMarker) {
    const end = html.indexOf(endMarker, start);
    assert.ok(end >= 0, name + ' end marker exists');
    return html.slice(start, end).trim();
  }
  const open = html.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < html.length; i++) {
    if (html[i] === '{') depth++;
    if (html[i] === '}') {
      depth--;
      if (depth === 0) return html.slice(start, i + 1);
    }
  }
  throw new Error('unterminated function ' + name);
}

const buildSource = functionSource('buildGeneral', '\n  var m = /[?&]camp=');
const buildGeneral = vm.runInNewContext('(' + buildSource + ')', {
  fetch: async () => ({ ok: true, text: async () => '#! internal\nCEC Robo\n만 13세 미만은 보호자 또는 선생님과 함께 사용해요. 개인정보를 입력하지 않아요.' })
});
const loaded = await buildGeneral({ instructions: '/tutor/instructions/robo.txt' }, '');
assert.equal(loaded.ok, true);
assert.match(loaded.text, /만 13세 미만/);
assert.match(loaded.text, /보호자 또는 선생님/);
assert.match(loaded.text, /개인정보를 입력하지 않아요/);
assert.doesNotMatch(loaded.text, /#! internal/);
console.log('PASS: normal instruction fetch preserves Robo safety text');

const failedBuild = vm.runInNewContext('(' + buildSource + ')', {
  fetch: async () => ({ ok: false, status: 503, text: async () => 'not instructions' })
});
const failed = await failedBuild({ instructions: '/tutor/instructions/robo.txt' }, 'LESSON_ONLY');
assert.equal(failed.ok, false);
assert.equal(failed.text, '');
console.log('PASS: instruction fetch failure returns no lesson-only prompt');

const emptyBuild = vm.runInNewContext('(' + buildSource + ')', {
  fetch: async () => ({ ok: true, text: async () => '  \n#! metadata\n  ' })
});
const empty = await emptyBuild({ instructions: '/tutor/instructions/robo.txt' }, '');
assert.equal(empty.ok, false);
assert.equal(empty.text, '');
console.log('PASS: empty/metadata-only instructions are rejected');

const copySource = functionSource('copyText', '\n  function copyFailed');
const copySuccess = vm.runInNewContext('(' + copySource + ')', {
  navigator: { clipboard: { writeText: async () => true } }
});
assert.equal(await copySuccess('Robo safety prompt'), true);
console.log('PASS: successful clipboard write reports success');

const copyDeniedContext = { navigator: { clipboard: { writeText: () => Promise.reject(new Error('denied')) } } };
const copyDenied = vm.runInNewContext('(' + copySource + ')', copyDeniedContext);
assert.equal(await copyDenied('Robo safety prompt'), false);

const elements = {
  openBtn: { textContent: '', getAttribute: (name) => name === 'data-url' ? 'https://chatgpt.com/' : null },
  fallbackBtn: { textContent: '', getAttribute: () => 'https://chatgpt.com/' },
  msg: { textContent: '' }
};
const state = { p: { main: { text: 'Robo safety prompt: adult required', needCopy: true, manual: false } } };
const nav = [];
let manualShown = '';
const ui = Object.assign(Object.create(null), elements);
const sandbox = {
  Promise,
  navigator: { clipboard: { writeText: () => Promise.reject(new Error('denied')) } },
  BTN: { main: 'openBtn', fb: 'fallbackBtn' },
  state,
  gateOk: () => true,
  showManual: (_key, message) => { manualShown = message; },
  $: (key) => ui[key],
  location: { assign: (url) => nav.push(url)}
};
const copyFailedSource = functionSource('copyFailed', '\n  $(\'copyBtn\').onclick');
const openSource = functionSource('openFrom', '\n  $(\'openBtn\').addEventListener');
vm.runInNewContext(copySource + '\n' + copyFailedSource + '\n' + openSource +
  '\nthis.openFrom = openFrom;', sandbox);
const onOpen = sandbox.openFrom('main');
onOpen({ preventDefault() {} });
await new Promise(resolve => setTimeout(resolve, 0));
assert.equal(nav.length, 0, 'first click must not navigate after clipboard denial');
assert.equal(state.p.main.manual, true);
assert.match(manualShown, /직접 복사/);
assert.match(elements.openBtn.textContent, /직접 복사한 뒤/);
assert.doesNotMatch(elements.openBtn.textContent, /복사했어요/);
onOpen({ preventDefault() {} });
assert.deepEqual(nav, ['https://chatgpt.com/']);
console.log('PASS: clipboard denial shows manual prompt and requires a second open click');

const generalStart = html.slice(html.indexOf('// general: 일반 ChatGPT'), html.lastIndexOf('\n  }\n})();'));
const failedGuard = generalStart.slice(generalStart.indexOf('if (!g.ok || !g.text'));
assert.ok(failedGuard.includes("$('actions').hidden = true"));
assert.ok(failedGuard.includes("$('fallback').hidden = true"));
assert.ok(!failedGuard.slice(0, failedGuard.indexOf('return;')).includes('setupOpen('));
console.log('PASS: general route blocks ChatGPT when instructions fail');

const failStart = html.slice(html.indexOf('function fail(text)'), html.indexOf('// 수업 페이지가 여는 순간'));
assert.ok(!failStart.includes('setupOpen('));
assert.ok(!failStart.includes('setupFallback('));
console.log('PASS: missing tutor configuration does not open bare ChatGPT');

const legacyStart = html.indexOf("if (route === 'legacy' || route === 'plugin')");
const legacyEnd = html.indexOf('// general: 일반 ChatGPT', legacyStart);
const legacyBlock = html.slice(legacyStart, legacyEnd);
const legacyGuard = legacyBlock.indexOf('if (!g.ok || !g.text || !g.text.trim())');
const legacyReturn = legacyBlock.indexOf('return;', legacyGuard);
const legacyFallback = legacyBlock.indexOf('setupFallback(CFG.generalUrl');
assert.ok(legacyGuard >= 0 && legacyReturn > legacyGuard && legacyFallback > legacyReturn);
assert.ok(legacyBlock.includes('일반 ChatGPT 연결은 지침을 불러오지 못해 사용할 수 없어요.'));
console.log('PASS: failed instruction fetch blocks the legacy route general fallback');

console.log('PASS: P0-A isolated instruction, clipboard, fail-closed checks');

