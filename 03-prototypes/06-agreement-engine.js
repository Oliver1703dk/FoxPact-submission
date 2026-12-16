/* The same rules run in the local prototype and the Node build checks. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AgreementPrototype = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const PEOPLE = ['A', 'B', 'C'];
  const MODES = ['self-report', 'sample-device'];
  const copy = value => JSON.parse(JSON.stringify(value));
  function requireThat(condition, message) { if (!condition) throw new Error(message); }
  function terms(walks, mode) {
    return {
      activity: 'Walking', walks, period: 'One week',
      completionRule: `${walks} separate walks within the period. No distance or duration minimum. Separate walks are allowed.`,
      mode, visibility: 'The group sees membership, the current status, its source and uncertainty, and earlier records. No route or reason for declining or leaving is shared.'
    };
  }
  function initialState(mode = 'self-report') {
    requireThat(MODES.includes(mode), 'Choose a supported record source.');
    return { phase: 'invitation', invitation: { terms: terms(2, mode), accepted: [], declined: [] }, active: null, pending: null, history: [], nextVersion: 2, closeReason: null };
  }
  function newMembers(ids) {
    return Object.fromEntries(ids.map(id => [id, { membership: 'active', records: [] }]));
  }
  function activeIds(state) {
    return state.active ? Object.keys(state.active.members).filter(id => state.active.members[id].membership === 'active') : [];
  }
  function member(state, person) {
    requireThat(PEOPLE.includes(person), 'Choose one of the example classmates.');
    requireThat(state.phase === 'active', 'This agreement is not active.');
    const value = state.active.members[person];
    requireThat(value && value.membership === 'active', 'Only a remaining active member can do this.');
    return value;
  }
  function latestRecord(value) { return value.records[value.records.length - 1] || null; }
  function recordSummary(value) {
    const last = latestRecord(value);
    if (!last) return { label: 'Awaiting record', source: 'No record', meaning: 'Outcome unresolved. No record does not mean no activity.' };
    if (last.kind === 'self-complete') return { label: 'Reported complete', source: 'Self-report', meaning: 'The person reports meeting the rule. This has not been independently checked.' };
    if (last.kind === 'self-incomplete') return { label: 'Reported not complete', source: 'Self-report', meaning: 'The person reports not meeting the rule. This is not an inferred result.' };
    if (last.kind === 'device-disputed') return { label: 'Sample data disputed', source: 'Sample device data', meaning: 'Receipt remains recorded. The outcome is unresolved while the sample is disputed.' };
    return { label: 'Sample data received', source: 'Sample device data', meaning: 'Two example movement entries were received. They do not establish that the agreed walks took place. Outcome unresolved.' };
  }
  function transition(current, action) {
    requireThat(action && typeof action.type === 'string', 'Choose an action.');
    // Work on a copy: rejected transitions cannot partly alter the accepted state.
    const state = copy(current);
    requireThat(state.phase !== 'closed', 'This example is closed. Reset to begin another example.');
    switch (action.type) {
      case 'set-mode':
        requireThat(state.phase === 'invitation' && state.invitation.accepted.length === 0, 'Reset the invitation before changing terms already accepted by someone.');
        requireThat(MODES.includes(action.mode), 'Choose a supported record source.');
        state.invitation.terms = terms(2, action.mode);
        break;
      case 'accept-invitation':
      case 'decline-invitation': {
        requireThat(state.phase === 'invitation', 'The invitation is no longer awaiting responses.');
        requireThat(PEOPLE.includes(action.person), 'Choose one of the example classmates.');
        requireThat(!state.invitation.accepted.includes(action.person), 'This person has already accepted the invitation.');
        if (action.type === 'decline-invitation') {
          state.invitation.declined.push(action.person);
          state.phase = 'closed';
          state.closeReason = 'invitation-declined';
        } else {
          state.invitation.accepted.push(action.person);
          if (state.invitation.accepted.length === PEOPLE.length) {
            state.active = { version: 1, terms: copy(state.invitation.terms), members: newMembers(PEOPLE), closedAs: null };
            state.phase = 'active';
          }
        }
        break;
      }
      case 'report': {
        const value = member(state, action.person);
        requireThat(state.active.terms.mode === 'self-report', 'This agreement uses sample device data, not self-reports.');
        requireThat(['complete', 'incomplete'].includes(action.outcome), 'Choose an explicit report.');
        const kind = action.outcome === 'complete' ? 'self-complete' : 'self-incomplete';
        requireThat(!latestRecord(value) || latestRecord(value).kind !== kind, 'This is already the current report.');
        value.records.push({ kind, source: 'Self-report' });
        break;
      }
      case 'receive-sample': {
        const value = member(state, action.person);
        requireThat(state.active.terms.mode === 'sample-device', 'This agreement uses self-reports, not sample device data.');
        requireThat(value.records.length === 0, 'The example sample was already received.');
        value.records.push({ kind: 'device-received', source: 'Sample device data', sampleEntries: 2 });
        break;
      }
      case 'dispute-sample': {
        const value = member(state, action.person);
        requireThat(state.active.terms.mode === 'sample-device' && latestRecord(value)?.kind === 'device-received', 'Receive the example sample before disputing it.');
        value.records.push({ kind: 'device-disputed', source: 'Sample device data' });
        break;
      }
      case 'propose':
        member(state, action.person);
        requireThat(!state.pending, 'Respond to the pending proposal first.');
        requireThat(state.active.terms.walks === 2, 'This slice only explores replacing two walks with three.');
        state.pending = { version: state.nextVersion++, terms: terms(3, state.active.terms.mode), proposedBy: action.person, accepted: [] };
        break;
      case 'accept-proposal': {
        member(state, action.person);
        requireThat(state.pending, 'There is no pending proposal.');
        requireThat(!state.pending.accepted.includes(action.person), 'This person has already accepted this proposal.');
        state.pending.accepted.push(action.person);
        const remaining = activeIds(state);
        if (remaining.every(id => state.pending.accepted.includes(id))) {
          const previous = copy(state.active);
          previous.closedAs = 'replaced';
          state.history.push(previous);
          state.active = { version: state.pending.version, terms: copy(state.pending.terms), members: newMembers(remaining), closedAs: null };
          state.pending = null;
        }
        break;
      }
      case 'decline-proposal':
        member(state, action.person);
        requireThat(state.pending, 'There is no pending proposal.');
        state.pending = null;
        break;
      case 'withdraw': {
        const value = member(state, action.person);
        value.membership = 'withdrawn';
        state.pending = null;
        if (activeIds(state).length === 0) {
          state.active.closedAs = 'all-withdrawn';
          state.phase = 'closed';
          state.closeReason = 'all-withdrawn';
        }
        break;
      }
      case 'end':
        requireThat(state.phase === 'active', 'There is no active period to end.');
        state.active.closedAs = 'ended';
        state.pending = null;
        state.phase = 'closed';
        state.closeReason = 'ended';
        break;
      default: throw new Error('That action is not part of this prototype.');
    }
    return state;
  }
  function createEngine(mode) {
    let state = initialState(mode);
    return {
      getState: () => copy(state),
      dispatch(action) { state = transition(state, action); return copy(state); }
    };
  }
  return { createEngine, initialState, transition, recordSummary, activeIds, PEOPLE: PEOPLE.slice() };
}));
