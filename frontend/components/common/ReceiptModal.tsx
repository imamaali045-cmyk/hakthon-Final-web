import { CheckCircle2, Printer, X } from 'lucide-react';
import type { ReceiptData } from '../../types';
import { formatDateTime, formatPKR } from '../../utils/formatters';
import { VerifiedBadge } from './VerifiedBadge';

interface ReceiptModalProps {
  receipt: ReceiptData | null;
  onClose: () => void;
}

export function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  if (!receipt) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Sahulat Payment Receipt
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs text-slate-500">Receipt Number</p>
              <p className="font-mono text-sm font-semibold text-slate-900 mt-0.5">
                {receipt.receiptNumber}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Booking Tracking</p>
              <p className="font-mono text-sm font-semibold text-emerald-700 mt-0.5">
                {receipt.trackingNumber}
              </p>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Amount Paid via {receipt.paymentMethod}</p>
              <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
                {formatPKR(receipt.amount)}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-800 text-xs font-semibold">
              Settled
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Service</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{receipt.serviceTitle}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Category</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{receipt.category}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Provider</dt>
              <dd className="font-medium text-slate-900 mt-0.5 flex items-center gap-2 flex-wrap">
                <span>{receipt.provider}</span>
                {receipt.providerVerified && <VerifiedBadge compact />}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Paid Timestamp</dt>
              <dd className="font-medium text-slate-900 mt-0.5 tabular-nums">
                {formatDateTime(receipt.paidAt)}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Service Location</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {receipt.address} ({receipt.area}, {receipt.city})
              </dd>
            </div>
          </dl>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
