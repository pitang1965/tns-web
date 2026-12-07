// .mjs にしているのは、.ts から './x.ts' を import すると tsc が拒否するため（allowImportingTsExtensions 未設定）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// userUtils.ts は '@/lib/...' を拡張子なしで import するため、node 単体で解決できるよう src/ の .ts に向ける
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      specifier = new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href;
    }
    return nextResolve(specifier, context);
  },
});
// 静的 import は registerHooks より先に解決されるため、動的 import にする
const { isAdmin } = await import('./userUtils.ts');

function withAdminEmails(value, fn) {
  const prev = process.env.ADMIN_EMAILS;
  process.env.ADMIN_EMAILS = value;
  try {
    fn();
  } finally {
    if (prev === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = prev;
  }
}

test('isAdmin: 未認証メールは一覧に含まれていても管理者にしない', () => {
  withAdminEmails('admin@example.com', () => {
    assert.equal(isAdmin({ email: 'admin@example.com', email_verified: false }), false);
    assert.equal(isAdmin({ email: 'admin@example.com' }), false);
    assert.equal(isAdmin({ email: 'admin@example.com', email_verified: true }), true);
  });
});

test('isAdmin: 大文字や前後の空白があっても一致する', () => {
  withAdminEmails(' Admin@Example.com , other@example.com', () => {
    assert.equal(isAdmin({ email: 'ADMIN@example.COM ', email_verified: true }), true);
    assert.equal(isAdmin({ email: 'other@example.com', email_verified: true }), true);
    assert.equal(isAdmin({ email: 'stranger@example.com', email_verified: true }), false);
  });
});

test('isAdmin: 末尾カンマでできた空の項目に、空のメールが一致しない', () => {
  withAdminEmails('admin@example.com,', () => {
    for (const email of ['', '   ', undefined, null]) {
      assert.equal(isAdmin({ email, email_verified: true }), false);
    }
  });
});
