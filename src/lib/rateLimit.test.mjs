// .mjs にしているのは、.ts から './x.ts' を import すると tsc が拒否するため（allowImportingTsExtensions 未設定）
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { getClientIp } from './rateLimit.ts';

const req = (headers) => ({ headers: new Headers(headers) });
const BOTH = {
  'cf-connecting-ip': '203.0.113.1',
  'x-forwarded-for': '198.51.100.9, 203.0.113.1',
};

const originalVercel = process.env.VERCEL;
afterEach(() => {
  if (originalVercel === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = originalVercel;
});

test('getClientIp: VPS(Cloudflare Tunnel)では偽装できる x-forwarded-for より cf-connecting-ip を使う', () => {
  delete process.env.VERCEL;
  assert.equal(getClientIp(req(BOTH)), '203.0.113.1');
});

test('getClientIp: Vercel では送信者が付けられる cf-connecting-ip を信用せず x-forwarded-for を使う', () => {
  process.env.VERCEL = '1';
  assert.equal(getClientIp(req(BOTH)), '198.51.100.9');
});
