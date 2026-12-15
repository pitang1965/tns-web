import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import CampingSpot from '@/lib/models/CampingSpot';
import { ensureDbConnection } from '@/lib/database';
import {
  CampingSpotTypeLabels,
  type CampingSpotType,
} from '@/data/schemas/campingSpot';
import { prefectureFromSlug } from '@/lib/prefectureSlugs';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLd';
import { SpotSubmitPrompt } from '@/components/shachu-haku/SpotSubmitPrompt';

// 1日1回の再生成で十分（スポット追加は月数件）。保存時の即時更新はしない。
export const revalidate = 86400;

// ビルド時には生成せず、初回アクセス時に生成してキャッシュする（スポット詳細と同じ）
export async function generateStaticParams() {
  return [];
}

type PrefSpot = {
  _id: unknown;
  name: string;
  address?: string;
  type: CampingSpotType;
  pricing: { isFree: boolean; pricePerNight?: number };
  notes?: string;
  isOvernightProhibited?: boolean;
};

type PageProps = { params: Promise<{ pref: string }> };

// generateMetadata とページ本体で同じ県を2回取得しないよう重複排除する
const getPrefecturePage = cache(async (slug: string) => {
  const prefecture = prefectureFromSlug(slug);
  if (!prefecture) return null;

  await ensureDbConnection();
  const spots = await CampingSpot.find({ prefecture })
    .select('name address type pricing notes isOvernightProhibited')
    .sort({ address: 1 })
    .lean<PrefSpot[]>();
  if (spots.length === 0) return null;

  const byType = (Object.keys(CampingSpotTypeLabels) as CampingSpotType[])
    .map((type) => ({
      type,
      spots: spots.filter((s) => s.type === type),
    }))
    .filter((g) => g.spots.length > 0);
  const freeCount = spots.filter((s) => s.pricing.isFree).length;

  const summary = `${prefecture}の車中泊スポット${spots.length}件。${byType
    .map((g) => `${CampingSpotTypeLabels[g.type]}${g.spots.length}件`)
    .join('・')}、うち無料${freeCount}件。料金・設備・現地報告を確認できます。`;

  return { prefecture, slug, spots, byType, summary };
});

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { pref } = await params;
  const data = await getPrefecturePage(pref);
  if (!data) return { title: 'ページが見つかりません | 車旅のしおり' };

  const title = `${data.prefecture}の車中泊スポット一覧（${data.spots.length}件）| 車旅のしおり`;
  const url = `https://tabi.over40web.club/shachu-haku/pref/${data.slug}`;
  return {
    title,
    description: data.summary,
    openGraph: {
      title,
      description: data.summary,
      url,
      siteName: '車旅のしおり',
      images: [
        {
          url: 'https://tabi.over40web.club/shachu-haku.webp',
          width: 1200,
          height: 629,
          alt: `${data.prefecture}の車中泊スポット - 車旅のしおり`,
        },
      ],
      locale: 'ja_JP',
      type: 'website',
    },
    alternates: { canonical: `/shachu-haku/pref/${data.slug}` },
  };
}

function priceLabel(pricing: PrefSpot['pricing']): string {
  if (pricing.isFree) return '無料';
  return pricing.pricePerNight ? `¥${pricing.pricePerNight}` : '有料';
}

export default async function PrefecturePage({ params }: PageProps) {
  const { pref } = await params;
  const data = await getPrefecturePage(pref);
  if (!data) notFound();

  const { prefecture, slug, byType, summary } = data;

  return (
    <div className="container mx-auto p-4 space-y-6">
      <BreadcrumbJsonLd
        items={[
          { name: 'ホーム', url: 'https://tabi.over40web.club' },
          {
            name: '車中泊マップ',
            url: 'https://tabi.over40web.club/shachu-haku',
          },
          {
            name: prefecture,
            url: `https://tabi.over40web.club/shachu-haku/pref/${slug}`,
          },
        ]}
      />
      <nav className="text-sm text-gray-600 dark:text-gray-400">
        <Link href="/" className="hover:underline">
          ホーム
        </Link>
        {' ＞ '}
        <Link href="/shachu-haku" className="hover:underline">
          車中泊マップ
        </Link>
        {' ＞ '}
        <Link href="/shachu-haku/pref" className="hover:underline">
          都道府県から探す
        </Link>
        {' ＞ '}
        {prefecture}
      </nav>

      <h1 className="text-3xl font-bold">{prefecture}の車中泊スポット</h1>
      <p className="text-gray-700 dark:text-gray-300">{summary}</p>
      <p>
        <Link
          href="/shachu-haku"
          className="text-blue-600 dark:text-blue-400 hover:underline"
        >
          地図で探す
        </Link>
      </p>

      {byType.map((group) => (
        <section key={group.type} className="space-y-2">
          <h2 className="text-xl font-semibold">
            {CampingSpotTypeLabels[group.type]}（{group.spots.length}件）
          </h2>
          <ul className="divide-y divide-gray-200 dark:divide-gray-700">
            {group.spots.map((spot) => (
              <li key={String(spot._id)} className="py-2">
                <Link
                  href={`/shachu-haku/${String(spot._id)}`}
                  className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {spot.name}
                </Link>
                {spot.isOvernightProhibited && (
                  <span className="ml-2 text-sm text-red-600">⛔ 車中泊禁止</span>
                )}
                <span className="ml-2 text-sm text-gray-600 dark:text-gray-400">
                  {priceLabel(spot.pricing)}
                </span>
                {spot.address && (
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {spot.address.startsWith(prefecture)
                      ? spot.address.slice(prefecture.length)
                      : spot.address}
                  </p>
                )}
                {spot.notes && (
                  <p className="text-sm text-gray-700 dark:text-gray-300 line-clamp-1">
                    {spot.notes.length > 60
                      ? `${spot.notes.slice(0, 60)}…`
                      : spot.notes}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <SpotSubmitPrompt source="pref" prefecture={prefecture} />
    </div>
  );
}
