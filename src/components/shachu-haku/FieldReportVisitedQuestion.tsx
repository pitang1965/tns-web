'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { capture } from '@/lib/analytics';

type FieldReportVisitedQuestionProps = {
  /** field_report_visited_answered に載せる属性。source（detail | panel）を必ず含める */
  eventProps: Record<string, unknown> & { source: 'detail' | 'panel' };
  /** 「はい」を押したあとの動き（その場でシートを開く／詳細ページへ移る） */
  onYes: () => void;
  disabled?: boolean;
  className?: string;
};

/**
 * 「ここに行ったことはありますか？」の問い。詳細ページと地図パネルで共通。
 * 文言とイベントを1か所に保ち、source 間の比較（8週間後の判定）を成り立たせる。
 */
export function FieldReportVisitedQuestion({
  eventProps,
  onYes,
  disabled = false,
  className = '',
}: FieldReportVisitedQuestionProps) {
  const [planningAnswered, setPlanningAnswered] = useState(false);

  return (
    <div
      className={`flex items-center justify-between gap-2 flex-wrap ${className}`}
    >
      {planningAnswered ? (
        <p className="text-sm">行ったら、ぜひ様子を教えてください。</p>
      ) : (
        <>
          <p className="text-sm font-medium">ここに行ったことはありますか？</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={disabled}
              className="cursor-pointer"
              onClick={() => {
                capture('field_report_visited_answered', {
                  ...eventProps,
                  answer: 'yes',
                });
                onYes();
              }}
            >
              はい
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={disabled}
              className="cursor-pointer"
              onClick={() => {
                capture('field_report_visited_answered', {
                  ...eventProps,
                  answer: 'planning',
                });
                setPlanningAnswered(true);
              }}
            >
              これから行く
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
