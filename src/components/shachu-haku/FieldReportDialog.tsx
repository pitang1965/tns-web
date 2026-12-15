'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/use-toast';
import { createFieldReport } from '@/app/actions/fieldReports';
import { capture } from '@/lib/analytics';
import { celebrateSubmission, playCelebrationSound } from '@/lib/confetti';
import {
  FIELD_REPORT_BODY_MAX,
  FIELD_REPORT_QUESTIONS,
  countAnswers,
  earliestVisitedYearMonth,
  currentYearMonth,
  type FieldReportAnswers,
} from '@/data/schemas/fieldReport';

/** 投稿できるかどうかの状態。計測の内訳（どこで落ちているか）の軸になる */
export type FieldReportAuthState = 'anonymous' | 'unverified' | 'verified';

/** 「行ったことがある」がどこで押されたか。判定は入口ごとに見る */
export type FieldReportSource = 'detail' | 'panel';

/** ログインから戻ったときに、詳細ページでシートを開くための目印 */
export const FIELD_REPORT_RETURN_PARAM = 'report';

/** ログイン往復から戻ったときに付く目印。保存した回答を自動で送信する */
export const FIELD_REPORT_SUBMIT_PARAM = 'submit';

type Draft = {
  visitedYearMonth: string;
  answers: FieldReportAnswers;
  body: string;
};

// ログイン往復の間だけ回答を持つ。タブを閉じれば消える。
const draftKey = (spotId: string) => `fieldReportDraft:${spotId}`;

function readDraft(spotId: string): Draft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(draftKey(spotId));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

function clearDraft(spotId: string) {
  try {
    window.sessionStorage.removeItem(draftKey(spotId));
  } catch {
    /* 保存できない環境では何もしない */
  }
}

function previousYearMonth(now: Date = new Date()): string {
  return currentYearMonth(new Date(now.getFullYear(), now.getMonth() - 1, 1));
}

type FieldReportDialogProps = {
  spotId: string;
  spotName: string;
  spotType: string;
  authState: FieldReportAuthState;
  source: FieldReportSource;
  /** 投稿「前」に既に報告があったか。1件目と2件目以降を分けて集計するために使う */
  hadReportsBefore: boolean;
  reportCountBefore: number;
  isAdmin: boolean;
  open: boolean;
  /**
   * 開いたら保存済みの回答を自動で送信する（ログイン往復から戻ったとき）。
   * 本人は「ログインして送信」を押しているので、二重に確認を求めない。
   */
  autoSubmit?: boolean;
  onOpenChange: (open: boolean) => void;
  /** 投稿成功後にビューアー用リストの取り直しを親へ依頼する */
  onMutated?: () => void;
};

