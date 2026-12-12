import { MetadataRoute } from 'next';
import CampingSpot from '@/lib/models/CampingSpot';
import ItineraryModel from '@/lib/models/Itinerary';
import { ensureDbConnection } from '@/lib/database';
import { logger } from '@/lib/logger';
import { latestUpdateDate } from '@/data/updateNotes';
import { PREFECTURE_SLUGS } from '@/lib/prefectureSlugs';

const BASE_URL = 'https://tabi.over40web.club';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // 静的ページ
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${BASE_URL}/itineraries`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/shachu-haku`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/shachu-haku/pref`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/shachu-haku/shindan`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/shachu-haku/submit`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/help`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/updates`,
      lastModified: latestUpdateDate ? new Date(latestUpdateDate) : new Date(),
      changeFrequency: 'weekly',
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${BASE_URL}/terms`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${BASE_URL}/contact`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];

  try {
    await ensureDbConnection();

    const [campingSpots, publicItineraries] = await Promise.all([
      CampingSpot.find({}, { _id: 1, updatedAt: 1, prefecture: 1 })
        .sort({ updatedAt: -1 })
        .lean<{ _id: unknown; updatedAt?: Date; prefecture: string }[]>(),
      ItineraryModel.find({ isPublic: true }, { _id: 1, updatedAt: 1 })
        .sort({ updatedAt: -1 })
        .lean<{ _id: unknown; updatedAt?: Date }[]>(),
    ]);

    const campingSpotPages: MetadataRoute.Sitemap = campingSpots.map(
      (spot) => ({
        url: `${BASE_URL}/shachu-haku/${spot._id}`,
        lastModified: new Date(spot.updatedAt || Date.now()),
        changeFrequency: 'weekly',
        priority: 0.7,
      }),
    );

    // 県ページは0件だと404になるので、スポットのある県だけ載せる。
    // updatedAt 降順なので、県ごとに最初に出てきたものがその県の最終更新日時。
    const prefectureLastModified = new Map<string, Date>();
    for (const spot of campingSpots) {
      if (!prefectureLastModified.has(spot.prefecture)) {
        prefectureLastModified.set(
          spot.prefecture,
          new Date(spot.updatedAt || Date.now()),
        );
      }
    }
    const prefecturePages: MetadataRoute.Sitemap = [
      ...prefectureLastModified,
    ].flatMap(([prefecture, lastModified]) => {
      const slug = PREFECTURE_SLUGS[prefecture];
      return slug
        ? [
            {
              url: `${BASE_URL}/shachu-haku/pref/${slug}`,
              lastModified,
              changeFrequency: 'weekly' as const,
              priority: 0.8,
            },
          ]
        : [];
    });

    const itineraryPages: MetadataRoute.Sitemap = publicItineraries.map(
      (itinerary) => ({
        url: `${BASE_URL}/itineraries/${itinerary._id}`,
        lastModified: new Date(itinerary.updatedAt || Date.now()),
        changeFrequency: 'weekly',
        priority: 0.7,
      }),
    );

    return [
      ...staticPages,
      ...prefecturePages,
      ...campingSpotPages,
      ...itineraryPages,
    ];
  } catch (error) {
    logger.error(
      error instanceof Error ? error : new Error('Error generating sitemap'),
    );
    return staticPages;
  }
}
