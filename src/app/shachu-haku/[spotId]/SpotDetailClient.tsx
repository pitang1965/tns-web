'use client';

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { formatDate } from '@/lib/date';
import { useRecentUrls } from '@/hooks/useRecentUrls';
import { capture } from '@/lib/analytics';
import {
  ArrowLeft,
  Share2,
  Navigation,
  Map,
  MapPin,
  Search,
  Shield,
  Volume2,
  Link2,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { SpotHeightBadge } from '@/components/shachu-haku/SpotHeightBadge';
import { useToast } from '@/components/ui/use-toast';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { getOrCreateShortLink } from '@/app/actions/shortLinks';
import { AdLink } from '@/components/shachu-haku/AdLink';
import { AdSenseUnit } from '@/components/layout/AdSenseUnit';
import { SpotBasicInfoCard } from '@/components/shachu-haku/SpotBasicInfoCard';
import { SpotFacilitiesCard } from '@/components/shachu-haku/SpotFacilitiesCard';
import { SpotSecurityCard } from '@/components/shachu-haku/SpotSecurityCard';
import { SpotNightNoiseCard } from '@/components/shachu-haku/SpotNightNoiseCard';
import { SpotAmenitiesCard } from '@/components/shachu-haku/SpotAmenitiesCard';
import { SpotRestrictionsCard } from '@/components/shachu-haku/SpotRestrictionsCard';
import { FieldReportSection } from '@/components/shachu-haku/FieldReportSection';
import type { PublicFieldReport } from '@/data/schemas/fieldReport';

import {
  CampingSpotWithId,
  CampingSpotTypeLabels,
} from '@/data/schemas/campingSpot';
import {
  calculateSecurityLevel,
  calculateQuietnessLevel,
} from '@/lib/campingSpotUtils';
import {
  isFacebookBrowser,
  safeSocialShare,
  safeClipboardWrite,
} from '@/lib/browserDetection';
import {
  getTypeColor,
  getRatingColor,
  getPricingColor,
} from '@/lib/spotColorUtils';
import { openCurrentLocationRoute, showSpotOnMap } from '@/lib/mapNavigation';

// Dynamically import the map components to avoid SSR issues
const FacilityMap = dynamic(
  () => import('@/components/shachu-haku/FacilityMap'),
  {
    ssr: false,
    loading: () => (
      <div className="h-[400px] bg-gray-100 animate-pulse rounded-lg" />
    ),
  },
);

export type NearbySpot = {
  _id: string;
  name: string;
  type: CampingSpotWithId['type'];
  distance: number; // メートル
  pricing: { isFree: boolean; pricePerNight?: number };
};

type SpotDetailClientProps = {
  spot: CampingSpotWithId;
  fieldReports: PublicFieldReport[];
  nearbySpots: NearbySpot[];
  prefecturePath?: string;
};

export default function SpotDetailClient({
  spot,
  nearbySpots,
  prefecturePath,
  fieldReports,
}: SpotDetailClientProps) {
  const { toast } = useToast();
  const { isAdmin } = useAdminStatus();
  const pathname = usePathname();
  const { addUrl } = useRecentUrls();
  // 閲覧履歴に追加
  useEffect(() => {
    if (spot && spot.name) {
      addUrl(pathname, spot.name);
    }
  }, [spot, pathname, addUrl]);

  // 車中泊スポット閲覧を計測（スポットごとに1回）
  useEffect(() => {
    if (!spot?._id) return;
    capture('camping_spot_viewed', {
      spot_id: spot._id,
      spot_type: spot.type,
      prefecture: spot.prefecture,
    });
  }, [spot?._id, spot?.type, spot?.prefecture]);

  const handleShare = async () => {
    const url = window.location.href;
    const title = `${spot.name} - 車中泊スポット`;

    if (isFacebookBrowser()) {
      toast({
        title: 'ブラウザ環境について',
        description:
          'Facebook内ブラウザでは一部機能が制限されます。外部ブラウザでの閲覧を推奨します。',
        duration: 5000,
      });
    }

    const shareSuccess = await safeSocialShare({ title, url });
    if (shareSuccess) return;

    const clipboardSuccess = await safeClipboardWrite(url);
    if (clipboardSuccess) {
      toast({
        title: '共有リンクをコピーしました',
        description: 'URLがクリップボードにコピーされました',
      });
    } else {
      toast({
        title: '共有リンク',
        description: `以下のURLを手動でコピーしてください: ${url}`,
        duration: 10000,
      });
    }
  };

  // 管理者専用：このページのURLを短縮する
  const handleCreateShortLink = async () => {
    try {
      const { shortUrl } = await getOrCreateShortLink(window.location.href);
      const copied = await safeClipboardWrite(shortUrl);
      toast({
        title: copied ? '短縮URLを発行してコピーしました' : '短縮URLを発行しました',
        description: shortUrl,
      });
    } catch (error) {
      toast({
        title: 'エラー',
        description:
          error instanceof Error ? error.message : '短縮URLの発行に失敗しました',
        variant: 'destructive',
      });
    }
  };

  const securityLevel = calculateSecurityLevel(spot);
  const quietnessLevel = calculateQuietnessLevel(spot);

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* 車中泊禁止警告バナー */}
      {spot.isOvernightProhibited && (
        <div className="rounded-lg border-2 border-red-400 bg-red-50 dark:bg-red-950/40 dark:border-red-700 p-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl shrink-0">⛔</span>
            <div>
              <p className="font-bold text-red-800 dark:text-red-300 text-lg">
                このスポットは車中泊が禁止されています
              </p>
              <p className="text-sm text-red-700 dark:text-red-400 mt-1">
                貼り紙等により車中泊が明示的に禁止されている場所です。制限事項または備考に詳細を記載しています。マナーを守り、禁止場所での車中泊はお控えください。
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ヘッダー */}
      <div className="space-y-4">
        <nav className="text-sm text-gray-600 dark:text-gray-400">
          <Link href="/shachu-haku" className="hover:underline">
            車中泊マップ
          </Link>
          {prefecturePath && (
            <>
              {' ＞ '}
              <Link href={prefecturePath} className="hover:underline">
                {spot.prefecture}
              </Link>
            </>
          )}
          {' ＞ '}
          {spot.name}
        </nav>
        <div>
          <Link href="/shachu-haku">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              戻る
            </Button>
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
              {spot.name}
            </h1>
            <p className="text-gray-600 dark:text-gray-400">{spot.address}</p>
            {spot.updatedAt && (
              <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">
                {formatDate(spot.updatedAt.toString())}更新
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => openCurrentLocationRoute(spot.coordinates, toast)}
              variant="outline"
              size="sm"
              className="cursor-pointer"
            >
              <Navigation className="w-4 h-4 mr-2" />
              ルート検索
            </Button>
            <Button
              onClick={() => {
                const searchQuery = [spot.name, spot.address]
                  .filter(Boolean)
                  .join(' ');
                const url = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}&udm=50`;
                window.open(url, '_blank');
              }}
              variant="outline"
              size="sm"
              className="cursor-pointer"
              title="名称と住所で Google AI モード検索"
            >
              <Search className="w-4 h-4 mr-2" />
              AI検索
            </Button>
            <Button
              onClick={() => showSpotOnMap(spot.coordinates, toast)}
              variant="outline"
              size="sm"
              className="cursor-pointer"
            >
              <Map className="w-4 h-4 mr-2" />
              地図で表示
            </Button>
            <Button
              onClick={handleShare}
              variant="outline"
              size="sm"
              className="cursor-pointer"
            >
              <Share2 className="w-4 h-4 mr-2" />
              共有
            </Button>
            {isAdmin && (
              <Button
                onClick={handleCreateShortLink}
                variant="outline"
                size="sm"
                className="cursor-pointer"
              >
                <Link2 className="w-4 h-4 mr-2" />
                短縮URLを作る
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* バッジ */}
      <div className="flex gap-2 flex-wrap">
        {spot.isOvernightProhibited && (
          <Badge className="bg-red-600 text-white">⛔ 車中泊禁止</Badge>
        )}
        <Badge className={`${getTypeColor(spot.type)} text-white`}>
          {CampingSpotTypeLabels[spot.type]}
        </Badge>
        <Badge
          className={`${getPricingColor(
            spot.pricing.isFree,
            spot.pricing.pricePerNight,
          )} text-white`}
        >
          {spot.pricing.isFree
            ? '無料'
            : spot.pricing.pricePerNight
              ? `¥${spot.pricing.pricePerNight}`
              : '有料：？円'}
        </Badge>
        <SpotHeightBadge
          maxVehicleHeight={spot.maxVehicleHeight}
          noHeightLimit={spot.noHeightLimit}
          heightLimitCaution={spot.heightLimitCaution}
        />
        <Badge className={`${getRatingColor(securityLevel)} text-white`}>
          <Shield className="w-3 h-3 mr-1" />
          治安 {securityLevel}/5
        </Badge>
        <Badge className={`${getRatingColor(quietnessLevel)} text-white`}>
          <Volume2 className="w-3 h-3 mr-1" />
          静けさ {quietnessLevel}/5
        </Badge>
        {spot.isVerified && (
          <Badge className="bg-blue-500 text-white">✓ 確認済み</Badge>
        )}
      </div>

      <AdSenseUnit
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_DETAIL_TOP ?? ''}
      />

      {/* 施設マップ（全幅） */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            施設マップ
          </CardTitle>
        </CardHeader>
        <CardContent>
          <FacilityMap spot={spot} showTitle={false} showLegend={true} />
        </CardContent>
      </Card>

      {/* 情報カード（常に偶数の4枚を2列グリッド） */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <SpotBasicInfoCard spot={spot} />
        <SpotFacilitiesCard spot={spot} />
        <SpotSecurityCard spot={spot} />
        <SpotNightNoiseCard spot={spot} />
      </div>

      {/* 可変コンテンツ（全幅） */}
      <SpotAmenitiesCard spot={spot} />
      <SpotRestrictionsCard spot={spot} />

      {spot.notes && (
        <Card>
          <CardHeader>
            <CardTitle>備考</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
              {spot.notes}
            </p>
          </CardContent>
        </Card>
      )}

      {/* 現地報告（CONTEXT.md）。
          ここにあった「情報の修正を依頼する」カード（非公開のお問い合わせフォームへの導線）は、
          長期間誰にも使われなかったため削除した。掲載情報との違いも現地報告で受ける。 */}
      <FieldReportSection
        spotId={spot._id}
        spotName={spot.name}
        spotType={spot.type}
        reports={fieldReports}
      />

      {nearbySpots.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>近くの車中泊スポット</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-gray-200 dark:divide-gray-700">
              {nearbySpots.map((nearby) => (
                <li key={nearby._id} className="py-2">
                  <Link
                    href={`/shachu-haku/${nearby._id}`}
                    className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {nearby.name}
                  </Link>
                  <span className="ml-2 text-sm text-gray-600 dark:text-gray-400">
                    {CampingSpotTypeLabels[nearby.type]}・
                    {nearby.pricing.isFree
                      ? '無料'
                      : nearby.pricing.pricePerNight
                        ? `¥${nearby.pricing.pricePerNight}`
                        : '有料'}
                    ・約{(nearby.distance / 1000).toFixed(1)}km
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-3 flex-wrap">
        <AdLink
          href="https://amzn.to/48vDnfQ"
          label="ポータブル電源セール"
          shortLabel="ポタ電セール"
        />
        <AdLink
          href="https://amzn.to/4x55EUJ"
          label="緊急脱出ハンマー"
          shortLabel="緊急脱出用"
        />
      </div>

      <AdSenseUnit
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_DETAIL_BOTTOM ?? ''}
      />

    </div>
  );
}
