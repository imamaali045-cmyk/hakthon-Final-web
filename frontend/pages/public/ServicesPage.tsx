import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { PublicFooter } from '../../components/layout/PublicFooter';
import { VerifiedBadge } from '../../components/common/VerifiedBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { BookServiceModal } from '../../components/booking/BookServiceModal';
import { serviceApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  formatPKR,
  PAKISTAN_CITIES,
  SERVICE_CATEGORIES,
} from '../../utils/formatters';
import type { ServiceItem } from '../../types';

export function ServicesPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [city, setCity] = useState('All');
  const [search, setSearch] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);

  useEffect(() => {
    setLoading(true);
    serviceApi
      .list({
        category: category === 'All' ? undefined : category,
        city: city === 'All' ? undefined : city,
        search: search.trim() || undefined,
        verifiedOnly,
      })
      .then((list) => setServices(list))
      .catch(() => setServices([]))
      .finally(() => setLoading(false));
  }, [category, city, search, verifiedOnly]);

  const handleBookClick = (service: ServiceItem) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (user?.role !== 'Customer') {
      navigate(
        user?.role === 'Admin' ? '/portal/admin' : '/portal/provider'
      );
      return;
    }
    setSelectedService(service);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F7]">
      <PublicNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display text-3xl font-bold text-slate-900">
              Sahulat Services Directory
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Browse verified home maintenance, healthcare, and everyday services across Pakistan.
            </p>
          </div>
          <p className="text-xs font-medium text-slate-500 tabular-nums">
            Showing {services.length} service{services.length === 1 ? '' : 's'}
          </p>
        </div>

        {/* Filter Toolbar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search AC service, nurse, solar, plumbing..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                aria-label="Filter by city"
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
                onClick={() => setVerifiedOnly((v) => !v)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  verifiedOnly
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Verified Providers Only</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {['All', ...SERVICE_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  category === cat
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Service Results */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-white border border-slate-200 rounded-xl h-80 animate-pulse"
              />
            ))}
          </div>
        ) : services.length === 0 ? (
          <EmptyState
            icon={<SlidersHorizontal className="w-5 h-5" />}
            title="No matching services found"
            description="Try clearing your city or category filters to explore all Sahulat services."
            action={
              <button
                type="button"
                onClick={() => {
                  setCategory('All');
                  setCity('All');
                  setSearch('');
                  setVerifiedOnly(false);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 cursor-pointer"
              >
                Reset Filters
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {services.map((service) => (
              <article
                key={service._id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                    <img
                      src={service.imageUrl}
                      alt={service.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{service.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{service.city}</span>
                      <span aria-hidden="true">·</span>
                      <span>{service.durationMinutes} min</span>
                    </div>

                    <h2 className="mt-2 font-display text-base font-bold text-slate-900">
                      {service.title}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">
                      {service.description}
                    </p>

                    <p className="mt-3 text-xs text-slate-500">
                      Areas: {service.areasAvailable.join(', ')}
                    </p>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        {service.providerProfile?._id ? (
                          <Link
                            to={`/providers/${service.providerProfile._id}`}
                            className="text-xs font-semibold text-slate-800 hover:text-emerald-700 hover:underline truncate block"
                          >
                            {service.providerProfile.businessName}
                          </Link>
                        ) : (
                          <p className="text-xs font-semibold text-slate-800 truncate">
                            {service.providerProfile?.businessName}
                          </p>
                        )}
                        <div className="mt-1 flex items-center gap-2">
                          {service.providerProfile?.isVerified && <VerifiedBadge compact />}
                          <span className="text-xs text-slate-500 tabular-nums">
                            {service.providerProfile?.completedJobs || 0} jobs
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-base font-bold text-slate-900 tabular-nums shrink-0">
                        {formatPKR(service.basePrice)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => handleBookClick(service)}
                    className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
                  >
                    {isAuthenticated && user?.role !== 'Customer'
                      ? 'Go to Your Portal'
                      : 'Book Now'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <PublicFooter />

      <BookServiceModal
        service={selectedService}
        onClose={() => setSelectedService(null)}
      />
    </div>
  );
}
