import { useEffect, useState } from 'react';
import {
  Calendar,
  CreditCard,
  FileText,
  Lock,
  MapPin,
  Phone,
  User as UserIcon,
} from 'lucide-react';
import type { Booking, BookingStatus, UserRole } from '../../types';
import {
  createIdempotencyKey,
  formatDateTime,
  formatPKR,
} from '../../utils/formatters';
import { StatusBadge } from '../common/StatusBadge';
import { VerifiedBadge } from '../common/VerifiedBadge';

interface BookingDetailPanelProps {
  booking: Booking | null;
  role: UserRole;
  onStatusChange?: (bookingId: string, status: BookingStatus, note: string) => Promise<void>;
  onPayWithWallet?: (bookingId: string, idempotencyKey: string) => Promise<void>;
  onViewReceipt?: (bookingId: string) => Promise<void>;
}

const NEXT_PROVIDER_ACTIONS: Record<string, Array<{ status: BookingStatus; label: string }>> = {
  Requested: [
    { status: 'Accepted', label: 'Accept Job' },
    { status: 'Cancelled', label: 'Decline' },
  ],
  Accepted: [
    { status: 'On the way', label: 'Mark On the Way' },
    { status: 'Cancelled', label: 'Cancel' },
  ],
  'On the way': [{ status: 'In Progress', label: 'Start Work' }],
  'In Progress': [{ status: 'Completed', label: 'Mark Completed' }],
};

