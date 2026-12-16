'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const api = require('./06-agreement-engine.js');
let passed = 0;
function check(name, run) {
  run(); passed += 1; console.log(`PASS ${name}`);
}
function active(mode = 'self-report') {
  const engine = api.createEngine(mode);
  for (const person of ['A', 'B', 'C']) engine.dispatch({ type: 'accept-invitation', person });
  return engine;
}
function rejectUnchanged(engine, action, message) {
  const before = engine.getState();
  assert.throws(() => engine.dispatch(action), message);
  assert.deepEqual(engine.getState(), before, 'A rejected action must not mutate the agreement.');
}
function report(engine, person, outcome = 'complete') { engine.dispatch({ type: 'report', person, outcome }); }
function propose(engine) { engine.dispatch({ type: 'propose', person: 'A' }); }
function acceptProposal(engine, people = ['A', 'B', 'C']) {
  for (const person of people) engine.dispatch({ type: 'accept-proposal', person });
}

check('The initial period starts only after all three accept the same disclosed terms', () => {
  const engine = api.createEngine();
  engine.dispatch({ type: 'accept-invitation', person: 'A' });
  engine.dispatch({ type: 'accept-invitation', person: 'C' });
  assert.equal(engine.getState().phase, 'invitation');
  assert.equal(engine.getState().active, null);
  rejectUnchanged(engine, { type: 'report', person: 'A', outcome: 'complete' });
  engine.dispatch({ type: 'accept-invitation', person: 'B' });
  const state = engine.getState();
  assert.equal(state.phase, 'active');
  assert.equal(state.active.terms.walks, 2);
  assert.equal(state.active.terms.period, 'One week');
  assert.match(state.active.terms.completionRule, /No distance or duration minimum/);
  assert.deepEqual(api.activeIds(state), ['A', 'B', 'C']);
});

check('Initial decline starts no membership or activity outcome, even after two acceptances', () => {
  const engine = api.createEngine();
  ['A', 'C'].forEach(person => engine.dispatch({ type: 'accept-invitation', person }));
  engine.dispatch({ type: 'decline-invitation', person: 'B' });
  const state = engine.getState();
  assert.equal(state.phase, 'closed'); assert.equal(state.closeReason, 'invitation-declined');
  assert.equal(state.active, null); assert.deepEqual(state.history, []);
  rejectUnchanged(engine, { type: 'accept-invitation', person: 'B' });
});

check('An accepted initial invitation cannot silently change source', () => {
  const engine = api.createEngine();
  engine.dispatch({ type: 'set-mode', mode: 'sample-device' });
  engine.dispatch({ type: 'accept-invitation', person: 'A' });
  rejectUnchanged(engine, { type: 'set-mode', mode: 'self-report' });
  rejectUnchanged(engine, { type: 'accept-invitation', person: 'A' });
  assert.equal(engine.getState().invitation.terms.mode, 'sample-device');
});

check('Partial replacement consent leaves active terms and records byte-for-byte unchanged', () => {
  const engine = active(); report(engine, 'B');
  const before = engine.getState().active;
  propose(engine); acceptProposal(engine, ['A', 'C']);
  assert.deepEqual(engine.getState().active, before);
  assert.deepEqual(engine.getState().pending.accepted, ['A', 'C']);
  assert.equal(engine.getState().history.length, 0);
});

check('Declining a replacement keeps the original; another proposal has no old acceptances', () => {
  const engine = active(); report(engine, 'B'); const before = engine.getState().active;
  propose(engine); acceptProposal(engine, ['A', 'C']);
  engine.dispatch({ type: 'decline-proposal', person: 'B' });
  assert.deepEqual(engine.getState().active, before); assert.equal(engine.getState().pending, null);
  propose(engine);
  assert.deepEqual(engine.getState().pending.accepted, []);
  assert.equal(engine.getState().pending.version, 3);
});

