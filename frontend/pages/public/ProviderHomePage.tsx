import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  MapPin,
  PlusCircle,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Store,
  X,
} from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { PublicFooter } from '../../components/layout/PublicFooter';
import { VerifiedBadge } from '../../components/common/VerifiedBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { BookServiceModal } from '../../components/booking/BookServiceModal';
import { providerApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  formatPKR,
  PAKISTAN_CITIES,
  SERVICE_CATEGORIES,
} from '../../utils/formatters';
import type {
  PublicProviderProfile,
  ServiceCategory,
  ServiceItem,
} from '../../types';

const CATEGORY_COVER_IMAGES: Record<ServiceCategory, string> = {
  'AC & Cooling': '/src/assets/images/service_plumbing_ac_1796540216545.jpg',
  'Electrical & Solar': '/src/assets/images/service_electrical_repair_1796540216171.jpg',
  Plumbing: '/src/assets/images/service_plumbing_ac_1796540216545.jpg',
  'Home Healthcare': '/src/assets/images/service_home_health_1796540215267.jpg',
  'Deep Cleaning': '/src/assets/images/service_home_cleaning_1796540216327.jpg',
  'Appliance Repair': '/src/assets/images/service_electrical_repair_1796540216171.jpg',
};

function getCategoryCover(category?: ServiceCategory): string {
  if (category && CATEGORY_COVER_IMAGES[category]) {
    return CATEGORY_COVER_IMAGES[category];
  }
  return '/src/assets/images/hero_sahulat_home_1796540215648.jpg';
}

function getOwnerInfo(provider: PublicProviderProfile): { id?: string; name: string } {
  if (provider.user && typeof provider.user === 'object') {
    return { id: provider.user._id, name: provider.user.name };
  }
  return { name: provider.businessName };
}

interface PublishedServiceNotice {
  title: string;
  category: string;
  basePrice: number;
  city: string;
}

