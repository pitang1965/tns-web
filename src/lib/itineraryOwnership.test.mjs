// .mjs にしているのは、.ts から './x.ts' を import すると tsc が拒否するため（allowImportingTsExtensions 未設定）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownerQuery, isOwnedBy } from './itineraryOwnership.ts';

const NEVER = { 'owner.id': { $in: [] } };

test('ownerQuery: 認証情報が無いときは空オブジェクト（全件一致）を返さない', () => {
  for (const user of [null, undefined, {}, { sub: '', email: '' }]) {
    const q = ownerQuery(user);
    assert.notDeepEqual(q, {});
    assert.deepEqual(q, NEVER);
  }
});

test('ownerQuery: 未認証メールは所有の根拠にしない', () => {
  assert.deepEqual(
    ownerQuery({ email: 'a@example.com', email_verified: false }),
    NEVER,
  );
  assert.deepEqual(
    ownerQuery({ sub: 'auth0|1', email: 'a@example.com' }),
    { 'owner.id': 'auth0|1' },
  );
});

test('ownerQuery: sub と認証済みメールは $or で合成し、メールは正規化する', () => {
  assert.deepEqual(
    ownerQuery({ sub: 'auth0|1', email: ' A@Example.com ', email_verified: true }),
    { $or: [{ 'owner.id': 'auth0|1' }, { 'owner.email': 'a@example.com' }] },
  );
});

test('isOwnedBy: 未認証メールでは一致しない', () => {
  const owner = { id: 'google-oauth2|9', email: 'a@example.com' };
  assert.equal(isOwnedBy(owner, { sub: 'auth0|1', email: 'a@example.com' }), false);
  assert.equal(
    isOwnedBy(owner, { sub: 'auth0|1', email: 'A@example.com', email_verified: true }),
    true,
  );
  assert.equal(isOwnedBy(owner, null), false);
});
