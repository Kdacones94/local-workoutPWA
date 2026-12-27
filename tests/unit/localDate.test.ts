import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { localDateStamp } from '../../src/lib/localDate';

describe('localDateStamp', () => {
  it('uses the local calendar day instead of UTC', () => {
    const evening = new Date(2026, 11, 26, 23, 30, 0);
    assert.equal(localDateStamp(evening), '2026-12-26');
  });
});
