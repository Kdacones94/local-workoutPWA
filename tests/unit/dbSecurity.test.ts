import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decryptVault, encryptVault } from '../../src/lib/dbSecurity';

if (typeof (globalThis as { window?: unknown }).window === 'undefined') {
  (globalThis as { window: { crypto: Crypto } }).window = { crypto: globalThis.crypto };
}

describe('encrypted vaults', () => {
  it('rejects short passphrases and roundtrips a vault with 150,000 iterations', async () => {
    await assert.rejects(() => encryptVault({ ok: true }, 'short'), /at least 8 characters/);

    const envelope = await encryptVault({ workouts: 1 }, 'long-enough');
    assert.equal(envelope.iterations, 150_000);

    const restored = await decryptVault<{ workouts: number }>(envelope, 'long-enough');
    assert.equal(restored.workouts, 1);
  });
});
