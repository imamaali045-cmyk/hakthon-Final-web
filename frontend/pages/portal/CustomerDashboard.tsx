import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  CreditCard,
  PlusCircle,
  Search,
  Wallet,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { KpiCard } from '../../components/common/KpiCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { ReceiptModal } from '../../components/common/ReceiptModal';
import { BookingDetailPanel } from '../../components/booking/BookingDetailPanel';
import { BookServiceModal } from '../../components/booking/BookServiceModal';
import { VerifiedBadge } from '../../components/common/VerifiedBadge';
import {
  bookingApi,
  extractApiError,
  serviceApi,
  walletApi,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import {
  BOOKING_STATUS_ORDER,
  createIdempotencyKey,
  formatDateTime,
  formatPKR,
} from '../../utils/formatters';
import type {
  Booking,
  BookingStatus,
  ReceiptData,
  ServiceItem,
  WalletTransaction,
} from '../../types';

export function CustomerDashboard() {
  const { user, updateWalletBalance } = useAuth();
  const { subscribeBookingEvents, refreshNotifications } = useNotifications();

  const [activeTab, setActiveTab] = useState('bookings');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [bookingModalService, setBookingModalService] = useState<ServiceItem | null>(null);

  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [topUpAmount, setTopUpAmount] = useState('2500');
  const [topUpBusy, setTopUpBusy] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const loadBookings = useCallback(async () => {
    try {
      const list = await bookingApi.list();
      setBookings(list);
      setSelectedId((prev) => prev || list[0]?._id || null);
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadWallet = useCallback(async () => {
    try {
      const data = await walletApi.getSummary();
      updateWalletBalance(data.walletBalance);
      setTransactions(data.transactions);
    } catch {
      // Ignore
    }
  }, [updateWalletBalance]);

  useEffect(() => {
    loadBookings();
    loadWallet();
    serviceApi.list().then(setServices).catch(() => {});

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        loadBookings();
        loadWallet();
      }
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [loadBookings, loadWallet]);

  useEffect(() => {
    return subscribeBookingEvents(() => {
      loadBookings();
      loadWallet();
    });
  }, [subscribeBookingEvents, loadBookings, loadWallet]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== 'All' && b.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          b.trackingNumber.toLowerCase().includes(q) ||
          b.serviceTitle.toLowerCase().includes(q) ||
          b.area.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bookings, statusFilter, search]);

  const selectedBooking = useMemo(
    () => bookings.find((b) => b._id === selectedId) || filteredBookings[0] || null,
    [bookings, selectedId, filteredBookings]
  );

  const handleStatusChange = async (
    bookingId: string,
    status: BookingStatus,
    note: string
  ) => {
    try {
      const res = await bookingApi.updateStatus(bookingId, { status, note });
      setBookings((prev) => prev.map((b) => (b._id === bookingId ? res.booking : b)));
      setFeedback({ type: 'ok', text: res.message });
      refreshNotifications();
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    }
  };

  const handlePayWithWallet = async (bookingId: string, idempotencyKey: string) => {
    try {
      const res = await walletApi.payBooking(bookingId, idempotencyKey);
      updateWalletBalance(res.walletBalance);
      if (res.booking) {
        setBookings((prev) => prev.map((b) => (b._id === bookingId ? res.booking : b)));
      }
      setFeedback({ type: 'ok', text: res.message });
      await loadWallet();
      refreshNotifications();
      const rcp = await walletApi.getReceipt(bookingId);
      setReceipt(rcp);
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    }
  };

  const handleViewReceipt = async (bookingId: string) => {
    try {
      const rcp = await walletApi.getReceipt(bookingId);
      setReceipt(rcp);
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    }
  };

  const handleTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(topUpAmount);
    if (!Number.isFinite(numeric) || numeric < 100) {
      setFeedback({ type: 'err', text: 'Enter an amount of at least PKR 100.' });
      return;
    }
    setTopUpBusy(true);
    try {
      const res = await walletApi.topUp(numeric, createIdempotencyKey('topup'));
      updateWalletBalance(res.walletBalance);
      setFeedback({ type: 'ok', text: res.message });
      await loadWallet();
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    } finally {
      setTopUpBusy(false);
    }
  };

  const navItems: PortalNavItem[] = [
    { id: 'bookings', label: 'My Bookings', icon: <CalendarCheck2 className="w-4 h-4" /> },
    { id: 'book', label: 'Book a Service', icon: <PlusCircle className="w-4 h-4" /> },
    { id: 'wallet', label: 'Sahulat Wallet', icon: <Wallet className="w-4 h-4" /> },
  ];

  const activeCount = bookings.filter(
    (b) => b.status !== 'Completed' && b.status !== 'Cancelled'
  ).length;
  const completedCount = bookings.filter((b) => b.status === 'Completed').length;
  const paidCount = bookings.filter((b) => b.paymentStatus === 'Paid').length;

  return (
    <PortalLayout
      title="Customer Portal"
      subtitle="Manage bookings, track providers in real time, and pay with Sahulat Wallet"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard
          label="Active Bookings"
          value={activeCount}
          subtext="Requested to In Progress"
          icon={<CalendarCheck2 className="w-5 h-5" />}
        />
        <KpiCard
          label="Completed Services"
          value={completedCount}
          subtext="Signed off & delivered"
          icon={<CheckCircle2 className="w-5 h-5" />}
        />
        <KpiCard
          label="Sahulat Wallet"
          value={formatPKR(user?.walletBalance ?? 0)}
          subtext="Available PKR balance"
          icon={<Wallet className="w-5 h-5" />}
        />
        <KpiCard
          label="Settled Receipts"
          value={paidCount}
          subtext="Idempotent wallet payments"
          icon={<CreditCard className="w-5 h-5" />}
        />
      </div>

      {feedback && (
        <div
          className={`mb-5 px-4 py-3 rounded-xl border text-sm flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'bookings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Split View Left List */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search SH-2026 or service..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {['All', ...BOOKING_STATUS_ORDER].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      statusFilter === st
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
              {loading ? (
                <div className="p-6 text-sm text-slate-500">Loading your bookings...</div>
              ) : filteredBookings.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<CalendarCheck2 className="w-5 h-5" />}
                    title="No bookings found"
                    description="Book a verified Sahulat service to generate your tracking number."
                    action={
                      <button
                        type="button"
                        onClick={() => setActiveTab('book')}
                        className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                      >
                        Book a Service
                      </button>
                    }
                  />
                </div>
              ) : (
                filteredBookings.map((item) => {
                  const selected = selectedBooking?._id === item._id;
                  return (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => setSelectedId(item._id)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer ${
                        selected ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-emerald-700">
                          {item.trackingNumber}
                        </span>
                        <StatusBadge status={item.status} />
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-slate-900 truncate">
                        {item.serviceTitle}
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="truncate">
                          {item.area} · {item.scheduledDate}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                          {formatPKR(item.amount)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Split View Right Detail Panel */}
          <div className="lg:col-span-7">
            <BookingDetailPanel
              booking={selectedBooking}
              role="Customer"
              onStatusChange={handleStatusChange}
              onPayWithWallet={handlePayWithWallet}
              onViewReceipt={handleViewReceipt}
            />
          </div>
        </div>
      )}

      {activeTab === 'book' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {services.map((svc) => (
            <div
              key={svc._id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{svc.category}</span>
                  <span>{svc.city}</span>
                </div>
                <h3 className="mt-2 font-display text-base font-bold text-slate-900">
                  {svc.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">{svc.description}</p>
                <div className="mt-3 flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-medium text-slate-700 truncate">
                      {svc.providerProfile?.businessName}
                    </span>
                    {svc.providerProfile?.isVerified && <VerifiedBadge compact />}
                  </div>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                    {formatPKR(svc.basePrice)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBookingModalService(svc)}
                className="mt-4 w-full py-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
              >
                Book Service
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'wallet' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-500">Current Balance</p>
              <p className="mt-1 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {formatPKR(user?.walletBalance ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Simulated PKR balance for instant idempotent booking checkout.
              </p>
            </div>

            <form onSubmit={handleTopUp} className="pt-4 border-t border-slate-100 space-y-3">
              <label className="block text-xs font-semibold text-slate-800">
                Top Up Sahulat Wallet (PKR)
              </label>
              <input
                type="number"
                min={100}
                max={100000}
                value={topUpAmount}
                onChange={(e) => setTopUpAmount(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 font-mono text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
              />
              <div className="flex flex-wrap gap-2">
                {[1000, 2500, 5000, 10000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTopUpAmount(String(preset))}
                    className="px-2.5 py-1 rounded-md border border-slate-200 text-xs font-mono text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    +{preset.toLocaleString()}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={topUpBusy}
                className="w-full py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {topUpBusy ? 'Adding funds...' : 'Add Simulated Funds'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-display text-base font-bold text-slate-900">
                Wallet Ledger & Receipts
              </h2>
            </div>

            {transactions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No wallet transactions recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-4">Receipt / Ref</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4 text-right">Balance After</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {transactions.map((tx) => (
                      <tr key={tx._id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-semibold text-slate-800">{tx.type}</td>
                        <td className="py-3 px-4 text-slate-700">
                          <p>{tx.description}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                            {formatDateTime(tx.createdAt)}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600">
                          {tx.receiptNumber || '—'}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                            tx.type === 'Debit' ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {tx.type === 'Debit' ? '-' : '+'}
                          {formatPKR(tx.amount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-900 tabular-nums">
                          {formatPKR(tx.balanceAfter)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <BookServiceModal
        service={bookingModalService}
        onClose={() => setBookingModalService(null)}
        onSuccess={(created) => {
          setBookings((prev) => {
            const idStr = String(created._id);
            return [created, ...prev.filter((b) => String(b._id) !== idStr)];
          });
          setSelectedId(created._id);
          setActiveTab('bookings');
        }}
      />

      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />
    </PortalLayout>
  );
}