check('Unanimous replacement archives sourced records and starts an empty new period', () => {
  const engine = active(); report(engine, 'A', 'incomplete'); report(engine, 'B');
  const original = engine.getState().active;
  propose(engine); acceptProposal(engine);
  const state = engine.getState();
  assert.equal(state.pending, null); assert.equal(state.active.version, 2);
  assert.equal(state.active.terms.walks, 3);
  assert.deepEqual(state.history[0], { ...original, closedAs: 'replaced' });
  for (const value of Object.values(state.active.members)) assert.deepEqual(value.records, []);
  const archive = state.history[0];
  report(engine, 'B', 'incomplete');
  assert.deepEqual(engine.getState().history[0], archive);
});

check('Recording while a change is pending stays with the original period', () => {
  const engine = active(); propose(engine); acceptProposal(engine, ['A', 'C']); report(engine, 'B');
  assert.equal(engine.getState().active.terms.walks, 2);
  engine.dispatch({ type: 'accept-proposal', person: 'B' });
  assert.equal(engine.getState().history[0].members.B.records[0].kind, 'self-complete');
  assert.deepEqual(engine.getState().active.members.B.records, []);
});

check('Withdrawal cancels a pending proposal instead of silently shrinking its consent quorum', () => {
  const engine = active(); report(engine, 'B'); propose(engine); acceptProposal(engine, ['A', 'C']);
  engine.dispatch({ type: 'withdraw', person: 'B' });
  const state = engine.getState();
  assert.equal(state.pending, null); assert.equal(state.active.version, 1);
  assert.equal(state.active.members.B.membership, 'withdrawn');
  assert.equal(state.active.members.B.records[0].kind, 'self-complete');
  assert.deepEqual(api.activeIds(state), ['A', 'C']);
  propose(engine);
  assert.deepEqual(engine.getState().pending.accepted, []);
  acceptProposal(engine, ['A']); assert.equal(engine.getState().active.version, 1);
  acceptProposal(engine, ['C']);
  assert.deepEqual(Object.keys(engine.getState().active.members), ['A', 'C']);
  assert.equal(engine.getState().history[0].members.B.membership, 'withdrawn');
});

check('A withdrawn person cannot report, change terms or accept a replacement', () => {
  const engine = active(); engine.dispatch({ type: 'withdraw', person: 'B' }); propose(engine);
  for (const action of [
    { type: 'report', outcome: 'complete' }, { type: 'withdraw' }, { type: 'propose' },
    { type: 'accept-proposal' }, { type: 'decline-proposal' }
  ]) rejectUnchanged(engine, { ...action, person: 'B' });
});

check('The last withdrawal closes the period and preserves every earlier record', () => {
  const engine = active(); report(engine, 'B');
  ['A', 'B', 'C'].forEach(person => engine.dispatch({ type: 'withdraw', person }));
  const state = engine.getState();
  assert.equal(state.phase, 'closed'); assert.equal(state.closeReason, 'all-withdrawn');
  assert.equal(state.active.members.B.records[0].kind, 'self-complete');
  assert.equal(api.recordSummary(state.active.members.C).label, 'Awaiting record');
  assert.deepEqual(api.activeIds(state), []);
});

check('Ending preserves four different states and cancels any pending change', () => {
  const engine = active(); report(engine, 'A', 'incomplete'); report(engine, 'B');
  engine.dispatch({ type: 'withdraw', person: 'B' }); propose(engine); engine.dispatch({ type: 'end' });
  const state = engine.getState();
  assert.equal(state.phase, 'closed'); assert.equal(state.pending, null);
  assert.equal(api.recordSummary(state.active.members.A).label, 'Reported not complete');
  assert.equal(state.active.members.B.membership, 'withdrawn');
  assert.equal(api.recordSummary(state.active.members.B).label, 'Reported complete');
  assert.equal(api.recordSummary(state.active.members.C).label, 'Awaiting record');
  assert.match(api.recordSummary(state.active.members.C).meaning, /unresolved/);
});

