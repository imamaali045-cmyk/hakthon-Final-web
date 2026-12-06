import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Lock, MapPin, Search } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { PublicFooter } from '../../components/layout/PublicFooter';
import { StatusBadge } from '../../components/common/StatusBadge';
import { VerifiedBadge } from '../../components/common/VerifiedBadge';
import { bookingApi, extractApiError } from '../../services/api';
import { formatDateTime, formatPKR } from '../../utils/formatters';

export function TrackPage() {
  const [searchParams] = useSearchParams();
  const initialId = searchParams.get('id') || 'SH-2026-0001';
  const [trackingNumber, setTrackingNumber] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Awaited<
    ReturnType<typeof bookingApi.trackPublic>
  > | null>(null);

  const performLookup = async (code: string) => {
    if (!code.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await bookingApi.trackPublic(code.trim());
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId) {
      performLookup(initialId);
    }
  }, [initialId]);

  useEffect(() => {
    const activeTracking = result?.trackingNumber;
    const isTerminal = result?.status === 'Completed' || result?.status === 'Cancelled';
    if (!activeTracking || isTerminal) return;

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        bookingApi
          .trackPublic(activeTracking)
          .then(setResult)
          .catch(() => {});
      }
    }, 6000);

    return () => window.clearInterval(intervalId);
  }, [result?.trackingNumber, result?.status]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(trackingNumber);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F7]">
      <PublicNavbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Track a Sahulat Booking
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Enter your tracking ID (e.g. SH-2026-0001) to view live progress and immutable status history.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
              <input
                type="text"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="SH-2026-0001"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 text-sm font-mono text-slate-900 focus:outline-none focus:border-emerald-600 uppercase"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {loading ? 'Searching...' : 'Look Up'}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Sample tracking IDs:</span>
            {['SH-2026-0001', 'SH-2026-0002', 'SH-2026-0003'].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setTrackingNumber(sample);
                  performLookup(sample);
                }}
                className="font-mono text-emerald-700 hover:underline cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mt-6 bg-white border border-rose-200 rounded-xl p-5 text-sm text-rose-700">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono text-sm font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded">
                    {result.trackingNumber}
                  </span>
                  <span className="text-xs text-slate-500">{result.category}</span>
                </div>
                <h2 className="mt-2 font-display text-xl font-bold text-slate-900">
                  {result.serviceTitle}
                </h2>
                <p className="mt-1 text-xs text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {result.area}, {result.city} · {result.scheduledDate} ({result.scheduledSlot})
                  </span>
                </p>
              </div>

              <div className="flex flex-col items-end gap-2">
                <StatusBadge status={result.status} />
                <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {formatPKR(result.amount)} · {result.paymentStatus}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-slate-500">Assigned Service Partner</span>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900">{result.providerName}</span>
                {result.providerVerified && <VerifiedBadge compact />}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Verified Status History
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Lock className="w-3 h-3" />
                  <span>Immutable Log</span>
                </span>
              </div>

              <ol className="space-y-3">
                {result.statusHistory.map((entry) => (
                  <li key={entry._id} className="flex items-start gap-3 text-xs">
                    <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
                    <div className="flex-1 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{entry.status}</span>
                        <span className="text-slate-400 tabular-nums">
                          {formatDateTime(entry.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-600">{entry.note}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
