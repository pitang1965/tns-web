// .mjs にしているのは、.ts から './x.ts' を import すると tsc が拒否するため（allowImportingTsExtensions 未設定）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FIELD_REPORT_QUESTIONS,
  fieldReportAnswersSchema,
  currentYearMonth,
  fieldReportInputSchema,
  formatAnswers,
} from './fieldReport.ts';

const base = { spotId: 'x', visitedYearMonth: currentYearMonth() };

test('回答だけ（本文なし）の報告を受け付ける', () => {
  const r = fieldReportInputSchema.safeParse({ ...base, answers: { quiet: 'quiet' } });
  assert.equal(r.success, true);
  assert.equal(r.data.body, '');
});

test('本文だけの報告を受け付ける（従来どおり）', () => {
  assert.equal(fieldReportInputSchema.safeParse({ ...base, body: '静か' }).success, true);
});

test('回答も本文もない報告は拒否する（空白だけの本文も含む）', () => {
  assert.equal(fieldReportInputSchema.safeParse({ ...base, answers: {}, body: '  ' }).success, false);
});

test('選択肢にない値は拒否する', () => {
  assert.equal(fieldReportInputSchema.safeParse({ ...base, answers: { overnight: 'maybe' } }).success, false);
});

test('formatAnswers: 問いの順に「短い名前: 選択肢」で並べ、未回答は出さない', () => {
  assert.deepEqual(formatAnswers({ price: 'different', overnight: 'prohibited' }), [
    '車中泊: 禁止表示あり',
    '料金: 違った',
  ]);
});

test('入力チェック（zod）の選択肢が FIELD_REPORT_QUESTIONS と一致する', () => {
  const shape = fieldReportAnswersSchema.shape;
  assert.deepEqual(Object.keys(shape).sort(), FIELD_REPORT_QUESTIONS.map((q) => q.key).sort());
  for (const q of FIELD_REPORT_QUESTIONS) {
    assert.deepEqual(
      [...shape[q.key].unwrap().options].sort(),
      q.options.map((o) => o.value).sort(),
      q.key,
    );
  }
});