export function FieldReportDialog({
  spotId,
  spotName,
  spotType,
  authState,
  source,
  hadReportsBefore,
  reportCountBefore,
  isAdmin,
  open,
  autoSubmit = false,
  onOpenChange,
  onMutated,
}: FieldReportDialogProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  const thisMonth = currentYearMonth();
  const lastMonth = previousYearMonth();
  const earliestMonth = earliestVisitedYearMonth();

  // ログインから戻ったときは、送信前に保存した回答から再開する
  const [initialDraft] = useState(() => readDraft(spotId));
  // 既定値は「今月」。大半はタップ0回でそのまま正解になる。
  const [visitedYearMonth, setVisitedYearMonth] = useState(
    initialDraft?.visitedYearMonth ?? thisMonth,
  );
  const [showMonthInput, setShowMonthInput] = useState(
    !!initialDraft &&
      initialDraft.visitedYearMonth !== thisMonth &&
      initialDraft.visitedYearMonth !== lastMonth,
  );
  const [answers, setAnswers] = useState<FieldReportAnswers>(
    initialDraft?.answers ?? {},
  );
  const [body, setBody] = useState(initialDraft?.body ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const trimmedBody = body.trim();
  const answeredCount = countAnswers(answers);
  const remaining = FIELD_REPORT_BODY_MAX - body.length;
  const isOverLimit = remaining < 0;
  const hasContent = answeredCount > 0 || trimmedBody.length > 0;
  const canSubmit = hasContent && !isOverLimit && !isSubmitting;

  const resetForm = () => {
    setVisitedYearMonth(thisMonth);
    setShowMonthInput(false);
    setAnswers({});
    setBody('');
    clearDraft(spotId);
  };

  const handleOpenChange = (next: boolean) => {
    if (isSubmitting) return;
    if (!next) resetForm();
    onOpenChange(next);
  };

  const toggleAnswer = (key: keyof FieldReportAnswers, value: string) => {
    // 同じ選択肢をもう一度押すと未回答に戻す（「わからない」とは区別する）
    setAnswers((prev) => {
      const next = { ...prev } as Record<string, string>;
      if (next[key] === value) delete next[key];
      else next[key] = value;
      return next as FieldReportAnswers;
    });
  };

  const eventProps = {
    spot_id: spotId,
    spot_type: spotType,
    source,
    auth_state: authState,
    has_reports: hadReportsBefore,
    report_count: reportCountBefore,
    answered_count: answeredCount,
    has_body: trimmedBody.length > 0,
    is_admin: isAdmin,
  };

  /** 未ログイン・未認証のときは回答を保存してからログイン/認証へ送る */
  const handleLeaveToAuth = () => {
    if (!hasContent) return;
    capture('field_report_submit_clicked', eventProps);
    try {
      window.sessionStorage.setItem(
        draftKey(spotId),
        JSON.stringify({ visitedYearMonth, answers, body } satisfies Draft),
      );
    } catch {
      /* 保存できなくてもログインには進める */
    }
    if (authState === 'anonymous') {
      const returnTo = `${pathname}?${FIELD_REPORT_RETURN_PARAM}=${source}&${FIELD_REPORT_SUBMIT_PARAM}=1`;
      // Auth0 のログインはルートハンドラなのでフルリロードで遷移する
      window.location.assign(
        `/auth/login?returnTo=${encodeURIComponent(returnTo)}`,
      );
    } else {
      router.push('/account');
    }
  };

  const handleSubmit = async (isAuto = false) => {
    if (!canSubmit) return;
    // 自動送信のときは、ログイン前に押した時点で submit_clicked を記録済み
    if (!isAuto) capture('field_report_submit_clicked', eventProps);
    setIsSubmitting(true);

    // ブラウザのAutoplayポリシー対策: 送信前（ユーザージェスチャー有効中）にAudioContextを初期化。
    // 自動送信はジェスチャー外なので作らない（resume() が解決せず送信が止まりうる）。
    let audioCtx: AudioContext | undefined;
    if (!isAuto) {
      try {
        audioCtx = new AudioContext();
        await audioCtx.resume();
      } catch {
        /* Web Audio API非対応環境では無視 */
      }
    }

    const result = await createFieldReport({
      spotId,
      visitedYearMonth,
      answers,
      body: trimmedBody,
    });

    setIsSubmitting(false);

    if (!result.success) {
      // 祝わないので、確保したAudioContextは開いたままにしない
      audioCtx?.close().catch(() => {});
      toast({
        title: '投稿できませんでした',
        description: result.error,
        variant: 'destructive',
      });
      return;
    }

    capture('field_report_submitted', {
      ...eventProps,
      body_length: trimmedBody.length,
      auto_submitted: isAuto,
    });

    resetForm();
    onOpenChange(false);

    // 投稿成功！くす玉のような紙吹雪と祝福音でお祝い
    celebrateSubmission();
    playCelebrationSound(audioCtx);

    toast({
      title: '現地報告を投稿しました',
      description: 'ご協力ありがとうございます',
    });
    onMutated?.();
    router.refresh();
  };

  // ログインから戻って開いたら、1回だけ自動で送る。送れないときはシートを開いたまま理由を出す。
  const hasAutoSubmittedRef = useRef(false);
  useEffect(() => {
    if (!open || !autoSubmit || hasAutoSubmittedRef.current) return;
    hasAutoSubmittedRef.current = true;
    if (authState !== 'verified') {
      toast({
        title: 'まだ送信できません',
        description:
          authState === 'unverified'
            ? 'メールアドレスの認証が済むと送信できます'
            : 'ログインが完了していません',
        variant: 'destructive',
      });
      return;
    }
    // effect 内で同期的に state を変えないよう、次のタスクで送る
    void Promise.resolve().then(() => handleSubmit(true));
  });

  const chipClass = (selected: boolean) =>
    `cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors ${
      selected
        ? 'border-primary bg-primary text-primary-foreground'
        : 'border-input bg-background hover:bg-muted'
    }`;

  const isPresetMonth =
    !showMonthInput &&
    (visitedYearMonth === thisMonth || visitedYearMonth === lastMonth);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{spotName}はどうでしたか？</DialogTitle>
          <DialogDescription>
            答えられるものだけで大丈夫です。
            {authState === 'anonymous' && '送信にはログインが必要です。'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium mb-2">いつ頃？</legend>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={isPresetMonth && visitedYearMonth === thisMonth}
                className={chipClass(
                  isPresetMonth && visitedYearMonth === thisMonth,
                )}
                onClick={() => {
                  setShowMonthInput(false);
                  setVisitedYearMonth(thisMonth);
                }}
              >
                今月
              </button>
              <button
                type="button"
                aria-pressed={isPresetMonth && visitedYearMonth === lastMonth}
                className={chipClass(
                  isPresetMonth && visitedYearMonth === lastMonth,
                )}
                onClick={() => {
                  setShowMonthInput(false);
                  setVisitedYearMonth(lastMonth);
                }}
              >
                先月
              </button>
              <button
                type="button"
                aria-pressed={showMonthInput}
                className={chipClass(showMonthInput)}
                onClick={() => setShowMonthInput(true)}
              >
                それより前
              </button>
            </div>
            {showMonthInput && (
              <input
                aria-label="訪問年月"
                type="month"
                value={visitedYearMonth}
                max={thisMonth}
                min={earliestMonth}
                onChange={(event) => setVisitedYearMonth(event.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
            )}
          </fieldset>

          {FIELD_REPORT_QUESTIONS.map((q) => (
            <fieldset key={q.key} className="space-y-2">
              <legend className="text-sm font-medium mb-2">{q.question}</legend>
              <div className="flex flex-wrap gap-2">
                {q.options.map((option) => {
                  const selected = answers[q.key] === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      className={chipClass(selected)}
                      onClick={() => toggleAnswer(q.key, option.value)}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}

          <div className="space-y-2">
            <Label htmlFor="field-report-body">ひとこと（任意）</Label>
            <Textarea
              id="field-report-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={3}
              placeholder="例）入口の看板に「車中泊はご遠慮ください」と追加されていました。"
            />
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">
                URLは投稿できません
              </span>
              <span
                className={
                  isOverLimit ? 'text-destructive' : 'text-muted-foreground'
                }
              >
                残り{remaining}文字
              </span>
            </div>
          </div>

          <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
            匿名のニックネームと訪問年月とともにすぐ公開されます。投稿した日時や本名は表示されません。投稿はいつでも削除できます。
          </p>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isSubmitting}
            className="cursor-pointer"
          >
            キャンセル
          </Button>
          {authState === 'verified' ? (
            <Button
              onClick={() => handleSubmit()}
              disabled={!canSubmit}
              className="cursor-pointer"
            >
              {isSubmitting && <Spinner className="mr-2 h-4 w-4" />}
              送信する
            </Button>
          ) : (
            <Button
              onClick={handleLeaveToAuth}
              disabled={!hasContent || isOverLimit}
              className="cursor-pointer"
            >
              {authState === 'anonymous'
                ? 'ログインして送信'
                : 'メール認証をして送信'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
