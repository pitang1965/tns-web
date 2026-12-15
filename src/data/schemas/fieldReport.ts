import { z } from 'zod';

/**
 * 現地報告（Field Report）のスキーマ。
 *
 * 用語の定義は CONTEXT.md、表示に関する privacy 判断は
 * docs/adr/0011-field-report-privacy-boundaries.md を参照。
 */

/** 本文の最大文字数 */
export const FIELD_REPORT_BODY_MAX = 300;

/** 地図・一覧に出す抜粋の最大文字数（第2段階で使用） */
export const FIELD_REPORT_EXCERPT_MAX = 80;

/** これより古い訪問年月の報告は、地図・一覧の「最新1件」に出さない（月数） */
export const FIELD_REPORT_STALE_MONTHS = 12;

/** 1ユーザーが24時間に投稿できる件数 */
export const FIELD_REPORT_DAILY_LIMIT = 5;

/**
 * 投稿できる訪問年月の遡り上限（年）。今日から見てこれより古い訪問は受け付けない。
 *
 * FIELD_REPORT_STALE_MONTHS とは別のしきい値であることに注意：
 *   FIELD_REPORT_MAX_AGE_YEARS = そもそも入力できるか（古すぎる体験は現在の判断に使えない）
 *   FIELD_REPORT_STALE_MONTHS  = 地図・一覧の「最新1件」に出すか（詳細ページでは全件表示する）
 */
export const FIELD_REPORT_MAX_AGE_YEARS = 5;

const YEAR_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

// 本文にURLを書かせない（ADR外の判断: 宣伝スパムの動機を消すため）。
// スキーム付きURL・www.始まり・裸のドメインの3系統を弾く。
const URL_PATTERNS = [
  /https?:\/\//i,
  /\bwww\.\w/i,
  /\b[\w-]+\.(com|net|org|jp|co|io|me|info|biz|xyz|shop|site|online|link|tokyo)\b/i,
];

export function containsUrl(value: string): boolean {
  return URL_PATTERNS.some((pattern) => pattern.test(value));
}

