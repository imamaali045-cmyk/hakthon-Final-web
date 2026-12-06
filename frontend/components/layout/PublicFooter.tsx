import { Link } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';

export function PublicFooter() {
  return (
    <footer className="bg-white border-t border-slate-200 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <BrandLogo to="/" />
          <p className="mt-2 text-sm text-slate-500 max-w-md">
            Everyday home services, licensed healthcare visits, and verified technicians across Lahore, Karachi, Islamabad, and Rawalpindi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
          <Link to="/services" className="hover:text-slate-900 whitespace-nowrap">
            Services
          </Link>
          <Link to="/track" className="hover:text-slate-900 whitespace-nowrap">
            Track Booking
          </Link>
          <Link to="/about" className="hover:text-slate-900 whitespace-nowrap">
            Verification Standards
          </Link>
          <Link to="/signup" className="hover:text-slate-900 whitespace-nowrap">
            Become a Partner
          </Link>
        </div>
      </div>

      <div className="border-t border-slate-100 py-4 px-4 sm:px-6 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
        <span>Sahulat Services Platform · Pakistan</span>
        <span>Verified Providers · Idempotent Sahulat Wallet · Real-Time Tracking</span>
      </div>
    </footer>
  );
}
