import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Calendar, CheckCircle2, MapPin, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Booking, ServiceItem } from '../../types';
import { bookingApi, extractApiError } from '../../services/api';
import { formatPKR, TIME_SLOTS } from '../../utils/formatters';
import { VerifiedBadge } from '../common/VerifiedBadge';

interface BookServiceModalProps {
  service: ServiceItem | null;
  onClose: () => void;
  onSuccess?: (booking: Booking) => void;
}

interface BookingFormValues {
  area: string;
  address: string;
  scheduledDate: string;
  scheduledSlot: string;
  notes: string;
}

export function BookServiceModal({ service, onClose, onSuccess }: BookServiceModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);

  const todayStr = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BookingFormValues>({
    defaultValues: {
      area: service?.areasAvailable[0] || 'Gulberg III',
      address: '',
      scheduledDate: todayStr,
      scheduledSlot: TIME_SLOTS[0],
      notes: '',
    },
  });

  if (!service) return null;

  const onSubmit = async (values: BookingFormValues) => {
    setSubmitting(true);
    setServerError('');
    try {
      const res = await bookingApi.create({
        serviceId: service._id,
        area: values.area,
        address: values.address,
        scheduledDate: values.scheduledDate,
        scheduledSlot: values.scheduledSlot,
        notes: values.notes,
      });
      setCreatedBooking(res.booking);
      if (onSuccess) onSuccess(res.booking);
    } catch (err) {
      setServerError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-slate-900 truncate">
              {createdBooking ? 'Booking Confirmed' : 'Book Service'}
            </h2>
            <p className="text-xs text-slate-500 truncate">
              {service.category} · {service.city}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {createdBooking ? (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-emerald-950">
                  Service Request Submitted
                </p>
                <p className="mt-1 text-xs text-emerald-800">
                  Your unique tracking number is{' '}
                  <span className="font-mono font-bold">{createdBooking.trackingNumber}</span>.
                  The provider has been notified in real time.
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm border-t border-b border-slate-100 py-4">
              <div>
                <dt className="text-xs text-slate-500">Service</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{createdBooking.serviceTitle}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Total Fee</dt>
                <dd className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {formatPKR(createdBooking.amount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Schedule</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {createdBooking.scheduledDate} · {createdBooking.scheduledSlot}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Area</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {createdBooking.area}, {createdBooking.city}
                </dd>
              </div>
            </dl>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <Link
                to="/portal/customer"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors"
              >
                Open Bookings & Pay
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{service.title}</p>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                  <span>{service.providerProfile?.businessName}</span>
                  {service.providerProfile?.isVerified && <VerifiedBadge compact />}
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {formatPKR(service.basePrice)}
                </p>
                <p className="text-[11px] text-slate-500">{service.durationMinutes} mins</p>
              </div>
            </div>

            {serverError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {serverError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Neighborhood / Area ({service.city})
                </label>
                <select
                  {...register('area', { required: 'Area is required' })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                >
                  {service.areasAvailable.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preferred Date
                </label>
                <div className="relative">
                  <input
                    type="date"
                    min={new Date().toISOString().split('T')[0]}
                    {...register('scheduledDate', { required: 'Date is required' })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Time Slot
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <select
                  {...register('scheduledSlot', { required: 'Time slot is required' })}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Street Address
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="House / Flat #, Street, Sector or Block"
                  {...register('address', {
                    required: 'Please enter your complete street address',
                    minLength: { value: 6, message: 'Address is too short' },
                  })}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              {errors.address && (
                <p className="mt-1 text-xs text-rose-600">{errors.address.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Notes for Provider (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Describe issue symptoms, gate instructions, or appliance model"
                {...register('notes')}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600 resize-none"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting ? 'Confirming...' : 'Confirm Booking'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
