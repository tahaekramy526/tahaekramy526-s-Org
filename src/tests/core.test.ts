import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  createTotpSetupPayload,
  generateTotpCode,
  hashRecoveryCode,
  verifyTotpCode,
} from '../server/totp.ts';
import { calculatePrayerTimes } from '../lib/prayerTimes.ts';

test('TOTP setup generates valid Base32 secret, QR data URL, and verifiable 6-digit token', async () => {
  const payload = await createTotpSetupPayload('user@enjaz.app');
  assert.ok(payload.secret.length >= 16);
  assert.ok(payload.otpauthUrl.startsWith('otpauth://totp/'));
  assert.ok(payload.qrDataUrl.startsWith('data:image/png;base64,'));
  assert.equal(payload.recoveryCodes.length, 8);
  assert.equal(payload.recoveryCodeHashes.length, 8);

  const token = generateTotpCode(payload.secret);
  assert.match(token, /^\d{6}$/);
  assert.equal(verifyTotpCode(payload.secret, token), true);
  assert.equal(verifyTotpCode(payload.secret, '000000'), token === '000000');

  const rawRecovery = payload.recoveryCodes[0];
  assert.equal(hashRecoveryCode(rawRecovery), payload.recoveryCodeHashes[0]);
  assert.equal(
    hashRecoveryCode(rawRecovery.toLowerCase()),
    crypto.createHash('sha256').update(rawRecovery.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')).digest('hex')
  );
});

test('Prayer time calculation returns valid 24h HH:mm strings for configured coordinates', () => {
  const result = calculatePrayerTimes(
    {
      method: 'UmmAlQura',
      madhab: 'shafi',
      latitude: 24.7136,
      longitude: 46.6753,
      cityLabel: 'Riyadh',
      autoDetectLocation: false,
    },
    new Date('2026-06-15T12:00:00Z')
  );
  assert.ok(result);
  assert.match(result.fajr, /^\d{2}:\d{2}$/);
  assert.match(result.dhuhr, /^\d{2}:\d{2}$/);
  assert.match(result.asr, /^\d{2}:\d{2}$/);
  assert.match(result.maghrib, /^\d{2}:\d{2}$/);
  assert.match(result.isha, /^\d{2}:\d{2}$/);
});
