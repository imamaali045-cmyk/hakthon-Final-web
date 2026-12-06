import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { PublicFooter } from '../../components/layout/PublicFooter';
import { VerifiedBadge } from '../../components/common/VerifiedBadge';
import { BookServiceModal } from '../../components/booking/BookServiceModal';
import { serviceApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useGsapReveal } from '../../hooks/useGsapReveal';
import { formatPKR, SERVICE_CATEGORIES } from '../../utils/formatters';
import type { ServiceItem } from '../../types';

export function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [trackingInput, setTrackingInput] = useState('');
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const revealRef = useGsapReveal('.gsap-reveal', [loading]);

  useEffect(() => {
    serviceApi
      .list()
      .then((list) => setServices(list.slice(0, 6)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = trackingInput.trim().toUpperCase();
    if (code) {
      navigate(`/track?id=${encodeURIComponent(code)}`);
    } else {
      navigate('/track');
    }
  };

  const handleBookClick = (service: ServiceItem) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (user?.role !== 'Customer') {
      navigate('/services');
      return;
    }
    setSelectedService(service);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F7]" ref={revealRef}>
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero Split Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-7 sm:p-10 flex flex-col justify-between gsap-reveal">
              <div>
                <p className="text-xs font-semibold text-emerald-700 tracking-wide">
                  Pakistan Everyday Services Super-App
                </p>
                <h1 className="mt-3 font-display text-3xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-[1.12] [text-wrap:balance]">
                  Trusted home care, repairs, and health visits on schedule.
                </h1>
                <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                  Book background-checked electricians, inverter AC technicians, plumbers, and PNC-licensed nurses across Lahore, Karachi, Islamabad, and Rawalpindi with live tracking and protected Sahulat Wallet checkout.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    to="/services"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Explore Services</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/signup"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Become a Provider</span>
                  </Link>
                </div>
              </div>

              <form
                onSubmit={handleTrackSubmit}
                className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="text"
                    value={trackingInput}
                    onChange={(e) => setTrackingInput(e.target.value)}
                    placeholder="Track booking ID (e.g. SH-2026-0001)"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-600 font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Track Status
                </button>
              </form>
            </div>

            <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[320px] gsap-reveal relative">
              <img
                src="/src/assets/images/hero_sahulat_home_1796540215648.jpg"
                alt="Verified Sahulat technician servicing a home split air conditioner in Pakistan"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-6 text-white">
                <p className="text-xs font-medium text-emerald-300">
                  Verified Technicians & Healthcare Professionals
                </p>
                <p className="mt-1 font-display text-lg font-semibold">
                  Real-time dispatch updates from request to completion
                </p>
              </div>
            </div>
          </div>

          {/* 4-column Trust & Platform Strip */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 gsap-reveal">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Document Verified</p>
                <p className="text-xs text-slate-500">CNIC & trade licenses reviewed</p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Immutable Timeline</p>
                <p className="text-xs text-slate-500">Every status update timestamped</p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Sahulat Wallet</p>
                <p className="text-xs text-slate-500">Double-charge safe checkout</p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">4 Major Cities</p>
                <p className="text-xs text-slate-500">Lahore · Karachi · Islamabad · Pindi</p>
              </div>
            </div>
          </div>
        </section>

        {/* Categories Bar */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Everyday Service Categories
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Select a category to browse transparent PKR pricing and available slots.
              </p>
            </div>
            <Link
              to="/services"
              className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
            >
              View all services
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 gsap-reveal">
            {SERVICE_CATEGORIES.map((category) => (
              <Link
                key={category}
                to={`/services?category=${encodeURIComponent(category)}`}
                className="bg-white border border-slate-200 hover:border-emerald-500 rounded-xl p-4 transition-colors group"
              >
                <p className="font-display text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                  {category}
                </p>
                <p className="mt-1 text-xs text-slate-500">Verified partners</p>
              </Link>
            ))}
          </div>
        </section>

        {/* Featured Services */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Popular Home & Care Services
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Fixed upfront estimates with instant SH tracking numbers.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-slate-200 rounded-xl h-80 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 gsap-reveal">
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

                      <h3 className="mt-2 font-display text-base font-bold text-slate-900">
                        {service.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">
                        {service.description}
                      </p>

                      <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                        <div className="min-w-0">
                          {service.providerProfile?._id ? (
                            <Link
                              to={`/providers/${service.providerProfile._id}`}
                              className="text-xs font-semibold text-slate-800 hover:text-emerald-700 hover:underline truncate block"
                            >
                              {service.providerProfile.businessName}
                            </Link>
                          ) : (
                            <p className="text-xs font-medium text-slate-700 truncate">
                              {service.providerProfile?.businessName}
                            </p>
                          )}
                          <div className="mt-1">
                            {service.providerProfile?.isVerified && <VerifiedBadge compact />}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                            {formatPKR(service.basePrice)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    <button
                      type="button"
                      onClick={() => handleBookClick(service)}
                      className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
                    >
                      Book Service
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 3-Step Workflow Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="bg-white border border-slate-200 rounded-2xl p-7 sm:p-10">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
              <Sparkles className="w-4 h-4" />
              <span>How Sahulat Works</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-slate-900">
              From booking request to settled receipt in three clear steps
            </h2>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
              <div>
                <p className="font-mono text-xs font-semibold text-emerald-700">01</p>
                <h3 className="mt-2 font-display text-base font-bold text-slate-900">
                  Pick a verified service & slot
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Filter by city and neighborhood, inspect provider verification status, and receive an instant SH-2026 tracking ID.
                </p>
              </div>

              <div>
                <p className="font-mono text-xs font-semibold text-emerald-700">02</p>
                <h3 className="mt-2 font-display text-base font-bold text-slate-900">
                  Track live progress with instant updates
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Receive live updates as your provider accepts, heads to your address, begins work, and logs completion in the immutable history trail.
                </p>
              </div>

              <div>
                <p className="font-mono text-xs font-semibold text-emerald-700">03</p>
                <h3 className="mt-2 font-display text-base font-bold text-slate-900">
                  Pay safely with Sahulat Wallet
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Settle bookings in PKR using idempotent wallet checkout that prevents accidental double-charges and issues a printable receipt.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />

      <BookServiceModal
        service={selectedService}
        onClose={() => setSelectedService(null)}
      />
    </div>
  );
}
