import posthog from 'posthog-js';

/**
 * PostHog で計測する名付きドメインイベント。
 *
 * CONTEXT.md のドメイン用語に対応する。オートキャプチャ（ページビュー・クリック）
 * とは別に、ファネル/定着分析の起点となる重要操作を明示的に計測する。
 * 詳細は docs/adr/0005-posthog-replaces-google-analytics.md を参照。
 */
export type AnalyticsEvent =
  | 'itinerary_created' // 旅程の作成
  | 'itinerary_published' // 旅程の公開（非公開→公開）
  | 'full_day_route_search' // 全体ルート検索
  | 'mid_trip_route_search' // 途中からのルート検索
  | 'camping_spot_viewed' // 車中泊スポット詳細の閲覧
  | 'spot_search' // スポットのキーワード検索（query / source を伴う）
  | 'diagnosis_completed' // 診断の完了
  | 'camping_spot_submitted' // スポット投稿
  | 'spot_submit_cta_clicked' // スポット投稿への導線のクリック（source を伴う）
  | 'field_report_prompt_viewed' // 「行ったことはありますか？」が表示された（source: detail | panel）
  | 'field_report_visited_answered' // 「行ったことはありますか？」への回答（answer: yes | planning）
  | 'field_report_submit_clicked' // 回答シートの送信ボタン（auth_state=anonymous ならログインへ向かった）
  | 'field_report_submitted' // 現地報告の投稿成功
  | 'nafuda_ad_impression' // nafuda広告の表示（nafuda対象検索で上部広告枠に表示）
  | 'nafuda_ad_click' // nafuda広告のクリック
  | 'pwa_banner_shown'
  | 'pwa_banner_dismissed'
  | 'pwa_banner_install_clicked'
  | 'pwa_banner_app_installed'
  | 'android_app_link_clicked'; // 車中泊スポット一覧の「モバイルアプリを開く」ボタンのクリック

// posthog-js は init 前でも capture を呼べるが警告が出るため、初期化済みのみ送る
function isReady(): boolean {
  return (posthog as unknown as { __loaded?: boolean }).__loaded === true;
}

/**
 * 名付きイベントを PostHog に送信する。
 * 本番のみ PostHog が初期化されるため、開発環境やキー未設定時は何もしない。
 */
export function capture(
  event: AnalyticsEvent,
  properties?: Record<string, unknown>,
): void {
  if (typeof window === 'undefined' || !isReady()) return;
  try {
    posthog.capture(event, properties);
  } catch {
    // 計測の失敗はアプリ動作に影響させない
  }
}
