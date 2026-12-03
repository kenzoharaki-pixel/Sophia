import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAdminAuthService,
  hashPassword,
  verifyPasswordHash,
} from './serverAuth.js';

test('hashPassword and verifyPasswordHash verify scrypt digests with random salts', () => {
  const samplePass = 'TestPass-9917!';
  const hashA = hashPassword(samplePass);
  const hashB = hashPassword(samplePass);

  assert.notEqual(hashA, hashB);
  assert.equal(verifyPasswordHash(samplePass, hashA), true);
  assert.equal(verifyPasswordHash('wrong-pass', hashA), false);
  assert.equal(verifyPasswordHash(samplePass, 'invalid-format'), false);
});

test('claimFirstRunCredential claims once when unset and locks afterwards', () => {
  const auth = createAdminAuthService({ sessionSecret: 'unit-test-secret' });
  const initialStatus = auth.getStatus(undefined, {});
  assert.equal(initialStatus.configured, false);
  assert.equal(initialStatus.setupRequired, true);

  const claim = auth.claimFirstRunCredential(
    { email: 'sophiastyle@gmail.com', password: 'UnitTestPassword123' },
    undefined,
    {}
  );
  assert.equal(claim.ok, true);
  if (!claim.ok) return;

  assert.equal(claim.admin.email, 'sophiastyle@gmail.com');
  assert.ok(auth.verifyBearerHeader(`Bearer ${claim.token}`));

  // Subsequent setup attempt must lock with 409 Conflict
  const secondClaim = auth.claimFirstRunCredential(
    { email: 'sophiastyle@gmail.com', password: 'AnotherPassword123' },
    claim.credential,
    {}
  );
  assert.equal(secondClaim.ok, false);
  if (!secondClaim.ok) {
    assert.equal(secondClaim.status, 409);
  }
});

test('verifyAdminLogin checks email + password, honors env override, and supports logout revocation', () => {
  const auth = createAdminAuthService({ sessionSecret: 'unit-test-secret' });
  const claimed = auth.claimFirstRunCredential(
    { email: 'sophiastyle@gmail.com', password: 'ClaimedPassword1' },
    undefined,
    {}
  );
  assert.equal(claimed.ok, true);
  if (!claimed.ok) return;

  // Reject wrong email or wrong password
  const badEmail = auth.verifyAdminLogin(
    { email: 'other@example.com', password: 'ClaimedPassword1' },
    claimed.credential,
    {}
  );
  assert.equal(badEmail.ok, false);

  const badPass = auth.verifyAdminLogin(
    { email: 'sophiastyle@gmail.com', password: 'WrongPassword' },
    claimed.credential,
    {}
  );
  assert.equal(badPass.ok, false);

  // Valid login succeeds
  const login = auth.verifyAdminLogin(
    { email: 'SophiaStyle@gmail.com', password: 'ClaimedPassword1' },
    claimed.credential,
    {}
  );
  assert.equal(login.ok, true);
  if (!login.ok) return;

  assert.deepEqual(auth.verifyBearerHeader(`Bearer ${login.token}`), {
    email: 'sophiastyle@gmail.com',
    role: 'admin',
  });

  // Logout revokes token immediately
  assert.equal(auth.revokeBearerHeader(`Bearer ${login.token}`), true);
  assert.equal(auth.verifyBearerHeader(`Bearer ${login.token}`), null);

  // Env password overrides claimed fallback hash
  const envOverrideFail = auth.verifyAdminLogin(
    { email: 'sophiastyle@gmail.com', password: 'ClaimedPassword1' },
    claimed.credential,
    { ADMIN_EMAIL: 'sophiastyle@gmail.com', ADMIN_PASSWORD: 'EnvOverridePassword9' }
  );
  assert.equal(envOverrideFail.ok, false);

  const envOverrideOk = auth.verifyAdminLogin(
    { email: 'sophiastyle@gmail.com', password: 'EnvOverridePassword9' },
    claimed.credential,
    { ADMIN_EMAIL: 'sophiastyle@gmail.com', ADMIN_PASSWORD: 'EnvOverridePassword9' }
  );
  assert.equal(envOverrideOk.ok, true);
});

test('updateCredential rotates saved admin email and scrypt password hash securely', () => {
  const auth = createAdminAuthService({ sessionSecret: 'unit-test-secret' });
  const claimed = auth.claimFirstRunCredential(
    { email: 'old-admin@example.com', password: 'InitialPassword1' },
    undefined,
    {}
  );
  assert.equal(claimed.ok, true);
  if (!claimed.ok) return;

  const wrongCurrent = auth.updateCredential(
    { currentPassword: 'WrongPassword1', newEmail: 'sophiastyle@gmail.com', newPassword: 'UpdatedPassword9!' },
    claimed.credential,
    {}
  );
  assert.equal(wrongCurrent.ok, false);

  const envBlocked = auth.updateCredential(
    { currentPassword: 'InitialPassword1', newEmail: 'sophiastyle@gmail.com', newPassword: 'UpdatedPassword9!' },
    claimed.credential,
    { ADMIN_EMAIL: 'sophiastyle@gmail.com', ADMIN_PASSWORD: 'EnvPassword9!' }
  );
  assert.equal(envBlocked.ok, false);

  const updated = auth.updateCredential(
    { currentPassword: 'InitialPassword1', newEmail: 'sophiastyle@gmail.com', newPassword: 'UpdatedPassword9!' },
    claimed.credential,
    {}
  );
  assert.equal(updated.ok, true);
  if (!updated.ok) return;

  assert.equal(updated.admin.email, 'sophiastyle@gmail.com');
  const loginWithNew = auth.verifyAdminLogin(
    { email: 'sophiastyle@gmail.com', password: 'UpdatedPassword9!' },
    updated.credential,
    {}
  );
  assert.equal(loginWithNew.ok, true);
});
