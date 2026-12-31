import { ReviewList } from '@/components/ReviewList';
import { api } from '@/data/api';

const load = () => api.listPendingNewGroups();

/** Jeera staff: approve or reject requests to start a new group. */
export default function StaffReview() {
  return (
    <ReviewList
      title="مراجعة الجروبات الجديدة"
      subtitle="اتأكد من الإثبات ومن إن اللينك لجروب العمارة فعلاً."
      emptyText="مفيش جروبات جديدة مستنية مراجعة."
      load={load}
    />
  );
}
