import type { BookingStatus, ServiceCategory } from '../types';

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  'AC & Cooling',
  'Electrical & Solar',
  'Plumbing',
  'Home Healthcare',
  'Deep Cleaning',
  'Appliance Repair',
];

export const PAKISTAN_CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi'];

export const AREAS_BY_CITY: Record<string, string[]> = {
  Lahore: ['Gulberg III', 'DHA Phase 5', 'Model Town', 'Johar Town'],
  Karachi: ['Clifton Block 4', 'DHA Phase 6', 'PECHS', 'Gulshan-e-Iqbal'],
  Islamabad: ['F-7 Markaz', 'F-10 Markaz', 'DHA Phase 2', 'G-11 Markaz'],
  Rawalpindi: ['Bahria Town', 'Chaklala Scheme III', 'Saddar'],
};

export const TIME_SLOTS = [
  '09:00 AM - 11:00 AM',
  '11:00 AM - 01:00 PM',
  '02:00 PM - 04:00 PM',
  '04:00 PM - 06:00 PM',
  '06:00 PM - 08:00 PM',
];

export const BOOKING_STATUS_ORDER: BookingStatus[] = [
  'Requested',
  'Accepted',
  'On the way',
  'In Progress',
  'Completed',
  'Cancelled',
];

export function formatPKR(amount: number): string {
  return `PKR ${Number(amount || 0).toLocaleString('en-PK')}`;
}

export function formatDateTime(iso: string | Date | undefined | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return date.toLocaleString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(iso: string | Date | undefined | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return date.toLocaleDateString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getStatusVisual(status: BookingStatus | string): {
  bg: string;
  text: string;
  border: string;
} {
  switch (status) {
    case 'Completed':
    case 'Verified':
    case 'Paid':
      return {
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
      };
    case 'On the way':
    case 'In Progress':
      return {
        bg: 'bg-teal-50',
        text: 'text-teal-700',
        border: 'border-teal-200',
      };
    case 'Accepted':
      return {
        bg: 'bg-sky-50',
        text: 'text-sky-700',
        border: 'border-sky-200',
      };
    case 'Requested':
    case 'Pending':
      return {
        bg: 'bg-amber-50',
        text: 'text-amber-800',
        border: 'border-amber-200',
      };
    case 'Cancelled':
    case 'Rejected':
    case 'Unpaid':
      return {
        bg: 'bg-rose-50',
        text: 'text-rose-700',
        border: 'border-rose-200',
      };
    default:
      return {
        bg: 'bg-slate-100',
        text: 'text-slate-700',
        border: 'border-slate-200',
      };
  }
}

export function createIdempotencyKey(prefix = 'sahulat'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
