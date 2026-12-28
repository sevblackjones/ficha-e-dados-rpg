// Testes do botão "Pedir melhoria / reportar problema" (feedback.js).
// Rodar: node test-feedback.js
const assert = require('assert');
const F = require('./feedback.js');

const mel = F.feedbackUrl('melhoria', '2.10.0');
assert.ok(mel.startsWith('https://github.com/sevblackjones/ficha-e-dados-rpg/issues/new?'));
assert.ok(F.isOfficialFeedbackUrl(mel));
const u = new URL(mel);
assert.strictEqual(u.searchParams.get('template'), 'pedir-adicao.yml');
assert.strictEqual(u.searchParams.get('title'), '[Melhoria] ');
assert.ok(u.searchParams.get('body').includes('Versão: 2.10.0'));

const prob = F.feedbackUrl('problema', 'v2.10.0');
assert.strictEqual(new URL(prob).searchParams.get('template'), 'reportar-problema.yml');
assert.ok(new URL(prob).searchParams.get('body').includes('Versão: 2.10.0'));

// Versão adulterada não entra na URL.
const evil = F.feedbackUrl('melhoria', '2.10.0&body=hacked');
assert.ok(!evil.includes('hacked'));
assert.ok(new URL(evil).searchParams.get('body').includes('Versão: desconhecida'));

// Tipo desconhecido cai no padrão melhoria.
assert.strictEqual(new URL(F.feedbackUrl('x', '1.0.0')).searchParams.get('template'), 'pedir-adicao.yml');

// Validador só aceita o formulário oficial.
assert.strictEqual(F.isOfficialFeedbackUrl(F.issuesUrl()), true);
assert.strictEqual(F.isOfficialFeedbackUrl('https://github.com/outro/repo/issues/new'), false);
assert.strictEqual(F.isOfficialFeedbackUrl('http://github.com/sevblackjones/ficha-e-dados-rpg/issues/new'), false);
assert.strictEqual(F.isOfficialFeedbackUrl('https://github.com/sevblackjones/ficha-e-dados-rpg/releases'), false);
assert.strictEqual(F.isOfficialFeedbackUrl('javascript:alert(1)'), false);

console.log('test-feedback: OK');