export function ProviderHomePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();

  // Storefront mode state (/providers/:id)
  const [provider, setProvider] = useState<PublicProviderProfile | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [storefrontLoading, setStorefrontLoading] = useState(Boolean(id));
  const [storefrontError, setStorefrontError] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState('All');
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [publishedPopup, setPublishedPopup] = useState<PublishedServiceNotice | null>(null);

  // Directory mode state (/providers)
  const [directoryProviders, setDirectoryProviders] = useState<PublicProviderProfile[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(!id);
  const [dirSearch, setDirSearch] = useState('');
  const [dirCategory, setDirCategory] = useState('All');
  const [dirCity, setDirCity] = useState('All');
  const [dirVerifiedOnly, setDirVerifiedOnly] = useState(false);

  useEffect(() => {
    if (!id) {
      setProvider(null);
      setServices([]);
      setStorefrontLoading(false);
      setStorefrontError('');
      return;
    }

    let cancelled = false;
    setStorefrontLoading(true);
    setStorefrontError('');
    setServiceSearch('');
    setServiceCategoryFilter('All');

    providerApi
      .getStorefront(id)
      .then((data) => {
        if (cancelled) return;
        setProvider(data.providerProfile);
        setServices(data.services);
      })
      .catch((err) => {
        if (cancelled) return;
        setProvider(null);
        setServices([]);
        setStorefrontError(
          err instanceof Error ? err.message : 'Unable to load this provider storefront.'
        );
      })
      .finally(() => {
        if (!cancelled) setStorefrontLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    const stateNotice = (location.state as { publishedService?: PublishedServiceNotice } | null)
      ?.publishedService;
    if (stateNotice) {
      setPublishedPopup(stateNotice);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    if (!publishedPopup) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPublishedPopup(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [publishedPopup]);

  useEffect(() => {
    if (id) return;

    let cancelled = false;
    setDirectoryLoading(true);
    providerApi
      .listPublic({
        category: dirCategory === 'All' ? undefined : dirCategory,
        city: dirCity === 'All' ? undefined : dirCity,
        search: dirSearch.trim() || undefined,
        verifiedOnly: dirVerifiedOnly,
      })
      .then((list) => {
        if (!cancelled) setDirectoryProviders(list);
      })
      .catch(() => {
        if (!cancelled) setDirectoryProviders([]);
      })
      .finally(() => {
        if (!cancelled) setDirectoryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, dirCategory, dirCity, dirSearch, dirVerifiedOnly]);

  const providerCategories = useMemo(() => {
    const unique = Array.from(new Set(services.map((s) => s.category)));
    return unique;
  }, [services]);

  const filteredServices = useMemo(() => {
    return services.filter((svc) => {
      if (serviceCategoryFilter !== 'All' && svc.category !== serviceCategoryFilter) {
        return false;
      }
      if (serviceSearch.trim()) {
        const q = serviceSearch.trim().toLowerCase();
        return (
          svc.title.toLowerCase().includes(q) ||
          svc.description.toLowerCase().includes(q) ||
          svc.category.toLowerCase().includes(q) ||
          svc.areasAvailable.some((a) => a.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [services, serviceCategoryFilter, serviceSearch]);

  const handleBookClick = (service: ServiceItem) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (user?.role !== 'Customer') {
      navigate(user?.role === 'Admin' ? '/portal/admin' : '/portal/provider');
      return;
    }
    setSelectedService(service);
  };

  // ==================== DIRECTORY VIEW (/providers) ====================
  if (!id) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F6F8F7]">
        <PublicNavbar />

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold text-emerald-700 tracking-wide">
                Sahulat Partner Storefronts
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold text-slate-900 [text-wrap:balance]">
                Browse Service Providers &amp; Home Pages
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Open any provider&apos;s dedicated home page to view their profile, verification status, covered areas, and complete service catalog.
              </p>
            </div>
            <p className="text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap shrink-0">
              {directoryProviders.length} provider{directoryProviders.length === 1 ? '' : 's'}
            </p>
          </div>

          {/* Filter Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="text"
                  value={dirSearch}
                  onChange={(e) => setDirSearch(e.target.value)}
                  placeholder="Search business name, trade, or bio..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  value={dirCity}
                  onChange={(e) => setDirCity(e.target.value)}
                  aria-label="Filter providers by city"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                >
                  <option value="All">All Cities</option>
                  {PAKISTAN_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-4 flex items-center justify-between md:justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDirVerifiedOnly((v) => !v)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    dirVerifiedOnly
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verified Only</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {['All', ...SERVICE_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setDirCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    dirCategory === cat
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {directoryLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-slate-200 rounded-xl h-72 animate-pulse"
                />
              ))}
            </div>
          ) : directoryProviders.length === 0 ? (
            <EmptyState
              icon={<SlidersHorizontal className="w-5 h-5" />}
              title="No matching providers found"
              description="Try clearing your city or trade filters to inspect all Sahulat providers."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setDirCategory('All');
                    setDirCity('All');
                    setDirSearch('');
                    setDirVerifiedOnly(false);
                  }}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {directoryProviders.map((item) => {
                const owner = getOwnerInfo(item);
                const coverImg = getCategoryCover(item.category);
                return (
                  <article
                    key={item._id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[16/9] bg-slate-100 overflow-hidden relative">
                        <img
                          src={coverImg}
                          alt={item.businessName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent px-4 py-3 text-white flex items-center justify-between gap-2">
                          <span className="text-xs font-medium truncate">
                            {item.category} · {item.city}
                          </span>
                          <span className="font-mono text-xs font-semibold tabular-nums shrink-0">
                            {item.serviceCount ?? 0} service{item.serviceCount === 1 ? '' : 's'}
                          </span>
                        </div>
                      </div>

                      <div className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h2 className="font-display text-lg font-bold text-slate-900 truncate">
                              {item.businessName}
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">
                              Lead Specialist: {owner.name}
                            </p>
                          </div>
                          {item.isVerified && <VerifiedBadge compact />}
                        </div>

                        <p className="mt-3 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                          {item.bio || `Trusted ${item.category.toLowerCase()} services in ${item.city}.`}
                        </p>

                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                            <span>{Number(item.rating || 5).toFixed(1)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.completedJobs || 0} jobs</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.experienceYears || 1}y exp</span>
                          </span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                            {formatPKR(item.hourlyRate)}/hr
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5">
                      <Link
                        to={`/providers/${item._id}`}
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>Visit Provider Home</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>

        <PublicFooter />
      </div>
    );
  }

  // ==================== SINGLE PROVIDER HOME PAGE (/providers/:id) ====================
  const owner = provider ? getOwnerInfo(provider) : { name: '' };
  const isOwnerViewing = Boolean(
    isAuthenticated && user?.role === 'Provider' && owner.id && user._id === owner.id
  );
  const heroCover = getCategoryCover(provider?.category);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F7]">
      <PublicNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* Top Breadcrumb Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
            <Link
              to="/providers"
              className="inline-flex items-center gap-1.5 text-slate-700 hover:text-emerald-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Providers</span>
            </Link>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <Link
              to="/services"
              className="hover:text-emerald-700 whitespace-nowrap shrink-0"
            >
              Services Catalog
            </Link>
            {provider && (
              <>
                <span aria-hidden="true" className="text-slate-300">/</span>
                <span className="text-slate-900 font-semibold truncate max-w-[220px]">
                  {provider.businessName}
                </span>
              </>
            )}
          </div>

          {isOwnerViewing && (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/portal/provider?tab=services"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Publish New Service</span>
              </Link>
              <Link
                to="/portal/provider"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Store className="w-3.5 h-3.5" />
                <span>Provider Portal</span>
              </Link>
            </div>
          )}
        </div>

        {storefrontLoading ? (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl h-72 animate-pulse" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="bg-white border border-slate-200 rounded-xl h-24 animate-pulse" />
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => (
                <div key={n} className="bg-white border border-slate-200 rounded-xl h-80 animate-pulse" />
              ))}
            </div>
          </div>
        ) : storefrontError || !provider ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10">
            <EmptyState
              icon={<Store className="w-5 h-5" />}
              title="Provider storefront not found"
              description={
                storefrontError ||
                'This provider page may have moved or does not exist.'
              }
              action={
                <Link
                  to="/providers"
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 whitespace-nowrap shrink-0"
                >
                  Browse All Providers
                </Link>
              }
            />
          </div>
        ) : (
          <>
            {/* Provider Hero Banner */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-7 sm:p-9 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-semibold text-emerald-700 tracking-wide">
                      {provider.category} · {provider.city}
                    </span>
                    {provider.isVerified ? (
                      <VerifiedBadge />
                    ) : (
                      <span className="text-xs font-medium text-amber-700">
                        {provider.verificationStatus} Review
                      </span>
                    )}
                  </div>

                  <h1 className="mt-3 font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-[1.15] [text-wrap:balance]">
                    {provider.businessName}
                  </h1>

                  <p className="mt-2 text-xs font-medium text-slate-500">
                    Managed by {owner.name} · {provider.experienceYears} years of field experience
                  </p>

                  <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                    {provider.bio ||
                      `${provider.businessName} delivers reliable ${provider.category.toLowerCase()} visits across ${provider.city} with upfront PKR pricing and live booking tracking.`}
                  </p>

                  {provider.areas && provider.areas.length > 0 && (
                    <div className="mt-5 flex items-start gap-2 text-xs text-slate-600">
                      <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <p className="leading-relaxed">
                        <span className="font-semibold text-slate-800">Service Areas: </span>
                        {provider.areas.join(', ')}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-7 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-3">
                  <a
                    href="#provider-services"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>View All Services ({services.length})</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  {services[0] && (
                    <button
                      type="button"
                      onClick={() => handleBookClick(services[0])}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>Book Featured Package</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[280px] relative">
                <img
                  src={heroCover}
                  alt={`${provider.businessName} showcase`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent p-6 text-white">
                  <p className="text-xs font-medium text-emerald-300">
                    Standard Inspection &amp; Base Rate
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                    {formatPKR(provider.hourlyRate)}
                    <span className="text-xs font-sans font-normal text-slate-300"> / base visit</span>
                  </p>
                </div>
              </div>
            </section>

            {/* 4-Column Metrics Strip */}
            <section className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                    {services.length}
                  </p>
                  <p className="text-xs text-slate-500">Published Services</p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                    {provider.completedJobs || 0}
                  </p>
                  <p className="text-xs text-slate-500">Completed Visits</p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Star className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                    {Number(provider.rating || 5).toFixed(1)}
                  </p>
                  <p className="text-xs text-slate-500">Customer Rating</p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                    {provider.experienceYears || 1} yrs
                  </p>
                  <p className="text-xs text-slate-500">Field Experience</p>
                </div>
              </div>
            </section>

            {/* All Services By This Provider */}
            <section id="provider-services" className="mt-10 scroll-mt-20">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">
                    Complete Service Catalog
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                    All Services by {provider.businessName}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Transparent upfront PKR pricing. Pick any package below to schedule a visit.
                  </p>
                </div>
                <p className="text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                  Showing {filteredServices.length} of {services.length} service
                  {services.length === 1 ? '' : 's'}
                </p>
              </div>

              {services.length > 1 && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={serviceSearch}
                      onChange={(e) => setServiceSearch(e.target.value)}
                      placeholder={`Search within ${provider.businessName}'s services...`}
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  {providerCategories.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {['All', ...providerCategories].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setServiceCategoryFilter(cat)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            serviceCategoryFilter === cat
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {services.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8">
                  <EmptyState
                    icon={<Briefcase className="w-5 h-5" />}
                    title="No services published yet"
                    description={
                      isOwnerViewing
                        ? 'Publish your first service package from the Provider Portal so customers can book you here.'
                        : `${provider.businessName} has not listed active service packages yet. Check back soon or explore other providers.`
                    }
                    action={
                      isOwnerViewing ? (
                        <Link
                          to="/portal/provider"
                          className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 whitespace-nowrap shrink-0"
                        >
                          Publish a Service
                        </Link>
                      ) : (
                        <Link
                          to="/services"
                          className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 whitespace-nowrap shrink-0"
                        >
                          Explore All Services
                        </Link>
                      )
                    }
                  />
                </div>
              ) : filteredServices.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8">
                  <EmptyState
                    icon={<Search className="w-5 h-5" />}
                    title="No matching services"
                    description="Clear your search filter to see every service offered by this provider."
                    action={
                      <button
                        type="button"
                        onClick={() => {
                          setServiceSearch('');
                          setServiceCategoryFilter('All');
                        }}
                        className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Show All Services
                      </button>
                    }
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredServices.map((service, index) => (
                    <article
                      key={service._id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <div className="aspect-[4/3] bg-slate-100 overflow-hidden relative">
                          <img
                            src={service.imageUrl || getCategoryCover(service.category)}
                            alt={service.title}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const fallback = getCategoryCover(service.category);
                              if (e.currentTarget.src !== window.location.origin + fallback) {
                                e.currentTarget.src = fallback;
                              }
                            }}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="p-5">
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                            <span className="truncate">
                              {service.category} · {service.city}
                            </span>
                            <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {service.durationMinutes} min
                            </span>
                          </div>

                          <p className="mt-2 font-mono text-[11px] font-semibold text-emerald-700">
                            {String(index + 1).padStart(2, '0')}
                          </p>
                          <h3 className="mt-0.5 font-display text-base font-bold text-slate-900">
                            {service.title}
                          </h3>
                          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                            {service.description}
                          </p>

                          {service.highlights && service.highlights.length > 0 && (
                            <ul className="mt-3 space-y-1">
                              {service.highlights.slice(0, 3).map((hl, i) => (
                                <li
                                  key={i}
                                  className="flex items-start gap-1.5 text-xs text-slate-600"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                  <span>{hl}</span>
                                </li>
                              ))}
                            </ul>
                          )}

                          {service.areasAvailable && service.areasAvailable.length > 0 && (
                            <p className="mt-3 text-xs text-slate-500">
                              Areas: {service.areasAvailable.join(', ')}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-[11px] text-slate-500">Package Rate</p>
                          <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                            {formatPKR(service.basePrice)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleBookClick(service)}
                          className="px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {isAuthenticated && user?.role !== 'Customer'
                            ? 'Open Portal'
                            : 'Book Now'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <PublicFooter />

      <BookServiceModal
        service={selectedService}
        onClose={() => setSelectedService(null)}
      />

      {publishedPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
          onClick={() => setPublishedPopup(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-published-modal-title"
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-emerald-700">
                    Service Published
                  </p>
                  <h2
                    id="service-published-modal-title"
                    className="font-display text-lg font-bold text-slate-900"
                  >
                    Live on Your Provider Home
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPublishedPopup(null)}
                aria-label="Close popup"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-900">
                {publishedPopup.title}
              </p>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  {publishedPopup.category} · {publishedPopup.city}
                </span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {formatPKR(publishedPopup.basePrice)}
                </span>
              </div>
            </div>

            <p className="mt-4 text-sm text-slate-600 leading-relaxed">
              Your new service package is now visible on your Provider Home Page and in the public Sahulat catalog for customers to book.
            </p>

            <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              <Link
                to="/portal/provider?tab=services"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add Another</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setPublishedPopup(null);
                  document
                    .getElementById('provider-services')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>View on Provider Home</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