check('Closed agreements reject all mutations without changing their record', () => {
  const engine = active(); engine.dispatch({ type: 'end' });
  for (const type of ['set-mode', 'accept-invitation', 'decline-invitation', 'report', 'receive-sample', 'dispute-sample', 'propose', 'accept-proposal', 'decline-proposal', 'withdraw', 'end']) {
    rejectUnchanged(engine, { type, person: 'A', outcome: 'complete', mode: 'self-report' });
  }
});

check('Sample receipt and dispute remain unresolved and preserve their distinct sources', () => {
  const engine = active('sample-device');
  engine.dispatch({ type: 'receive-sample', person: 'B' });
  const received = engine.getState().active.members.B;
  assert.equal(api.recordSummary(received).label, 'Sample data received');
  assert.match(api.recordSummary(received).meaning, /unresolved/);
  engine.dispatch({ type: 'dispute-sample', person: 'B' });
  const disputed = engine.getState().active.members.B;
  assert.deepEqual(disputed.records.map(record => record.kind), ['device-received', 'device-disputed']);
  assert.equal(api.recordSummary(disputed).label, 'Sample data disputed');
  assert.match(api.recordSummary(disputed).meaning, /unresolved/);
  engine.dispatch({ type: 'end' });
  assert.deepEqual(engine.getState().active.members.B, disputed);
});

check('Record modes reject wrong-source updates, premature disputes and sample replays', () => {
  const self = active(); rejectUnchanged(self, { type: 'receive-sample', person: 'A' });
  rejectUnchanged(self, { type: 'dispute-sample', person: 'A' });
  const device = active('sample-device');
  rejectUnchanged(device, { type: 'report', person: 'A', outcome: 'complete' });
  rejectUnchanged(device, { type: 'dispute-sample', person: 'A' });
  device.dispatch({ type: 'receive-sample', person: 'A' });
  rejectUnchanged(device, { type: 'receive-sample', person: 'A' });
  device.dispatch({ type: 'dispute-sample', person: 'A' });
  rejectUnchanged(device, { type: 'receive-sample', person: 'A' });
  rejectUnchanged(device, { type: 'dispute-sample', person: 'A' });
});

check('Corrected self-reports retain their earlier entries', () => {
  const engine = active(); report(engine, 'B'); report(engine, 'B', 'incomplete');
  const value = engine.getState().active.members.B;
  assert.deepEqual(value.records.map(record => record.kind), ['self-complete', 'self-incomplete']);
  assert.equal(api.recordSummary(value).label, 'Reported not complete');
  rejectUnchanged(engine, { type: 'report', person: 'B', outcome: 'incomplete' });
});

check('Invalid roles, outcomes, unsupported actions and duplicate proposal responses are rejected', () => {
  assert.throws(() => api.createEngine('phone-proof'));
  const engine = active();
  rejectUnchanged(engine, { type: 'withdraw', person: 'D' });
  rejectUnchanged(engine, { type: 'report', person: 'A', outcome: 'unknown' });
  rejectUnchanged(engine, { type: 'confirm', person: 'A' });
  rejectUnchanged(engine, { type: 'accept-proposal', person: 'A' });
  propose(engine); rejectUnchanged(engine, { type: 'propose', person: 'C' });
  acceptProposal(engine, ['A']); rejectUnchanged(engine, { type: 'accept-proposal', person: 'A' });
});

check('External snapshots cannot overwrite terms, consent or archived records', () => {
  const engine = active(); report(engine, 'B'); propose(engine); acceptProposal(engine);
  const original = engine.getState(); const exposed = engine.getState();
  exposed.active.terms.walks = 100;
  exposed.history[0].members.B.records[0].kind = 'self-incomplete';
  exposed.invitation.accepted.length = 0;
  assert.deepEqual(engine.getState(), original);
});

