'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useUser } from '@auth0/nextjs-auth0/client';
import { NotebookPen } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { capture } from '@/lib/analytics';
import { getFieldReportsBySpot } from '@/app/actions/fieldReports';
import {
  FIELD_REPORT_RETURN_PARAM,
  FIELD_REPORT_SUBMIT_PARAM,
  FieldReportDialog,
  type FieldReportAuthState,
  type FieldReportSource,
} from './FieldReportDialog';
import { FieldReportItem } from './FieldReportItem';
import { FieldReportVisitedQuestion } from './FieldReportVisitedQuestion';
import type { PublicFieldReport } from '@/data/schemas/fieldReport';

type FieldReportSectionProps = {
  spotId: string;
  spotName: string;
  spotType: string;
  reports: PublicFieldReport[];
};

/**
 * 現地報告の一覧と投稿導線。
 *
 * 報告の一覧は詳細ページにのみ置く。地図・一覧への展開は、1年以内の報告があるスポットが
 * 100件を超えてから（CampingSpot への抜粋の非正規化とセットで行う）。
 *
 * 投稿の入口は「ここに行ったことはありますか？」の1タップ。表示した人の大半は
 * これから行く場所を選んでいる人で、報告するものを持っていない。行った人だけに頼み、
 * 「はい」の数で本当の分母を測る。「はい」→ 回答シート → 送信時にログイン。
 */
