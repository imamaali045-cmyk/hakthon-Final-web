import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  MapPin,
  PlusCircle,
  Search,
  Store,
  Upload,
  Wallet,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { KpiCard } from '../../components/common/KpiCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { VerifiedBadge } from '../../components/common/VerifiedBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { BookingDetailPanel } from '../../components/booking/BookingDetailPanel';
import {
  bookingApi,
  extractApiError,
  providerApi,
  serviceApi,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import {
  AREAS_BY_CITY,
  formatPKR,
  PAKISTAN_CITIES,
  SERVICE_CATEGORIES,
} from '../../utils/formatters';
import type { Booking, BookingStatus, ServiceCategory, ServiceItem } from '../../types';

const CATEGORY_DEFAULT_IMAGE: Record<ServiceCategory, string> = {
  'AC & Cooling': '/src/assets/images/service_plumbing_ac_1796540216545.jpg',
  'Electrical & Solar': '/src/assets/images/service_electrical_repair_1796540216171.jpg',
  Plumbing: '/src/assets/images/service_plumbing_ac_1796540216545.jpg',
  'Home Healthcare': '/src/assets/images/service_home_health_1796540215267.jpg',
  'Deep Cleaning': '/src/assets/images/service_home_cleaning_1796540216327.jpg',
  'Appliance Repair': '/src/assets/images/service_electrical_repair_1796540216171.jpg',
};

export function ProviderDashboard() {
  const { user, providerProfile, setProviderProfile } = useAuth();
  const { subscribeBookingEvents, refreshNotifications } = useNotifications();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTabState] = useState(
    initialTab && ['home', 'jobs', 'services', 'verification'].includes(initialTab)
      ? initialTab
      : 'home'
  );
  const setActiveTab = useCallback(
    (tabId: string) => {
      setActiveTabState(tabId);
      setSearchParams(tabId === 'home' ? {} : { tab: tabId }, { replace: true });
    },
    [setSearchParams]
  );
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [myServices, setMyServices] = useState<ServiceItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Verification Form State
  const [businessName, setBusinessName] = useState(providerProfile?.businessName || '');
  const [category, setCategory] = useState<ServiceCategory>(
    providerProfile?.category || 'AC & Cooling'
  );
  const [city, setCity] = useState(providerProfile?.city || user?.city || 'Lahore');
  const [areasText, setAreasText] = useState(
    (providerProfile?.areas || ['Gulberg III', 'DHA Phase 5']).join(', ')
  );
  const [experienceYears, setExperienceYears] = useState(
    String(providerProfile?.experienceYears ?? 3)
  );
  const [hourlyRate, setHourlyRate] = useState(String(providerProfile?.hourlyRate ?? 1800));
  const [bio, setBio] = useState(providerProfile?.bio || '');
  const [docTitle, setDocTitle] = useState('CNIC & Trade Certificate');
  const [files, setFiles] = useState<FileList | null>(null);
  const [uploading, setUploading] = useState(false);

  // Create Service Form State
  const [svcTitle, setSvcTitle] = useState('');
  const [svcCategory, setSvcCategory] = useState<ServiceCategory>(
    providerProfile?.category || 'AC & Cooling'
  );
  const [svcDesc, setSvcDesc] = useState('');
  const [svcPrice, setSvcPrice] = useState('2000');
  const [svcDuration, setSvcDuration] = useState('90');
  const [creatingSvc, setCreatingSvc] = useState(false);

  const profileFormHydratedRef = useRef(false);

  const loadJobsAndProfile = useCallback(async () => {
    try {
      const [jobList, myProfile] = await Promise.all([
        bookingApi.list(),
        providerApi.getMine().catch(() => null),
      ]);
      setBookings(jobList);
      setSelectedId((prev) => prev || jobList[0]?._id || null);
      if (myProfile) {
        setProviderProfile(myProfile);
        const ownedServices = await serviceApi
          .list({ providerProfileId: myProfile._id })
          .catch(() => []);
        setMyServices(ownedServices);

        if (!profileFormHydratedRef.current) {
          profileFormHydratedRef.current = true;
          setBusinessName(myProfile.businessName);
          setCategory(myProfile.category);
          setSvcCategory(myProfile.category);
          setCity(myProfile.city);
          setAreasText(myProfile.areas.join(', '));
          setExperienceYears(String(myProfile.experienceYears));
          setHourlyRate(String(myProfile.hourlyRate));
          setBio(myProfile.bio || '');
        }
      }
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    } finally {
      setLoading(false);
    }
  }, [setProviderProfile]);

  useEffect(() => {
    loadJobsAndProfile();

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        loadJobsAndProfile();
      }
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [loadJobsAndProfile]);

  useEffect(() => {
    return subscribeBookingEvents(() => {
      loadJobsAndProfile();
    });
  }, [subscribeBookingEvents, loadJobsAndProfile]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== 'All' && b.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          b.trackingNumber.toLowerCase().includes(q) ||
          b.serviceTitle.toLowerCase().includes(q) ||
          b.customer?.name.toLowerCase().includes(q)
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

  const handleApplicationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append('businessName', businessName);
      formData.append('category', category);
      formData.append('city', city);
      formData.append('areas', areasText);
      formData.append('experienceYears', experienceYears);
      formData.append('hourlyRate', hourlyRate);
      formData.append('bio', bio);
      formData.append('documentTitle', docTitle);

      if (files && files.length > 0) {
        Array.from(files).forEach((f) => formData.append('documents', f));
      }

      const res = await providerApi.submitApplication(formData);
      setProviderProfile(res.providerProfile);
      setFiles(null);
      setFeedback({ type: 'ok', text: res.message });
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    } finally {
      setUploading(false);
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingSvc(true);
    setFeedback(null);
    try {
      const created = await serviceApi.create({
        title: svcTitle,
        category: svcCategory,
        description: svcDesc,
        basePrice: Number(svcPrice),
        durationMinutes: Number(svcDuration),
        city,
        areasAvailable:
          providerProfile?.areas && providerProfile.areas.length > 0
            ? providerProfile.areas
            : AREAS_BY_CITY[city] || ['Gulberg III'],
        imageUrl: CATEGORY_DEFAULT_IMAGE[svcCategory],
      });
      setMyServices((prev) => [created, ...prev]);
      setSvcTitle('');
      setSvcDesc('');
      const targetProfileId = created.providerProfile?._id || providerProfile?._id;
      if (targetProfileId) {
        navigate(`/providers/${targetProfileId}`, {
          state: {
            publishedService: {
              title: created.title,
              category: created.category,
              basePrice: created.basePrice,
              city: created.city,
            },
          },
        });
        return;
      }
      setActiveTab('home');
      setFeedback({ type: 'ok', text: 'Service published to your Provider Home and the Sahulat catalog.' });
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err) });
    } finally {
      setCreatingSvc(false);
    }
  };

  const navItems: PortalNavItem[] = [
    { id: 'home', label: 'Provider Home', icon: <Store className="w-4 h-4" /> },
    { id: 'jobs', label: 'Job Queue', icon: <Briefcase className="w-4 h-4" /> },
    { id: 'services', label: 'Publish Service', icon: <PlusCircle className="w-4 h-4" /> },
    { id: 'verification', label: 'Verification & Docs', icon: <FileCheck2 className="w-4 h-4" /> },
  ];

  const activeJobs = bookings.filter(
    (b) => b.status !== 'Completed' && b.status !== 'Cancelled'
  ).length;
  const completedJobs = bookings.filter((b) => b.status === 'Completed').length;

  return (
    <PortalLayout
      title="Provider Portal"
      subtitle="Respond to real-time customer bookings and manage your verification documents"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard
          label="Verification Status"
          value={providerProfile?.verificationStatus || 'Pending'}
          subtext={
            providerProfile?.isVerified
              ? 'Verified badge active on listings'
              : 'Submit documents for Admin review'
          }
          icon={<FileCheck2 className="w-5 h-5" />}
        />
        <KpiCard
          label="Active Jobs"
          value={activeJobs}
          subtext="Pending or in progress"
          icon={<Briefcase className="w-5 h-5" />}
        />
        <KpiCard
          label="Completed Jobs"
          value={completedJobs}
          subtext="Lifetime completed visits"
          icon={<CheckCircle2 className="w-5 h-5" />}
        />
        <KpiCard
          label="Wallet Earnings"
          value={formatPKR(user?.walletBalance ?? 0)}
          subtext="Paid booking payouts"
          icon={<Wallet className="w-5 h-5" />}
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

      {activeTab === 'home' && (
        <div className="space-y-6">
          {/* Provider Storefront Overview */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold text-emerald-700">
                  {providerProfile?.category || category} · {providerProfile?.city || city}
                </span>
                {providerProfile?.isVerified ? (
                  <VerifiedBadge compact />
                ) : (
                  <StatusBadge status={providerProfile?.verificationStatus || 'Pending'} />
                )}
              </div>

              <h2 className="mt-2 font-display text-2xl font-bold text-slate-900">
                {providerProfile?.businessName || `${user?.name} Services`}
              </h2>
              <p className="mt-2 text-sm text-slate-600 max-w-2xl leading-relaxed">
                {providerProfile?.bio ||
                  'Welcome to your Provider Home. All services you publish appear below and on your public Sahulat storefront.'}
              </p>

              {providerProfile?.areas && providerProfile.areas.length > 0 && (
                <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Areas served: {providerProfile.areas.join(', ')}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {providerProfile?._id && (
                <Link
                  to={`/providers/${providerProfile._id}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Open Public Provider Home</span>
                  <ExternalLink className="w-4 h-4" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('services')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add New Service</span>
              </button>
            </div>
          </section>

          {/* All Published Services */}
          <section>
            <div className="flex items-end justify-between gap-4 mb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Your Published Services ({myServices.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Every active package listed under your business profile and visible to customers.
                </p>
              </div>
            </div>

            {myServices.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8">
                <EmptyState
                  icon={<Store className="w-5 h-5" />}
                  title="No services published yet"
                  description="Publish your first service package so customers can discover and book you on your Provider Home Page."
                  action={
                    <button
                      type="button"
                      onClick={() => setActiveTab('services')}
                      className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Publish First Service
                    </button>
                  }
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {myServices.map((svc) => (
                  <article
                    key={svc._id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                        <img
                          src={svc.imageUrl || CATEGORY_DEFAULT_IMAGE[svc.category]}
                          alt={svc.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="truncate">
                            {svc.category} · {svc.city}
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {svc.durationMinutes} min
                          </span>
                        </div>
                        <h4 className="mt-2 font-display text-base font-bold text-slate-900">
                          {svc.title}
                        </h4>
                        <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">
                          {svc.description}
                        </p>
                        {svc.areasAvailable?.length > 0 && (
                          <p className="mt-3 text-xs text-slate-500">
                            Areas: {svc.areasAvailable.join(', ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                        {formatPKR(svc.basePrice)}
                      </span>
                      {providerProfile?._id && (
                        <Link
                          to={`/providers/${providerProfile._id}`}
                          className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap shrink-0"
                        >
                          View on Storefront
                        </Link>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'jobs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search SH-2026 or customer name..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {['All', 'Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'].map(
                  (st) => (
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
                  )
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
              {loading ? (
                <div className="p-6 text-sm text-slate-500">Loading assigned jobs...</div>
              ) : filteredBookings.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<Briefcase className="w-5 h-5" />}
                    title="No bookings in this queue"
                    description="New customer bookings for your services will appear here automatically in real time."
                  />
                </div>
              ) : (
                filteredBookings.map((item) => (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => setSelectedId(item._id)}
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
                    <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">
                        {item.customer?.name} · {item.area}
                      </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatPKR(item.amount)}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <BookingDetailPanel
              booking={selectedBooking}
              role="Provider"
              onStatusChange={handleStatusChange}
            />
          </div>
        </div>
      )}

      {activeTab === 'verification' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleApplicationSubmit}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Provider Verification Application
                </h2>
                <p className="text-xs text-slate-500">
                  Upload CNIC, trade certificates, or medical licenses (JPG, PNG, WebP, or PDF).
                </p>
              </div>
              {providerProfile?.isVerified ? (
                <VerifiedBadge />
              ) : (
                <StatusBadge status={providerProfile?.verificationStatus || 'Pending'} />
              )}
            </div>

            {providerProfile?.verificationStatus === 'Rejected' &&
              providerProfile.rejectionReason && (
                <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  <strong>Admin Review Note:</strong> {providerProfile.rejectionReason}
                </div>
              )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Business Name
                </label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Primary Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ServiceCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                >
                  {SERVICE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                >
                  {PAKISTAN_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Experience (Years)
                </label>
                <input
                  type="number"
                  min={0}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Base Rate (PKR)
                </label>
                <input
                  type="number"
                  min={300}
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Areas Served (comma-separated)
              </label>
              <input
                type="text"
                value={areasText}
                onChange={(e) => setAreasText(e.target.value)}
                placeholder="Gulberg III, DHA Phase 5, Model Town"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Professional Bio
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Describe your certifications, tools, and warranty policy"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 resize-none"
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Document Label
                  </label>
                  <input
                    type="text"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Attach Document(s) (Max 5MB each)
                  </label>
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    onChange={(e) => setFiles(e.target.files)}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Uploading...' : 'Submit Verification Application'}</span>
            </button>
          </form>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900">
              Submitted Documents ({providerProfile?.documents?.length || 0})
            </h3>
            {!providerProfile?.documents?.length ? (
              <p className="text-sm text-slate-500">
                No documents uploaded yet. Attach your CNIC or trade license to get verified.
              </p>
            ) : (
              <div className="space-y-3">
                {providerProfile.documents.map((doc, idx) => (
                  <div
                    key={doc._id || idx}
                    className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{doc.title}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {doc.fileName} · {Math.round((doc.size || 0) / 1024)} KB
                      </p>
                    </div>
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-emerald-700 hover:bg-emerald-50 shrink-0"
                    >
                      Inspect
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'services' && (
        <div className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Publish a Service Listing
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Add a service package so customers in {city} can book you directly on your Provider Home.
              </p>
            </div>
            {providerProfile?._id && (
              <Link
                to={`/providers/${providerProfile._id}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap shrink-0"
              >
                <span>View Public Storefront</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          <form onSubmit={handleCreateService} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Service Title
                </label>
                <input
                  type="text"
                  required
                  value={svcTitle}
                  onChange={(e) => setSvcTitle(e.target.value)}
                  placeholder="e.g. Split AC Gas Refill & Leakage Test"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Service Category
                </label>
                <select
                  value={svcCategory}
                  onChange={(e) => setSvcCategory(e.target.value as ServiceCategory)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                >
                  {SERVICE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Description
              </label>
              <textarea
                rows={3}
                required
                value={svcDesc}
                onChange={(e) => setSvcDesc(e.target.value)}
                placeholder="What is included in this visit?"
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Base Price (PKR)
                </label>
                <input
                  type="number"
                  min={300}
                  required
                  value={svcPrice}
                  onChange={(e) => setSvcPrice(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Duration (Minutes)
                </label>
                <input
                  type="number"
                  min={15}
                  required
                  value={svcDuration}
                  onChange={(e) => setSvcDuration(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={creatingSvc}
              className="px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              {creatingSvc ? 'Publishing...' : 'Publish Service'}
            </button>
          </form>
        </div>
      )}
    </PortalLayout>
  );
}
