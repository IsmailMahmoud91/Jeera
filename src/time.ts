import { toArabicDigits } from '@/theme';

/** "٣:٠٥ م": the time of day on this device, in Arabic digits. */
export function clockTime(ms: number): string {
  const d = new Date(ms);
  const h = d.getHours();
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${toArabicDigits(`${hour12}:${minutes}`)} ${h < 12 ? 'ص' : 'م'}`;
}

/** "النهارده", "امبارح" or a date, for the line between two days of messages. */
export function dayLabel(ms: number, now = Date.now()): string {
  const start = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((start(now) - start(ms)) / 86_400_000);
  if (days === 0) return 'النهارده';
  if (days === 1) return 'امبارح';
  const d = new Date(ms);
  return toArabicDigits(`${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`);
}
