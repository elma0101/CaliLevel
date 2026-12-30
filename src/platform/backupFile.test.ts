import assert from 'node:assert/strict';
import test from 'node:test';
import { resultOfShareError } from './backupFile';

test('closing the share sheet is not a failure', () => {
  assert.equal(resultOfShareError(new Error('Share canceled')), 'cancelled');
  assert.equal(resultOfShareError(new Error('Error sharing item')), 'failed');
  assert.equal(resultOfShareError('no access'), 'failed');
});