export function FieldReportSection({
  spotId,
  spotName,
  spotType,
  reports,
}: FieldReportSectionProps) {
  const { user, isLoading } = useUser();
  const { isAdmin, isLoading: isAdminLoading } = useAdminStatus();
  const pathname = usePathname();
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [source, setSource] = useState<FieldReportSource>('detail');
  const [autoSubmit, setAutoSubmit] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);
  const hasCapturedViewRef = useRef(false);
  const hasHandledReturnRef = useRef(false);

  const isLoggedIn = !!user;
  const needsEmailVerification = isLoggedIn && !user?.email_verified;

  // props の reports は ISR ページが匿名ビューで取得したもので、
  // isOwn / isFlagged / 管理者項目が入っていない。ログイン中だけ
  // ビューアー固有情報付きで取り直して上書きする。
  const [viewerReports, setViewerReports] = useState<
    PublicFieldReport[] | null
  >(null);
  const userSub = user?.sub ?? null;

  // 投稿・削除・通報・非表示の成功時に、子コンポーネントから取り直しを発火させる。
  // props（ISRページの匿名ビュー）の更新に頼ると、router.refresh() の反映タイミング
  // 次第で古い viewerReports が表示に残り続けるため、明示的に取り直す。
  const [refreshTick, setRefreshTick] = useState(0);
  const handleMutated = () => setRefreshTick((tick) => tick + 1);

  // props の内容が実際に変わったときだけ取り直すための指紋。
  // 依存配列に reports（配列そのもの）を入れてはならない：Server Action の応答は
  // ページの再レンダリングを伴い props が毎回新しい配列になるため、
  // 「取り直し→再レンダリング→取り直し…」の無限ループになる（実際に起きた）。
  const reportsKey = useMemo(
    () => reports.map((report) => report.id).join(','),
    [reports],
  );

  useEffect(() => {
    if (isLoading || !userSub) return;
    let cancelled = false;
    getFieldReportsBySpot(spotId)
      .then((result) => {
        if (!cancelled) setViewerReports(result);
      })
      .catch(() => {
        // 失敗しても匿名ビュー（props）のまま表示できるので握りつぶす
      });
    return () => {
      cancelled = true;
    };
  }, [isLoading, userSub, spotId, reportsKey, refreshTick]);

  // 未ログインに戻ったら state は消さず導出で匿名ビューへ切り替える
  // （Auth0 のログアウトはフルリダイレクトなので実際は再マウントされる）
  const displayReports = isLoggedIn && viewerReports ? viewerReports : reports;

  const authState: FieldReportAuthState = !isLoggedIn
    ? 'anonymous'
    : needsEmailVerification
      ? 'unverified'
      : 'verified';

  // 認証状態と管理者判定が確定するまでは計測しない（内訳が誤った値で記録されるため）
  const isAnalyticsReady = !isLoading && !isAdminLoading;

  const analyticsProps = useMemo(
    () => ({
      spot_id: spotId,
      spot_type: spotType,
      source: 'detail' as const,
      auth_state: authState,
      // 1件目を書かせるのと2件目以降を書かせるのは別の難易度なので必ず分けて記録する
      has_reports: displayReports.length > 0,
      report_count: displayReports.length,
      is_admin: isAdmin,
    }),
    [spotId, spotType, authState, displayReports.length, isAdmin],
  );

  // セクションが実際に画面内へ入ったときだけ「到達」として1回記録する。
  // ページ閲覧数を分母にすると、最下部まで来ていない人まで数えてしまう。
  useEffect(() => {
    if (!isAnalyticsReady || hasCapturedViewRef.current) return;
    const element = sectionRef.current;
    if (!element) return;

    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        if (hasCapturedViewRef.current) return;
        hasCapturedViewRef.current = true;
        capture('field_report_prompt_viewed', analyticsProps);
        observer.disconnect();
      },
      { threshold: 0.3 },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [isAnalyticsReady, analyticsProps]);

  // ログインからの復帰時、または地図パネルの「はい」から来たときは、回答シートまで連れて行く。
  // これがないと、ページ先頭へ着地し、最下部まで自力でスクロールし直さないと書けない。
  // 未ログイン・未認証でも開く（送信時にログインを求める）。
  useEffect(() => {
    if (!isAnalyticsReady || hasHandledReturnRef.current) return;
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    const returnParam = params.get(FIELD_REPORT_RETURN_PARAM);
    if (!returnParam) return;
    const shouldAutoSubmit = params.get(FIELD_REPORT_SUBMIT_PARAM) === '1';

    hasHandledReturnRef.current = true;

    // 目印は一度使ったら消す。この状態のURLが共有・ブックマークされても、
    // 別の人の画面で勝手にダイアログが開かないようにするため。
    router.replace(pathname, { scroll: false });

    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    // 開くのは次のフレーム。effect 内で同期的に state を変えると連鎖レンダリングになる。
    // cleanup で取り消さないこと: 上の ref で「処理済み」にしているため、Strict Mode の
    // 実行→取り消し→再実行や依存値の変化で取り消すと、二度と開かなくなる。
    requestAnimationFrame(() => {
      setSource(returnParam === 'panel' ? 'panel' : 'detail');
      setAutoSubmit(shouldAutoSubmit);
      setDialogOpen(true);
    });
  }, [isAnalyticsReady, pathname, router]);

  const handleVisitedYes = () => {
    setSource('detail');
    setAutoSubmit(false);
    setDialogOpen(true);
  };

  return (
    <Card ref={sectionRef}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <NotebookPen className="w-5 h-5" />
              現地報告
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              実際に訪れた方が見聞きしたことです。掲載情報より新しい場合があります。
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <FieldReportVisitedQuestion
          className="rounded-lg border bg-muted/40 p-3"
          eventProps={analyticsProps}
          onYes={handleVisitedYes}
          disabled={isLoading}
        />

        {displayReports.length === 0 ? (
          <p className="text-center py-4 text-sm text-muted-foreground">
            まだ報告がありません。
          </p>
        ) : (
          <ul className="space-y-3">
            {displayReports.map((report) => (
              <FieldReportItem
                key={report.id}
                report={report}
                isLoggedIn={isLoggedIn}
                isAdmin={isAdmin}
                onMutated={handleMutated}
              />
            ))}
          </ul>
        )}
      </CardContent>

      {!isLoading && (
        <FieldReportDialog
          spotId={spotId}
          spotName={spotName}
          spotType={spotType}
          authState={authState}
          source={source}
          hadReportsBefore={displayReports.length > 0}
          reportCountBefore={displayReports.length}
          isAdmin={isAdmin}
          open={dialogOpen}
          autoSubmit={autoSubmit}
          onOpenChange={setDialogOpen}
          onMutated={handleMutated}
        />
      )}
    </Card>
  );
}