check('A new example clears history rather than carrying consent or records across resets', () => {
  const engine = active(); report(engine, 'B'); propose(engine); acceptProposal(engine);
  const reset = api.createEngine('sample-device').getState();
  assert.equal(reset.phase, 'invitation'); assert.equal(reset.active, null);
  assert.deepEqual(reset.history, []); assert.deepEqual(reset.invitation.accepted, []);
  assert.equal(reset.invitation.terms.mode, 'sample-device');
});

check('The browser page uses the checked engine and has valid script and control references', () => {
  const html = fs.readFileSync(path.join(__dirname, '05-agreement-prototype.html'), 'utf8');
  const engineSource = fs.readFileSync(path.join(__dirname, '06-agreement-engine.js'), 'utf8');
  assert.match(html, /<script src="06-agreement-engine\.js"><\/script>/);
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]).join('\n');
  new vm.Script(inline);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size, 'IDs must be unique.');
  for (const match of inline.matchAll(/(?:\$|text|show)\('([^']+)'/g)) assert.ok(ids.includes(match[1]), `Missing element: ${match[1]}`);
  assert.doesNotMatch(html + engineSource, /\b(?:fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage)\s*[.(]/);
  assert.doesNotMatch(html, /(?:src|href)="https?:/);
});

check('Role switching replaces the previous person\'s withdrawal or decline message without changing the agreement', () => {
  const html = fs.readFileSync(path.join(__dirname, '05-agreement-prototype.html'), 'utf8');
  const engineSource = fs.readFileSync(path.join(__dirname, '06-agreement-engine.js'), 'utf8');
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]).join('\n');
  // Inert element doubles let the actual event handlers run. They do not render,
  // implement browser accessibility, or simulate a participant's interaction.
  class Element {
    constructor() { this.value = ''; this.checked = false; this.disabled = false; this.hidden = false; this.textContent = ''; this.children = []; this.listeners = {}; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); }
    emit(type) {
      assert.ok(!this.disabled, 'This check must not invoke a disabled control.');
      assert.ok(this.listeners[type]?.length, `No ${type} handler was registered.`);
      this.listeners[type].forEach(handler => handler({ target: this }));
    }
  }
  const elements = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(match => [match[1], new Element()]));
  elements.person.value = 'B'; elements.mode.value = 'self-report';
  const sandbox = { document: { getElementById: id => elements[id], createElement: () => new Element() } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(engineSource, sandbox);
  vm.runInContext(inline, sandbox);
  const state = () => JSON.parse(vm.runInContext('JSON.stringify(engine.getState())', sandbox));
  const select = person => { elements.person.value = person; elements.person.emit('change'); };
  for (const person of ['A', 'B', 'C']) {
    select(person); elements['read-terms'].checked = true;
    elements['read-terms'].emit('change'); elements.accept.emit('click');
  }
  select('B'); elements['report-complete'].emit('click'); elements.withdraw.emit('click');
  assert.match(elements.message.textContent, /You withdrew/);
  const afterWithdrawal = state();
  assert.equal(afterWithdrawal.active.members.B.membership, 'withdrawn');
  assert.equal(afterWithdrawal.active.members.B.records[0].kind, 'self-complete');
  select('A');
  assert.match(elements.message.textContent, /Now viewing Classmate A/);
  assert.doesNotMatch(elements.message.textContent, /You withdrew|You declined/);
  assert.equal(elements['person-state'].textContent, 'Your accepted agreement is version 1.');
  assert.deepEqual(state(), afterWithdrawal, 'Changing the viewed role must preserve the same engine state.');

  elements.reset.emit('click'); select('B'); elements.decline.emit('click');
  assert.match(elements.message.textContent, /You declined/);
  const afterDecline = state();
  assert.equal(afterDecline.active, null);
  select('A');
  assert.match(elements.message.textContent, /Now viewing Classmate A/);
  assert.doesNotMatch(elements.message.textContent, /You withdrew|You declined/);
  assert.match(elements['person-state'].textContent, /Nobody joined/);
  assert.deepEqual(state(), afterDecline);
});

console.log(`\n${passed} build checks passed. No participant session or visual browser check is represented by these results.`);
