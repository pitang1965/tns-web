import { Suspense, cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCampingSpotById } from '../../actions/campingSpots/admin';
import { getPublicFieldReportsBySpot } from '../../actions/fieldReports';
import { getNearestCampingSpots } from '../../actions/campingSpots/public';
import { prefecturePagePath } from '@/lib/prefectureSlugs';
import { logger } from '@/lib/logger';
import { CampingSpotTypeLabels } from '@/data/schemas/campingSpot';
import SpotDetailClient, { type NearbySpot } from './SpotDetailClient';
import { CampingSpotJsonLd, BreadcrumbJsonLd } from '@/components/seo/JsonLd';

/**
 * このページは ISR（静的キャッシュ）で配信する。詳細ページは Fluid Active CPU の
 * 約3割を占めており、アクセスごとの SSR + DB クエリをキャッシュ配信に置き換える。
 * - 現地報告の投稿・削除・非表示は revalidatePath(`/shachu-haku/${spotId}`) 済み
 * - スポットの更新・削除も campingSpots/admin.ts・csv.ts で revalidate する
 * - セッション依存の表示（自分の報告の削除ボタン等）は FieldReportSection が
 *   クライアントで取り直すため、ここでは cookies を読んではならない
 */
export const revalidate = 86400;

// ビルド時には何も生成せず、初回アクセス時に生成してキャッシュする
export async function generateStaticParams() {
  return [];
}

// generateMetadata とページ本体で同じスポットを2回取得しないよう重複排除する
const getCachedSpot = cache(getCampingSpotById);

type PageProps = {
  params: Promise<{ spotId: string }>;
};

export const generateMetadata = async ({
  params,
}: PageProps): Promise<Metadata> => {
  try {
    const { spotId } = await params;
    const spot = await getCachedSpot(spotId);

    if (!spot) {
      return {
        title: '車中泊スポットが見つかりません | 車旅のしおり',
        description: '指定された車中泊スポットの情報が見つかりませんでした。',
        openGraph: {
          title: '車中泊スポットが見つかりません | 車旅のしおり',
          description: '指定された車中泊スポットの情報が見つかりませんでした。',
          images: [
            {
              url: 'https://tabi.over40web.club/shachu-haku.webp',
              width: 1200,
              height: 629,
              alt: '車中泊スポット - 車旅のしおり',
            },
          ],
          locale: 'ja_JP',
          type: 'website',
        },
        twitter: {
          card: 'summary_large_image',
        },
      };
    }

    const title = `${spot.name} | 車中泊スポット - 車旅のしおり`;
    const typeLabel =
      CampingSpotTypeLabels[spot.type as keyof typeof CampingSpotTypeLabels];
    const priceInfo = spot.pricing.isFree
      ? '無料'
      : spot.pricing.pricePerNight
        ? `¥${spot.pricing.pricePerNight}`
        : '料金要確認';
    const description = `${spot.prefecture}の${typeLabel}「${spot.name}」の車中泊スポット情報。${priceInfo}。${spot.address}`;
    const url = `https://tabi.over40web.club/shachu-haku/${spotId}`;

    return {
      title: title,
      description: description,
      keywords: `車中泊スポット,${spot.prefecture},${typeLabel},${spot.name},車中泊,車旅`,
      openGraph: {
        title: title,
        description: description,
        url: url,
        images: [
          {
            url: 'https://tabi.over40web.club/shachu-haku.webp',
            width: 1200,
            height: 629,
            alt: `${spot.name} - 車中泊スポット`,
          },
        ],
        locale: 'ja_JP',
        type: 'website',
      },
      twitter: {
        card: 'summary',
      },
      alternates: {
        canonical: `/shachu-haku/${spotId}`,
      },
    };
  } catch (error) {
    console.error('Error generating metadata:', error);
    return {
      title: '車中泊スポット | 車旅のしおり',
      description: '車中泊スポットの詳細情報をご覧いただけます。',
      openGraph: {
        title: '車中泊スポット | 車旅のしおり',
        description: '車中泊スポットの詳細情報をご覧いただけます。',
        images: [
          {
            url: 'https://tabi.over40web.club/shachu-haku.webp',
            width: 1200,
            height: 629,
            alt: '夜の車中泊スポット - 車旅のしおり',
          },
        ],
        locale: 'ja_JP',
        type: 'website',
      },
      twitter: {
        card: 'summary',
      },
    };
  }
};

