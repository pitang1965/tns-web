import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import CampingSpot from '@/lib/models/CampingSpot';
import { ensureDbConnection } from '@/lib/database';
import { REGION_PREFECTURES } from '@/lib/prefectureCoordinates';
import { prefecturePagePath } from '@/lib/prefectureSlugs';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLd';


const title = '都道府県から探す車中泊スポット | 車旅のしおり';
const description =
  '全国の車中泊スポットを都道府県別に一覧できます。道の駅・SA/PA・RVパーク・オートキャンプ場などの料金・設備・現地報告を確認できます。';

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    title,
    description,
    url: 'https://tabi.over40web.club/shachu-haku/pref',
    siteName: '車旅のしおり',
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
  alternates: { canonical: '/shachu-haku/pref' },
};

export default async function PrefectureIndexPage() {
  // ISR にするとビルド中に DB へ繋ぎにいき、DB の不調でデプロイが落ちる。
  // 閲覧は少なく集計も軽いので、アクセスごとに描画する。
  await connection();
  await ensureDbConnection();
  const counts = await CampingSpot.aggregate<{ _id: string; n: number }>([
    { $group: { _id: '$prefecture', n: { $sum: 1 } } },
  ]);
  const countOf = new Map(counts.map((c) => [c._id, c.n]));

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
            name: '都道府県から探す',
            url: 'https://tabi.over40web.club/shachu-haku/pref',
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
        {' ＞ '}都道府県から探す
      </nav>
      <h1 className="text-3xl font-bold">都道府県から探す</h1>

      {Object.entries(REGION_PREFECTURES).map(([region, prefectures]) => (
        <section key={region} className="space-y-2">
          <h2 className="text-xl font-semibold">{region}</h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {prefectures.map((prefecture) => {
              const href = prefecturePagePath(prefecture);
              const n = countOf.get(prefecture) ?? 0;
              return (
                <li key={prefecture}>
                  {href && n > 0 ? (
                    <Link
                      href={href}
                      className="text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {prefecture}（{n}件）
                    </Link>
                  ) : (
                    <span className="text-gray-500">{prefecture}（0件）</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <p>
        <Link
          href="/shachu-haku"
          className="text-blue-600 dark:text-blue-400 hover:underline"
        >
          地図で車中泊スポットを探す
        </Link>
      </p>
    </div>
  );
}
