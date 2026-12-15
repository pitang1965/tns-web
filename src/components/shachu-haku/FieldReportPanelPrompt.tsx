'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FIELD_REPORT_RETURN_PARAM } from './FieldReportDialog';
import { FieldReportVisitedQuestion } from './FieldReportVisitedQuestion';
import { capture } from '@/lib/analytics';

type FieldReportPanelPromptProps = {
  spotId: string;
  spotType: string;
};

/**
 * 地図パネル用の「ここに行ったことはありますか？」。
 * パネル内では回答シートを開かず、詳細ページへ移動してそこで開く
 * （ログイン往復からの復帰を詳細ページに一本化するため）。
 * スポットが替わったら状態を捨てるよう、呼び出し側で key={spotId} を付けること。
 */
export function FieldReportPanelPrompt({
  spotId,
  spotType,
}: FieldReportPanelPromptProps) {
  const router = useRouter();

  useEffect(() => {
    capture('field_report_prompt_viewed', {
      spot_id: spotId,
      spot_type: spotType,
      source: 'panel',
    });
  }, [spotId, spotType]);

  return (
    <FieldReportVisitedQuestion
      className="mt-3 pt-2 border-t border-gray-200 dark:border-gray-700"
      eventProps={{ spot_id: spotId, spot_type: spotType, source: 'panel' }}
      onYes={() =>
        router.push(`/shachu-haku/${spotId}?${FIELD_REPORT_RETURN_PARAM}=panel`)
      }
    />
  );
}
