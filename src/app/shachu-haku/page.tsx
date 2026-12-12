import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import ShachuHakuClient from './ShachuHakuClient';
import { serializeSpotTypes, spotTypesToLabel } from '@/lib/spotTypeFilter';
import { CampingMapJsonLd, BreadcrumbJsonLd } from '@/components/seo/JsonLd';

type Props = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const resolvedSearchParams = await searchParams;
  const q =
    typeof resolvedSearchParams.q === 'string' &&
    resolvedSearchParams.q.trim() !== ''
      ? resolvedSearchParams.q
      : undefined;
  const typeParamRaw =
    typeof resolvedSearchParams.type === 'string'
      ? resolvedSearchParams.type
      : undefined;
  // 複数種別（カンマ区切り）に対応。ラベルは「・」連結、URLは正規化したカンマ区切り。
  const typeLabel = spotTypesToLabel(typeParamRaw);
  const typeParam = serializeSpotTypes(typeParamRaw);

  // Build dynamic title and description
  const titleParts: string[] = [];
  const descriptionParts: string[] = [];

  if (typeLabel) {
    titleParts.push(typeLabel);
    descriptionParts.push(typeLabel);
  }

  if (q) {
    titleParts.push(`"${q}"`);
    descriptionParts.push(`「${q}」で検索`);
  }

  const title =
    titleParts.length > 0
      ? `${titleParts.join('・')}の車中泊スポット | 車旅のしおり`
      : '全国車中泊マップ | 車旅のしおり';

  const description =
    descriptionParts.length > 0
      ? `${descriptionParts.join(
          '・',
        )}の車中泊スポットを検索・閲覧できます。詳細情報、料金、設備、周辺施設などをご確認いただけます。`
      : '全国の車中泊スポットを検索・閲覧できます。道の駅、SA・PA、RVパークなど様々な種類のスポットの詳細情報、料金、設備、周辺施設などをご確認いただけます。';

  // Build URL with current search params for OGP
  const urlParams = new URLSearchParams();
  if (typeParam) urlParams.set('type', typeParam);
  if (q) urlParams.set('q', q);

  const ogUrl = urlParams.toString()
    ? `https://tabi.over40web.club/shachu-haku?${urlParams.toString()}`
    : 'https://tabi.over40web.club/shachu-haku';

  return {
    title,
    description,
    keywords:
      '車中泊マップ,車中泊スポット,車中泊地図,車中泊,スポット検索,道の駅,SA,PA,RVパーク,オートキャンプ場,車旅',
    openGraph: {
      title,
      description,
      url: ogUrl,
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
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
    alternates: {
      canonical: '/shachu-haku',
    },
  };
}

export default function ShachuHakuPage() {
  return (
    <>
      <CampingMapJsonLd />
      <BreadcrumbJsonLd
        items={[
          { name: 'ホーム', url: 'https://tabi.over40web.club' },
          {
            name: '車中泊マップ',
            url: 'https://tabi.over40web.club/shachu-haku',
          },
        ]}
      />
      <Suspense fallback={<div className="container mx-auto p-4">読み込み中...</div>}>
        <ShachuHakuClient />
      </Suspense>
      {/* 地図本体はクライアント描画なので、検索エンジンが辿れるリンクをサーバー側で出す */}
      <nav className="container mx-auto px-4 pb-6">
        <Link
          href="/shachu-haku/pref"
          className="text-blue-600 dark:text-blue-400 hover:underline"
        >
          都道府県から車中泊スポットを探す
        </Link>
      </nav>
    </>
  );
}
