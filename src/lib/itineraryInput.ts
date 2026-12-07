import type { ClientItineraryInput } from '@/data/schemas/itinerarySchema';

type DayPlans = ClientItineraryInput['dayPlans'];

// 座標が緯度・経度とも null のときは「場所未設定」として location ごと null にする。
// 作成と更新で同じ扱いにするため、両方のアクションからここを通す。
export function clearEmptyLocations(dayPlans: DayPlans): DayPlans {
  return dayPlans.map((day) => ({
    ...day,
    activities: day.activities.map((activity) =>
      activity.place?.location?.latitude === null &&
      activity.place.location.longitude === null
        ? { ...activity, place: { ...activity.place, location: null } }
        : activity,
    ),
  }));
}