export function BookingDetailPanel({
  booking,
  role,
  onStatusChange,
  onPayWithWallet,
  onViewReceipt,
}: BookingDetailPanelProps) {
  const [statusNote, setStatusNote] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [paymentKeyMap, setPaymentKeyMap] = useState<Record<string, string>>({});

  useEffect(() => {
    setStatusNote('');
  }, [booking?._id]);

  if (!booking) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center flex flex-col items-center justify-center h-full min-h-[380px]">
        <p className="font-display text-base font-semibold text-slate-900">
          Select a booking to inspect
        </p>
        <p className="mt-1 text-sm text-slate-500 max-w-sm">
          Choose any booking from the list on the left to review full service details, immutable status logs, and wallet payment status.
        </p>
      </div>
    );
  }

  const getOrCreatePaymentKey = (bookingId: string) => {
    if (paymentKeyMap[bookingId]) return paymentKeyMap[bookingId];
    const generated = createIdempotencyKey(`pay-${bookingId.slice(-6)}`);
    setPaymentKeyMap((prev) => ({ ...prev, [bookingId]: generated }));
    return generated;
  };

  const handleStatusUpdate = async (targetStatus: BookingStatus) => {
    if (!onStatusChange) return;
    setBusyAction(true);
    try {
      await onStatusChange(booking._id, targetStatus, statusNote);
      setStatusNote('');
    } finally {
      setBusyAction(false);
    }
  };

  const handlePayClick = async () => {
    if (!onPayWithWallet) return;
    setBusyAction(true);
    try {
      const idempotencyKey = getOrCreatePaymentKey(booking._id);
      await onPayWithWallet(booking._id, idempotencyKey);
    } finally {
      setBusyAction(false);
    }
  };

  const providerActions = NEXT_PROVIDER_ACTIONS[booking.status] || [];
  const canCustomerCancel =
    role === 'Customer' && (booking.status === 'Requested' || booking.status === 'Accepted');
  const canCustomerPay =
    role === 'Customer' &&
    booking.paymentStatus === 'Unpaid' &&
    booking.status !== 'Cancelled';

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-6 py-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-mono text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
              {booking.trackingNumber}
            </span>
            <span className="text-xs text-slate-500">{booking.category}</span>
          </div>
          <h2 className="mt-2 font-display text-lg font-bold text-slate-900">
            {booking.serviceTitle}
          </h2>
        </div>

        <div className="flex flex-col items-end gap-2">
          <StatusBadge status={booking.status} />
          <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
            {formatPKR(booking.amount)}
          </span>
        </div>
      </div>

      {/* Details Grid */}
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="space-y-2.5">
            <div className="flex items-start gap-2.5">
              <UserIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Customer</p>
                <p className="font-medium text-slate-900">{booking.customer?.name}</p>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                  <Phone className="w-3 h-3" />
                  <span>{booking.customer?.phone}</span>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Service Address</p>
                <p className="font-medium text-slate-900">{booking.address}</p>
                <p className="text-xs text-slate-500">
                  {booking.area}, {booking.city}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Scheduled Window</p>
                <p className="font-medium text-slate-900 tabular-nums">
                  {booking.scheduledDate}
                </p>
                <p className="text-xs text-slate-500">{booking.scheduledSlot}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <FileText className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Assigned Provider</p>
                <div className="flex items-center gap-2 flex-wrap mt-0.5">
                  <span className="font-medium text-slate-900">
                    {booking.providerProfile?.businessName || booking.provider?.name}
                  </span>
                  {booking.providerProfile?.isVerified && <VerifiedBadge compact />}
                </div>
              </div>
            </div>
          </div>
        </div>

        {booking.notes && (
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
            <span className="font-semibold text-slate-900">Customer Note: </span>
            {booking.notes}
          </div>
        )}

        {/* Payment & Receipt Strip */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600">Sahulat Wallet Payment</span>
              <StatusBadge status={booking.paymentStatus} />
            </div>
            {booking.receiptNumber ? (
              <p className="mt-1 text-xs text-slate-500 font-mono">
                Receipt {booking.receiptNumber} · Settled {formatDateTime(booking.paidAt)}
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">
                Protected by idempotent Sahulat Wallet checkout.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {canCustomerPay && onPayWithWallet && (
              <button
                type="button"
                disabled={busyAction}
                onClick={handlePayClick}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>{busyAction ? 'Processing...' : `Pay ${formatPKR(booking.amount)}`}</span>
              </button>
            )}

            {booking.paymentStatus === 'Paid' && onViewReceipt && (
              <button
                type="button"
                onClick={() => onViewReceipt(booking._id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-700" />
                <span>View Receipt</span>
              </button>
            )}
          </div>
        </div>

        {/* Status Transition Actions */}
        {((role === 'Provider' || role === 'Admin') && providerActions.length > 0 && onStatusChange) ||
        (canCustomerCancel && onStatusChange) ? (
          <div className="pt-2 border-t border-slate-200 space-y-3">
            <p className="text-xs font-semibold text-slate-700">Update Booking Status</p>
            <input
              type="text"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="Optional status update note (recorded permanently in audit log)"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
            />
            <div className="flex flex-wrap items-center gap-2.5">
              {(role === 'Provider' || role === 'Admin') &&
                providerActions.map((act) => (
                  <button
                    key={act.status}
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleStatusUpdate(act.status)}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                      act.status === 'Cancelled'
                        ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    {act.label}
                  </button>
                ))}

              {canCustomerCancel && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => handleStatusUpdate('Cancelled')}
                  className="px-4 py-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel Booking
                </button>
              )}
            </div>
          </div>
        ) : null}

        {/* Immutable Status History Timeline */}
        <div className="pt-4 border-t border-slate-200">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Status History Log
            </h3>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <Lock className="w-3 h-3" />
              <span>Immutable audit trail</span>
            </span>
          </div>

          <ol className="space-y-3">
            {(booking.statusHistory || []).map((entry, idx) => (
              <li key={entry._id || idx} className="flex items-start gap-3 text-xs">
                <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
                <div className="min-w-0 flex-1 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-semibold text-slate-900">{entry.status}</span>
                    <span className="text-slate-400 tabular-nums">
                      {formatDateTime(entry.timestamp)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-600">{entry.note}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Recorded by {entry.updatedByName} ({entry.updatedByRole})
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
