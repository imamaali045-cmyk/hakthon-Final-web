import { Link } from 'react-router-dom';
import { Bell, FileCheck2, Lock, ShieldCheck, Wallet } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { PublicFooter } from '../../components/layout/PublicFooter';

export function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F7]">
      <PublicNavbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 space-y-8">
        <section className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10">
          <p className="text-xs font-semibold text-emerald-700">About Sahulat</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-slate-900 [text-wrap:balance]">
            Built for dependable everyday services across Pakistani neighborhoods.
          </h1>
          <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-3xl">
            Sahulat connects households and families with background-checked home technicians, appliance specialists, deep cleaning crews, and PNC-registered healthcare professionals. Every booking runs on transparent PKR pricing, real-time dispatch tracking, and verified service credentials.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <ShieldCheck className="w-6 h-6 text-emerald-600" />
            <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
              Document-Verified Service Partners
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Providers submit CNIC copies, TEVTA trade certificates, PEC electrical licenses, or PNC nursing credentials. Admins inspect uploaded documents before granting the Verified Provider badge.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Lock className="w-6 h-6 text-emerald-600" />
            <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
              Immutable Booking Audit Trail
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Every booking gets a unique tracking code (such as SH-2026-0001) and an append-only status log across Requested, Accepted, On the way, In Progress, and Completed stages.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Wallet className="w-6 h-6 text-emerald-600" />
            <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
              Idempotent Sahulat Wallet Checkout
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Wallet payments use unique idempotency keys and atomic balance updates so double-clicks or unstable mobile connections never double-charge a customer.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Bell className="w-6 h-6 text-emerald-600" />
            <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
              Real-Time Socket.IO Notifications
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Customers and providers stay synchronized through JWT-authenticated Socket.IO alerts backed by persistent notifications in MongoDB.
            </p>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <FileCheck2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Ready to book or join as a verified partner?
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Browse active services or create a Customer or Provider account in under a minute.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/services"
              className="px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              Browse Services
            </Link>
            <Link
              to="/signup"
              className="px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Sign Up
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
