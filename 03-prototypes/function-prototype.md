# CFP: preserving an accepted agreement

We built a local working slice of C3. It keeps accepted terms and sourced records intact while a replacement is pending. We use it to explore E3, E4, F1 and F2 from the [current critical items](../01-research/critical-items.md#revised-critical-items). [T3](testing-sheets.md#t3-cfp-preserving-consent-and-interpreting-records) holds the hypothesis, tasks and criteria prepared before participant exposure.

## The working slice

Open [05-agreement-prototype.html](05-agreement-prototype.html) with [06-agreement-engine.js](06-agreement-engine.js) in the same folder. The page works locally without a service, account, network connection or saved data. Its controls use the same rules checked by [07-agreement-checks.cjs](07-agreement-checks.cjs).

The fixture has three fictional classmates, A, B and C. The initial invitation proposes two separate walks within one week, with no distance or duration minimum. Separate walks are allowed. These are example terms carried from Ideate and the testing sheet. They do not establish the right activity, measure, period or group size.

Before accepting, each person sees the completion rule, period, record source, group visibility, replacement rule, withdrawal rule and end rule. The source is either self-report or sample device data. Only the facilitator can change that choice, before anyone accepts. After an acceptance, redesigning the initial invitation requires an explicit reset. A person who has accepted waits for the other two; this slice does not provide individual retraction before the invitation starts.

## States and records

| Situation | What the prototype does |
| --- | --- |
| Initial responses | All three must explicitly accept before the period starts. A private decline closes the invitation without creating membership or an activity outcome. The group view lists willing responses and says the invitation did not proceed; it gives no declining person's name or reason |
| Self-report | The selected active person can report complete or not complete. Both labels identify self-report, with no independent verification. A later correction keeps the earlier entry in that period's record history |
| Sample device data | The facilitator can add two fictional movement entries for the selected active person. Receipt alone leaves the outcome unresolved. The person can mark the sample disputed; the receipt remains in history and the outcome stays unresolved |
| No record | The status is “Awaiting record”, with an explicit unresolved outcome. Ending the period does not turn it into non-completion |
| Pending replacement | An active person can propose three walks in a fresh one-week period. The source and other rules stay the same. The active agreement and its records remain in place while everyone affected responds. Even the proposer must accept explicitly |
| Declined replacement | A remaining active person can decline the pending change. The proposal is cancelled and the accepted terms and records stay unchanged. Reproposing requires fresh responses from everyone affected |
| Accepted replacement | Every remaining active member must accept. The earlier version closes as replaced and is archived with its terms, membership and all record entries. The replacement starts a new period with empty records. Earlier activity is never counted under the new rule |
| Withdrawal | An active person leaves without entering a reason. The group sees “Withdrawn” separately from their earlier record. Any pending replacement is cancelled. Remaining members keep the original agreement and must propose again if they still want a change |
| Last withdrawal | The agreement closes with all earlier records intact. Nobody is assigned an inferred failure |
| End of period | The facilitator closes the period to stand for the agreed scope having elapsed. Any pending proposal is cancelled. Closed agreements remain readable and reject further changes |

Version numbers identify proposals and active agreements. A cancelled proposal keeps its number unused; the next proposal gets a fresh one. “Version 3” therefore does not imply that two earlier periods ran. The history shows earlier periods that actually became active, rather than every rejected proposal. The test notes retain a participant's choices and the sequence of proposals.

## Operating the example

1. Select the initial record source. Use “Example person” to take A, B or C's role and announce every role change.
2. Read the summary. Each accepting person checks the reading acknowledgement and accepts. A decline ends the invitation without a reason field. If the participant declines, retain that choice in the test notes before asking permission to reset to a scene where B has already joined for later tasks.
3. In self-report mode, use the selected person's report controls. In sample-device mode, the facilitator adds the sample for that person, who can then dispute it.
4. Propose three walks. Select each remaining person to accept the replacement or keep the current agreement. The active summary remains above the pending proposal. After unanimous acceptance, open “Earlier agreements” to inspect the original terms and records.
5. Withdraw as the selected person, or use the facilitator's end control. Review the difference between membership, earlier records and unresolved outcomes.
6. “Reset entire example” clears all responses, records and history. Reloading or closing the page also loses the example. Reset is a facilitator action, not withdrawal or a change to an active agreement.

The side panel is for a shared laptop. It is not an authenticated private account. The operator can switch roles and read the local example state, including the fact that an invitation was declined. “Private” here means no public reason or named decline in the group presentation. In the fixed three-person group, an absent acceptance can still identify the person by elimination. The interface states this limit. It does not establish technical privacy between people.

## Build checks and remaining limits

All 20 build checks passed using Node assertions against the actual engine and page script. They cover initial consent, initial decline, source locking, partial and declined replacements, unanimous replacement, immutable archives, new-period records, withdrawal during a proposal, the last withdrawal, ending, record-source limits and rejected actions. The script also checks the page's script syntax, control references and use of the same local engine. Source review caught a stale message after switching example people; we changed the role selector to replace that message. A regression check runs the actual page event handlers with inert element doubles in Node: switching from B to A after B withdraws or declines replaces B's message and preserves the agreement state. This checks the event logic without a browser or rendering. Run the checks with `node 03-prototypes/07-agreement-checks.cjs` from the package root.

We did not preview the page in a browser. Source review and Node checks do not establish layout, keyboard usability, screen-reader behaviour or participant comprehension.

This slice has no real device integration, authentication, simultaneous users, persistent storage, automatic period timing, dispute-resolution policy or stake mechanism. A dispute control exists only for sample device data; self-reports can be corrected by their author, but a challenge from another person is not modeled. Its source choice and replacement terms are fixed examples. It cannot establish real activity, reliable verification, acceptability of group visibility, long-term use or secure consent. The separate Dark Horse holds the consequence comparison; this CFP preserves the agreement and record distinction only.
