import { ShieldCheck } from 'lucide-react';

export function VerifiedBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium whitespace-nowrap shrink-0"
      title="CNIC and credentials verified by Sahulat"
    >
      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
      <span>{compact ? 'Verified' : 'Verified Provider'}</span>
    </span>
  );
}
