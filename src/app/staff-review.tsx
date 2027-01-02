import { ReviewList } from '@/components/ReviewList';
import { api } from '@/data/api';

const load = () => api.listPendingNewGroups();

/** Jeera staff: approve or reject requests to start a new group. */
export default function StaffReview() {
  return (
    <ReviewList
      title="مراجعة المجموعات الجديدة"
      subtitle="اتأكد إن الإثبات للعمارة دي فعلاً قبل ما تقبل."
      emptyText="مفيش مجموعات جديدة مستنية مراجعة."
      load={load}
    />
  );
}