type SpotDetailPageProps = {
  params: Promise<{ spotId: string }>;
};

export default async function SpotDetailPage({ params }: SpotDetailPageProps) {
  const { spotId } = await params;

  if (!spotId) {
    console.error('SpotDetailPage: No spotId provided in params');
    notFound();
  }

  let spot;
  try {
    spot = await getCachedSpot(spotId);
  } catch (error) {
    // Enhanced error logging for debugging Facebook WebView issues
    console.error('SpotDetailPage: Error loading spot:', {
      spotId: spotId,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    });
    notFound();
  }

  if (!spot) {
    console.error('SpotDetailPage: Spot not found for ID:', spotId);
    notFound();
  }

  const typeLabel =
    CampingSpotTypeLabels[spot.type as keyof typeof CampingSpotTypeLabels] ||
    spot.type;

  // 現地報告はサーバー側で「匿名ビュー」を取得して渡す。投稿・削除後は
  // revalidatePath と router.refresh() でここが再実行される。
  // ログイン中のビューアー固有表示は FieldReportSection がクライアントで取り直す。
  const fieldReports = await getPublicFieldReportsBySpot(spotId);

  // 近くのスポットへのリンク。取れなくても本体の表示は止めない。
  let nearbySpots: NearbySpot[] = [];
  try {
    const nearest: NearbySpot[] = await getNearestCampingSpots(
      spot.coordinates[1],
      spot.coordinates[0],
      6,
    );
    // クライアントへ渡す props を必要な項目だけに絞る
    nearbySpots = nearest
      .filter((s) => s._id !== spotId)
      .slice(0, 5)
      .map(({ _id, name, type, distance, pricing }) => ({
        _id,
        name,
        type,
        distance,
        pricing: { isFree: pricing.isFree, pricePerNight: pricing.pricePerNight },
      }));
  } catch (error) {
    logger.error(
      error instanceof Error ? error : new Error('Error fetching nearby spots'),
      { spotId },
    );
  }

  const prefecturePath = prefecturePagePath(spot.prefecture);

  return (
    <>
      <CampingSpotJsonLd
        name={spot.name}
        description={`${spot.prefecture}の${typeLabel}「${spot.name}」。${spot.address}`}
        address={spot.address}
        prefecture={spot.prefecture}
        latitude={spot.coordinates[1]}
        longitude={spot.coordinates[0]}
        spotType={typeLabel}
        isFree={spot.pricing.isFree}
        pricePerNight={spot.pricing.pricePerNight}
        url={`https://tabi.over40web.club/shachu-haku/${spotId}`}
      />
      <BreadcrumbJsonLd
        items={[
          { name: 'ホーム', url: 'https://tabi.over40web.club' },
          {
            name: '車中泊マップ',
            url: 'https://tabi.over40web.club/shachu-haku',
          },
          ...(prefecturePath
            ? [
                {
                  name: spot.prefecture,
                  url: `https://tabi.over40web.club${prefecturePath}`,
                },
              ]
            : []),
          {
            name: spot.name,
            url: `https://tabi.over40web.club/shachu-haku/${spotId}`,
          },
        ]}
      />
      <Suspense fallback={null}>
        <SpotDetailClient
          spot={spot}
          fieldReports={fieldReports}
          nearbySpots={nearbySpots}
          prefecturePath={prefecturePath}
        />
      </Suspense>
    </>
  );
}
