import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { buildingTitle } from '@/components/BuildingCard';
import { ReviewList } from '@/components/ReviewList';
import { api } from '@/data/api';
import type { Building } from '@/data/types';

/** Group admin: pending join requests for one building. */
export default function AdminScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [building, setBuilding] = useState<Building | null>(null);

  useEffect(() => {
    let alive = true;
    api.getBuilding(id).then((b) => alive && setBuilding(b));
    return () => {
      alive = false;
    };
  }, [id]);

  const load = useCallback(() => api.listPendingJoins(id), [id]);

  return (
    <ReviewList
      title="لوحة الأدمن"
      subtitle={building ? buildingTitle(building) : undefined}
      emptyText={
        api.mode === 'mock'
          ? 'وضع التجربة: مفيش مستخدمين تانيين، فمفيش طلبات تراجعها.'
          : 'مفيش طلبات مستنية دلوقتي.'
      }
      load={load}
    />
  );
}
