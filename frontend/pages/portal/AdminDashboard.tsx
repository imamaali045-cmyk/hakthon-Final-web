import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  FileText,
  Search,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { KpiCard } from '../../components/common/KpiCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { VerifiedBadge } from '../../components/common/VerifiedBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { BookingDetailPanel } from '../../components/booking/BookingDetailPanel';
import {
  adminApi,
  bookingApi,
  extractApiError,
  providerApi,
} from '../../services/api';
import { useNotifications } from '../../context/NotificationContext';
import {
  BOOKING_STATUS_ORDER,
  formatPKR,
  SERVICE_CATEGORIES,
} from '../../utils/formatters';
import type {
  AdminDashboardStats,
  AdminSettings,
  Booking,
  BookingStatus,
  ProviderProfile,
  User,
} from '../../types';

export function AdminDashboard() {
  const { subscribeBookingEvents, refreshNotifications } = useNotifications();

  const [activeTab, setActiveTab] = useState('analytics');
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [providerFilter, setProviderFilter] = useState('All');
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [busyProviderId, setBusyProviderId] = useState<string | null>(null);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [bookingStatusFilter, setBookingStatusFilter] = useState('All');
  const [bookingCategoryFilter, setBookingCategoryFilter] = useState('All');
  const [bookingAreaFilter, setBookingAreaFilter] = useState('All');
  const [bookingSearch, setBookingSearch] = useState('');

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [settings, setSettings] = useState<AdminSettings>({
    autoApproveProviders: false,
    autoApproveBookings: false,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [approvingAll, setApprovingAll] = useState(false);
  const [customers, setCustomers] = useState<User[]>([]);
  const [seedingCustomers, setSeedingCustomers] = useState(false);
  const mutationEpochRef = useRef(0);

  const loadAllAdminData = useCallback(async () => {
    const epochAtStart = mutationEpochRef.current;
    try {
      const [statData, provList, bookingList, settingData, customerList] = await Promise.all([
        adminApi.getStats(),
        providerApi.list('All'),
        bookingApi.list(),
        adminApi.getSettings(),
        adminApi.getCustomers(),
      ]);
      if (epochAtStart !== mutationEpochRef.current) {
        return;
      }
      setStats(statData);
      setProviders(provList);
      setSelectedProviderId((prev) => prev || provList[0]?._id || null);
      setBookings(bookingList);
      setSelectedBookingId((prev) => prev || bookingList[0]?._id || null);
      setSettings(settingData);
      setCustomers(customerList);
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    }
  }, []);

  useEffect(() => {
    loadAllAdminData();

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        loadAllAdminData();
      }
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [loadAllAdminData]);

  useEffect(() => {
    return subscribeBookingEvents(() => {
      loadAllAdminData();
    });
  }, [subscribeBookingEvents, loadAllAdminData]);

  const filteredProviders = useMemo(() => {
    if (providerFilter === 'All') return providers;
    return providers.filter((p) => p.verificationStatus === providerFilter);
  }, [providers, providerFilter]);

  const selectedProvider = useMemo(
    () =>
      filteredProviders.find((p) => p._id === selectedProviderId) ||
      filteredProviders[0] ||
      null,
    [selectedProviderId, filteredProviders]
  );

  const uniqueAreas = useMemo(() => {
    const set = new Set<string>();
    bookings.forEach((b) => {
      if (b.area) set.add(b.area);
    });
    return Array.from(set);
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (bookingStatusFilter !== 'All' && b.status !== bookingStatusFilter) return false;
      if (bookingCategoryFilter !== 'All' && b.category !== bookingCategoryFilter) return false;
      if (bookingAreaFilter !== 'All' && b.area !== bookingAreaFilter) return false;
      if (bookingSearch.trim()) {
        const q = bookingSearch.trim().toLowerCase();
        return (
          b.trackingNumber.toLowerCase().includes(q) ||
          b.serviceTitle.toLowerCase().includes(q) ||
          b.area.toLowerCase().includes(q) ||
          (b.customer?.name || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bookings, bookingStatusFilter, bookingCategoryFilter, bookingAreaFilter, bookingSearch]);

  const selectedBooking = useMemo(
    () =>
      filteredBookings.find((b) => b._id === selectedBookingId) ||
      filteredBookings[0] ||
      null,
    [selectedBookingId, filteredBookings]
  );

  const handleVerifyDecision = async (
    decision: 'Verified' | 'Rejected',
    targetProviderId?: string
  ) => {
    const providerId = targetProviderId || selectedProvider?._id;
    if (!providerId) return;

    if (decision === 'Rejected' && !rejectionReason.trim()) {
      setFeedback({
        type: 'err',
        text: 'Please enter a rejection reason before rejecting a provider.',
      });
      return;
    }

    setVerifying(true);
    setBusyProviderId(providerId);
    setFeedback(null);
    mutationEpochRef.current += 1;
    try {
      const res = await providerApi.verify(providerId, {
        decision,
        rejectionReason: decision === 'Rejected' ? rejectionReason.trim() : undefined,
      });
      setProviders((prev) =>
        prev.map((p) => (p._id === providerId ? res.providerProfile : p))
      );
      setRejectionReason('');
      setFeedback({ type: 'ok', text: res.message });
      await loadAllAdminData();
      refreshNotifications();
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    } finally {
      setVerifying(false);
      setBusyProviderId(null);
    }
  };

  const handleAdminStatusChange = async (
    bookingId: string,
    status: BookingStatus,
    note: string
  ) => {
    setBusyBookingId(bookingId);
    setFeedback(null);
    mutationEpochRef.current += 1;
    try {
      const res = await bookingApi.updateStatus(bookingId, { status, note });
      setBookings((prev) => prev.map((b) => (b._id === bookingId ? res.booking : b)));
      setFeedback({ type: 'ok', text: res.message });
      await loadAllAdminData();
      refreshNotifications();
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    } finally {
      setBusyBookingId(null);
    }
  };

  const pendingProvidersCount = useMemo(
    () => providers.filter((p) => p.verificationStatus === 'Pending').length,
    [providers]
  );

  const requestedBookingsCount = useMemo(
    () => bookings.filter((b) => b.status === 'Requested').length,
    [bookings]
  );

  const handleToggleSetting = async (
    patch: Partial<Pick<AdminSettings, 'autoApproveProviders' | 'autoApproveBookings'>>
  ) => {
    setSavingSettings(true);
    setFeedback(null);
    mutationEpochRef.current += 1;
    try {
      const updated = await adminApi.updateSettings(patch);
      setSettings({
        autoApproveProviders: updated.autoApproveProviders,
        autoApproveBookings: updated.autoApproveBookings,
      });
      setFeedback({
        type: 'ok',
        text: updated.message || 'Admin approval settings updated.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleApproveAllPending = async () => {
    setApprovingAll(true);
    setFeedback(null);
    mutationEpochRef.current += 1;
    try {
      const res = await adminApi.approveAllPending();
      setFeedback({ type: 'ok', text: res.message });
      await loadAllAdminData();
      refreshNotifications();
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    } finally {
      setApprovingAll(false);
    }
  };

  const handleSeedDummyCustomers = async () => {
    setSeedingCustomers(true);
    setFeedback(null);
    try {
      const res = await adminApi.seedCustomers();
      setFeedback({ type: 'ok', text: res.message });
      await loadAllAdminData();
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    } finally {
      setSeedingCustomers(false);
    }
  };

  const navItems: PortalNavItem[] = [
    { id: 'analytics', label: 'Overview & Revenue', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'providers', label: 'Provider Verification', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'bookings', label: 'Bookings Monitor', icon: <CalendarCheck2 className="w-4 h-4" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="w-4 h-4" /> },
    { id: 'settings', label: 'Approval Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const totalBookingsForPct = Math.max(stats?.kpis.totalBookings || 1, 1);

  return (
    <PortalLayout
      title="Admin Operations Console"
      subtitle="Verify service partner documents, inspect bookings by status/category/area, and monitor revenue"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard
          label="Total Bookings"
          value={stats?.kpis.totalBookings ?? 0}
          subtext={`${stats?.kpis.paidBookings ?? 0} settled via wallet`}
          icon={<CalendarCheck2 className="w-5 h-5" />}
        />
        <KpiCard
          label="Simulated Revenue"
          value={formatPKR(stats?.kpis.simulatedRevenue ?? 0)}
          subtext="From paid Sahulat Wallet orders"
          icon={<Wallet className="w-5 h-5" />}
        />
        <KpiCard
          label="Verified Providers"
          value={stats?.kpis.verifiedProviders ?? 0}
          subtext="Active Verified badge partners"
          icon={<ShieldCheck className="w-5 h-5" />}
        />
        <KpiCard
          label="Pending Reviews"
          value={stats?.kpis.pendingProviders ?? 0}
          subtext="Applications awaiting inspection"
          icon={<Clock className="w-5 h-5" />}
        />
      </div>

      {feedback && (
        <div
          role="status"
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
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* Pending Requests Queue right on Overview */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Incoming Requests Awaiting Action ({pendingProvidersCount + requestedBookingsCount})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Accept new provider verification applications or requested customer bookings directly from here.
                </p>
              </div>
              {(pendingProvidersCount > 0 || requestedBookingsCount > 0) && (
                <button
                  type="button"
                  disabled={approvingAll}
                  onClick={handleApproveAllPending}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{approvingAll ? 'Approving...' : 'Approve All Pending'}</span>
                </button>
              )}
            </div>

            {pendingProvidersCount === 0 && requestedBookingsCount === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                All provider applications and customer booking requests are currently up to date.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {providers
                  .filter((p) => p.verificationStatus === 'Pending')
                  .map((prov) => (
                    <div
                      key={`pend-prov-${prov._id}`}
                      className="px-6 py-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-emerald-700">
                            Provider Application
                          </span>
                          <StatusBadge status={prov.verificationStatus} />
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                          {prov.businessName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {prov.category} · {prov.city} · {(prov.user as User)?.name || 'Applicant'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setProviderFilter('Pending');
                            setSelectedProviderId(prov._id);
                            setActiveTab('providers');
                          }}
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                        >
                          Inspect Docs
                        </button>
                        <button
                          type="button"
                          disabled={busyProviderId === prov._id || verifying}
                          onClick={() => handleVerifyDecision('Verified', prov._id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {busyProviderId === prov._id ? 'Accepting...' : 'Accept Request'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ))}

                {bookings
                  .filter((b) => b.status === 'Requested')
                  .map((book) => (
                    <div
                      key={`req-book-${book._id}`}
                      className="px-6 py-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-emerald-700">
                            {book.trackingNumber}
                          </span>
                          <StatusBadge status={book.status} />
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                          {book.serviceTitle}
                        </p>
                        <p className="text-xs text-slate-500">
                          {book.customer?.name} · {book.area}, {book.city} ·{' '}
                          <span className="font-mono font-semibold text-slate-700 tabular-nums">
                            {formatPKR(book.amount)}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setBookingStatusFilter('Requested');
                            setSelectedBookingId(book._id);
                            setActiveTab('bookings');
                          }}
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          disabled={busyBookingId === book._id}
                          onClick={() =>
                            handleAdminStatusChange(book._id, 'Accepted', 'Accepted by Admin.')
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {busyBookingId === book._id ? 'Accepting...' : 'Accept Request'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Grouped by Status */}
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-base font-bold text-slate-900">
                Bookings by Status
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Live breakdown across the booking lifecycle
              </p>

              <div className="mt-5 space-y-3.5">
                {(stats?.groupedByStatus || []).map((row) => {
                  const pct = Math.round((row.count / totalBookingsForPct) * 100);
                  return (
                    <div key={row.status} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <StatusBadge status={row.status} />
                        <span className="font-mono text-slate-700 tabular-nums">
                          {row.count} bookings ({pct}%) · {formatPKR(row.amount)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Grouped by Category */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Bookings & Revenue by Category
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Bookings</th>
                      <th className="py-3 px-4 text-right">Paid Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {(stats?.groupedByCategory || []).map((row) => (
                      <tr key={row.category} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-medium text-slate-900">{row.category}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {row.count}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                          {formatPKR(row.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Grouped by Area */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="font-display text-base font-bold text-slate-900">
                Bookings & Revenue by Area
              </h2>
              <p className="text-xs text-slate-500">
                Neighborhood demand across Lahore, Karachi, Islamabad, and Rawalpindi
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Neighborhood / Area</th>
                    <th className="py-3 px-4">City</th>
                    <th className="py-3 px-4 text-right">Bookings</th>
                    <th className="py-3 px-4 text-right">Settled Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {(stats?.groupedByArea || []).map((row) => (
                    <tr key={`${row.city}-${row.area}`} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-slate-900">{row.area}</td>
                      <td className="py-3 px-4 text-slate-600">{row.city}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {row.count}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                        {formatPKR(row.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'providers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Provider Queue */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto">
              {['All', 'Pending', 'Verified', 'Rejected'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setProviderFilter(st)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                    providerFilter === st
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {filteredProviders.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<ShieldCheck className="w-5 h-5" />}
                    title="No providers in this state"
                    description="Switch filters to view other provider verification applications."
                  />
                </div>
              ) : (
                filteredProviders.map((prov) => {
                  const selected = selectedProvider?._id === prov._id;
                  return (
                    <div
                      key={prov._id}
                      onClick={() => setSelectedProviderId(prov._id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedProviderId(prov._id);
                        }
                      }}
                      className={`w-full text-left p-4 transition-colors cursor-pointer ${
                        selected ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {prov.businessName}
                        </p>
                        <StatusBadge status={prov.verificationStatus} />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <p className="text-xs text-slate-500 truncate">
                          {prov.category} · {prov.city} · {prov.documents?.length || 0} doc(s)
                        </p>
                        {prov.verificationStatus === 'Pending' && (
                          <button
                            type="button"
                            disabled={busyProviderId === prov._id || verifying}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedProviderId(prov._id);
                              handleVerifyDecision('Verified', prov._id);
                            }}
                            className="px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {busyProviderId === prov._id ? 'Accepting...' : 'Accept'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Document Review Panel */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            {!selectedProvider ? (
              <p className="text-sm text-slate-500">Select a provider application to review.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-lg font-bold text-slate-900">
                        {selectedProvider.businessName}
                      </h2>
                      {selectedProvider.isVerified && <VerifiedBadge compact />}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {selectedProvider.category} · {selectedProvider.city} ·{' '}
                      {selectedProvider.experienceYears} yrs experience
                    </p>
                  </div>
                  <StatusBadge status={selectedProvider.verificationStatus} />
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Applicant Contact</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {(selectedProvider.user as User)?.name} ·{' '}
                      {(selectedProvider.user as User)?.email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Areas Covered</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {selectedProvider.areas?.join(', ')}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500">Bio</dt>
                    <dd className="text-slate-700 mt-0.5">
                      {selectedProvider.bio || 'No bio provided.'}
                    </dd>
                  </div>
                </dl>

                {/* Uploaded Verification Documents */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    Uploaded Verification Documents
                  </h3>
                  {!selectedProvider.documents?.length ? (
                    <p className="text-xs text-slate-500">No documents attached.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {selectedProvider.documents.map((doc, idx) => {
                        const isImage = doc.mimeType?.startsWith('image/');
                        return (
                          <div
                            key={doc._id || idx}
                            className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50"
                          >
                            {isImage ? (
                              <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                                <img
                                  src={doc.url}
                                  alt={doc.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            ) : (
                              <div className="aspect-[16/10] bg-slate-100 flex items-center justify-center">
                                <FileText className="w-8 h-8 text-slate-400" />
                              </div>
                            )}
                            <div className="p-3 flex items-center justify-between gap-2 bg-white">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 truncate">
                                  {doc.title}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {doc.fileName}
                                </p>
                              </div>
                              <a
                                href={doc.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs font-semibold text-emerald-700 hover:underline shrink-0"
                              >
                                Open
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Approve / Reject Controls */}
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <input
                    type="text"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Reason (required if rejecting, e.g. CNIC image unclear)"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={verifying || busyProviderId === selectedProvider._id}
                      onClick={() => handleVerifyDecision('Verified', selectedProvider._id)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {busyProviderId === selectedProvider._id
                          ? 'Approving...'
                          : selectedProvider.verificationStatus === 'Verified'
                          ? 'Verified Provider (Re-approve)'
                          : 'Approve & Verify Provider'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={verifying || busyProviderId === selectedProvider._id}
                      onClick={() => handleVerifyDecision('Rejected', selectedProvider._id)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject Application</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === 'bookings' && (
        <div className="space-y-4">
          {/* Search & Multi-Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Search SH-2026, customer..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <select
              value={bookingStatusFilter}
              onChange={(e) => setBookingStatusFilter(e.target.value)}
              aria-label="Filter bookings by status"
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
            >
              <option value="All">All Statuses</option>
              {BOOKING_STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={bookingCategoryFilter}
              onChange={(e) => setBookingCategoryFilter(e.target.value)}
              aria-label="Filter bookings by category"
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
            >
              <option value="All">All Categories</option>
              {SERVICE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={bookingAreaFilter}
              onChange={(e) => setBookingAreaFilter(e.target.value)}
              aria-label="Filter bookings by area"
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
            >
              <option value="All">All Areas</option>
              {uniqueAreas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
              {filteredBookings.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 text-center">
                  No bookings match the selected filters.
                </div>
              ) : (
                filteredBookings.map((item) => (
                  <div
                    key={item._id}
                    onClick={() => setSelectedBookingId(item._id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedBookingId(item._id);
                      }
                    }}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      selectedBooking?._id === item._id
                        ? 'bg-emerald-50/60'
                        : 'hover:bg-slate-50'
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
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">
                        {item.area}, {item.city} · {item.category}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatPKR(item.amount)}
                        </span>
                        {item.status === 'Requested' && (
                          <button
                            type="button"
                            disabled={busyBookingId === item._id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedBookingId(item._id);
                              handleAdminStatusChange(
                                item._id,
                                'Accepted',
                                'Accepted by Admin.'
                              );
                            }}
                            className="px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                          >
                            {busyBookingId === item._id ? 'Accepting...' : 'Accept'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="lg:col-span-7">
              <BookingDetailPanel
                booking={selectedBooking}
                role="Admin"
                onStatusChange={handleAdminStatusChange}
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="space-y-6 max-w-4xl">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Automatic Request Approval
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Automatically approve any new incoming provider verification or customer booking request as soon as it arrives.
                </p>
              </div>
              <button
                type="button"
                disabled={
                  savingSettings ||
                  (settings.autoApproveProviders && settings.autoApproveBookings)
                }
                onClick={() =>
                  handleToggleSetting({
                    autoApproveProviders: true,
                    autoApproveBookings: true,
                  })
                }
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {settings.autoApproveProviders && settings.autoApproveBookings
                  ? 'All Auto-Approvals Enabled'
                  : 'Auto-Approve All Incoming'}
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              <div className="p-6 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    Auto-Approve Incoming Provider Requests
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    When enabled, new provider signups and verification applications are automatically verified with the Sahulat Verified badge.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.autoApproveProviders}
                  aria-label="Auto-approve incoming provider requests"
                  disabled={savingSettings}
                  onClick={() =>
                    handleToggleSetting({
                      autoApproveProviders: !settings.autoApproveProviders,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
                    settings.autoApproveProviders
                      ? 'bg-emerald-600 border-emerald-600'
                      : 'bg-slate-200 border-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      settings.autoApproveProviders ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="p-6 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    Auto-Approve Incoming Booking Requests
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    When enabled, every new customer service booking request skips Requested and starts as Accepted.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.autoApproveBookings}
                  aria-label="Auto-approve incoming booking requests"
                  disabled={savingSettings}
                  onClick={() =>
                    handleToggleSetting({
                      autoApproveBookings: !settings.autoApproveBookings,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
                    settings.autoApproveBookings
                      ? 'bg-emerald-600 border-emerald-600'
                      : 'bg-slate-200 border-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      settings.autoApproveBookings ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Approve Existing Pending Queue
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Currently waiting:{' '}
                <span className="font-mono font-semibold text-slate-800 tabular-nums">
                  {pendingProvidersCount}
                </span>{' '}
                pending provider request(s) and{' '}
                <span className="font-mono font-semibold text-slate-800 tabular-nums">
                  {requestedBookingsCount}
                </span>{' '}
                requested booking(s).
              </p>
            </div>
            <button
              type="button"
              disabled={approvingAll || (pendingProvidersCount === 0 && requestedBookingsCount === 0)}
              onClick={handleApproveAllPending}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{approvingAll ? 'Approving...' : 'Approve All Pending Requests'}</span>
            </button>
          </div>
        </div>
      )}

      {activeTab === 'customers' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Customer Accounts ({customers.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                All registered and sample customer users currently stored in the active MongoDB database
              </p>
            </div>
            <button
              type="button"
              disabled={seedingCustomers}
              onClick={handleSeedDummyCustomers}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>{seedingCustomers ? 'Adding...' : 'Add Dummy Customers'}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Area / City</th>
                  <th className="py-3 px-4 text-right">Wallet Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                      No customer accounts found yet. Click Add Dummy Customers to create sample accounts.
                    </td>
                  </tr>
                ) : (
                  customers.map((cust) => (
                    <tr key={cust._id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-slate-900">{cust.name}</td>
                      <td className="py-3 px-4 text-slate-600 font-mono">{cust.email}</td>
                      <td className="py-3 px-4 text-slate-600 font-mono">{cust.phone}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {cust.area}, {cust.city}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                        {formatPKR(cust.walletBalance)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {feedback && (
        <div
          role="status"
          className={`fixed bottom-5 left-5 z-50 max-w-md px-4 py-3 rounded-xl border shadow-lg text-sm flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'bg-emerald-900 border-emerald-700 text-white'
              : 'bg-rose-900 border-rose-700 text-white'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}
    </PortalLayout>
  );
}
