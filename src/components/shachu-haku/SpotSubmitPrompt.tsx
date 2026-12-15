import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  SpotSubmitLink,
  type SpotSubmitSource,
} from '@/components/shachu-haku/SpotSubmitLink';

type SpotSubmitPromptProps = {
  source: SpotSubmitSource;
  /** 都道府県ページでは県名を前置きして、土地勘のある読み手に向ける */
  prefecture?: string;
};

/** スポット投稿への入口カード（一覧ページ・都道府県ページの最下部） */
export function SpotSubmitPrompt({ source, prefecture }: SpotSubmitPromptProps) {
  return (
    <Card className="bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-700">
      <CardContent className="pt-6 pb-6">
        <div className="text-center space-y-3">
          <h2 className="text-lg font-semibold text-blue-900 dark:text-blue-100">
            {prefecture ? `${prefecture}の、` : ''}
            まだ載っていない車中泊場所を教えてください
          </h2>
          <SpotSubmitLink source={source}>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">
              <Plus className="w-4 h-4" />
              スポット投稿
            </Button>
          </SpotSubmitLink>
        </div>
      </CardContent>
    </Card>
  );
}