/** 'YYYY-MM' 形式の現在の年月を返す */
export function currentYearMonth(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * 投稿できる最も古い訪問年月を 'YYYY-MM' で返す。
 * 固定の年ではなく今日からの相対で求めるため、時が経てば自動的に前へずれる。
 */
export function earliestVisitedYearMonth(now: Date = new Date()): string {
  const year = now.getFullYear() - FIELD_REPORT_MAX_AGE_YEARS;
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/** 'YYYY-MM' を「2026年8月」のような表示用文字列にする */
export function formatYearMonth(yearMonth: string): string {
  const match = YEAR_MONTH_PATTERN.exec(yearMonth);
  if (!match) return yearMonth;
  const [year, month] = yearMonth.split('-');
  return `${year}年${Number(month)}月`;
}

/**
 * 訪問年月が「古い」かどうか。地図・一覧の最新1件の足切りに使う。
 * 基準は FIELD_REPORT_STALE_MONTHS ヶ月。
 */
export function isStaleYearMonth(
  yearMonth: string,
  now: Date = new Date(),
): boolean {
  if (!YEAR_MONTH_PATTERN.test(yearMonth)) return true;
  const [year, month] = yearMonth.split('-').map(Number);
  const monthsElapsed =
    (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month);
  return monthsElapsed > FIELD_REPORT_STALE_MONTHS;
}

/** 本文から抜粋を作る（第2段階の非正規化キャッシュ用） */
export function buildExcerpt(body: string): string {
  const normalized = body.replace(/\s+/g, ' ').trim();
  return normalized.length <= FIELD_REPORT_EXCERPT_MAX
    ? normalized
    : `${normalized.slice(0, FIELD_REPORT_EXCERPT_MAX)}…`;
}

export const visitedYearMonthSchema = z
  .string()
  .regex(YEAR_MONTH_PATTERN, '訪問年月の形式が正しくありません')
  .refine((value) => value >= earliestVisitedYearMonth(), {
    message: `訪問年月は${FIELD_REPORT_MAX_AGE_YEARS}年以内を指定してください`,
  })
  .refine((value) => value <= currentYearMonth(), {
    message: '訪問年月に未来は指定できません',
  });

/** 本文は任意（回答だけの報告を認める）。空文字は「本文なし」 */
export const fieldReportBodySchema = z
  .string()
  .trim()
  .max(
    FIELD_REPORT_BODY_MAX,
    `報告は${FIELD_REPORT_BODY_MAX}文字以内で入力してください`,
  )
  .refine((value) => !containsUrl(value), {
    message: 'URLは投稿できません。URLを除いてご記入ください',
  });

/**
 * 決まった問いと選択肢。回答は「その人がその月に見た事実」として1件ずつ並べ、
 * 集計して点数にはしない（CONTEXT.md「現地報告」）。
 * 未回答はキー自体を持たない（「わからない」とは区別する）。
 */
export const FIELD_REPORT_QUESTIONS = [
  {
    key: 'overnight',
    question: '車中泊できましたか？',
    short: '車中泊',
    options: [
      { value: 'ok', label: 'できた' },
      { value: 'prohibited', label: '禁止表示あり' },
      { value: 'unknown', label: 'わからない' },
    ],
  },
  {
    key: 'quiet',
    question: '夜は静かでしたか？',
    short: '夜',
    options: [
      { value: 'quiet', label: '静か' },
      { value: 'somewhat_noisy', label: 'ややうるさい' },
      { value: 'noisy', label: 'うるさい' },
    ],
  },
  {
    key: 'toilet',
    question: 'トイレは使えましたか？',
    short: 'トイレ',
    options: [
      { value: 'usable', label: '使えた' },
      { value: 'unusable', label: '使えなかった' },
      { value: 'none', label: 'なかった' },
    ],
  },
  {
    key: 'price',
    question: '料金は掲載どおりでしたか？',
    short: '料金',
    options: [
      { value: 'as_listed', label: '掲載どおり' },
      { value: 'different', label: '違った' },
    ],
  },
] as const;

/** 問いの選択肢の値の一覧。保存の形（Mongoose の enum）はここから作る */
export function optionValues(key: (typeof FIELD_REPORT_QUESTIONS)[number]['key']): string[] {
  const q = FIELD_REPORT_QUESTIONS.find((question) => question.key === key);
  return q ? q.options.map((option) => option.value) : [];
}

// 型の都合で値を手書きしている。FIELD_REPORT_QUESTIONS と一致することはテストで保証する。
export const fieldReportAnswersSchema = z
  .object({
    overnight: z.enum(['ok', 'prohibited', 'unknown']),
    quiet: z.enum(['quiet', 'somewhat_noisy', 'noisy']),
    toilet: z.enum(['usable', 'unusable', 'none']),
    price: z.enum(['as_listed', 'different']),
  })
  .partial();

export type FieldReportAnswers = z.infer<typeof fieldReportAnswersSchema>;
export type FieldReportQuestionKey = keyof FieldReportAnswers;

export function countAnswers(answers: FieldReportAnswers | undefined): number {
  return Object.values(answers ?? {}).filter(Boolean).length;
}

/** 回答を「車中泊: できた」の形の表示用ラベル列にする（問いの順を保つ） */
export function formatAnswers(
  answers: FieldReportAnswers | undefined,
): string[] {
  if (!answers) return [];
  return FIELD_REPORT_QUESTIONS.flatMap((q) => {
    const value = answers[q.key];
    const option = q.options.find((o) => o.value === value);
    return option ? [`${q.short}: ${option.label}`] : [];
  });
}

export const fieldReportInputSchema = z
  .object({
    spotId: z.string().min(1, 'スポットが指定されていません'),
    visitedYearMonth: visitedYearMonthSchema,
    answers: fieldReportAnswersSchema.default({}),
    body: fieldReportBodySchema.default(''),
  })
  .refine((v) => v.body.length > 0 || countAnswers(v.answers) > 0, {
    message: '問いに1つ以上答えるか、ひとことを書いてください',
  });

export type FieldReportInput = z.input<typeof fieldReportInputSchema>;

/** 通報の理由（任意入力） */
export const FIELD_REPORT_FLAG_REASON_MAX = 200;

export const fieldReportFlagSchema = z.object({
  reportId: z.string().min(1),
  reason: z.string().trim().max(FIELD_REPORT_FLAG_REASON_MAX).optional(),
});

/**
 * クライアントへ渡す現地報告。
 *
 * ADR-0011:
 *   - 投稿日時（createdAt）を含めない
 *   - 投稿者の識別子（Auth0 sub）を含めない。サーバー側で handle に変換済み
 */
export type PublicFieldReport = {
  id: string;
  visitedYearMonth: string;
  answers: FieldReportAnswers;
  body: string;
  handle: string;
  /** 閲覧者本人の投稿か（削除ボタンの表示判定に使う） */
  isOwn: boolean;
  /** 閲覧者が既に通報済みか（重複通報の抑止に使う） */
  isFlagged: boolean;
  /** 管理者にのみ true になりうる。一般ユーザーには非表示の報告自体が届かない */
  isHidden?: boolean;
  /** 管理者にのみ渡す通報件数 */
  flagCount?: number;
};

/**
 * 管理画面専用の現地報告。
 *
 * ADR-0011 の例外として `createdAt`（投稿日時）を含む。
 * スパム・荒らしの判断には連投の検知が必要なため。
 * この型を公開画面で使ってはならない（公開側は PublicFieldReport）。
 * 投稿者の識別子（Auth0 sub）は管理画面にも渡さない。
 */
export type AdminFieldReport = {
  id: string;
  spotId: string;
  /** スポット横断の一覧でのみ埋める */
  spotName?: string;
  visitedYearMonth: string;
  answers: FieldReportAnswers;
  body: string;
  handle: string;
  isHidden: boolean;
  flagCount: number;
  flagReasons: string[];
  /** ISO文字列。管理画面に限り表示してよい（ADR-0011 決定2の例外） */
  createdAt: string;
};

/** 管理画面の一覧タブ */
export type AdminFieldReportFilter = 'flagged' | 'hidden' | 'all';

export type FieldReportActionResult =
  | { success: true }
  | { success: false; error: string };
