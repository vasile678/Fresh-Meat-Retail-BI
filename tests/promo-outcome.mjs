import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyPromoOutcome } from '../server-utils/promoOutcome.ts';

const active = { week: 'WK49', year: 2026, release_status: 'RELEASE_PASS' };
const target_release = { week: 'WK49', year: 2026 };
test('only a matching result and active release confirm publication', () => {
  assert.equal(classifyPromoOutcome(0, { target_release, result_code: 'RELEASE_PUBLISHED' }, active).status, 'PUBLISHED');
  assert.equal(classifyPromoOutcome(0, { target_release, result_code: 'RELEASE_PUBLISHED' }, { ...active, week: 'WK47' }).status, 'FAILED');
  assert.equal(classifyPromoOutcome(1, { target_release, result_code: 'RELEASE_PUBLISHED' }, active).status, 'FAILED');
});
test('zero exit with retained old release never means published', () => {
  const old = { ...active, week: 'WK47' };
  const blocked = classifyPromoOutcome(0, { target_release, result_code: 'BLOCKED_FAIL_CLOSED' }, old);
  assert.equal(blocked.status, 'RELEASE_BLOCKED');
  assert.equal(blocked.release_status, 'FAIL_CLOSED');
  assert.equal(blocked.success, false);
  assert.equal(classifyPromoOutcome(0, null, old).status, 'FAILED');
});
test('unchanged current release is completed without claiming new publication', () => {
  assert.equal(classifyPromoOutcome(0, { target_release, result_code: 'ALREADY_CURRENT' }, active).status, 'COMPLETED');
});
