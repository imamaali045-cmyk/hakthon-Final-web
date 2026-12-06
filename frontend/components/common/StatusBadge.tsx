import {
  CheckCircle2,
  Clock,
  Navigation,
  Wrench,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import { getStatusVisual } from '../../utils/formatters';

export function StatusBadge({ status }: { status: string }) {
  const style = getStatusVisual(status);

  const renderIcon = () => {
    switch (status) {
      case 'Completed':
      case 'Verified':
      case 'Paid':
        return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
      case 'On the way':
        return <Navigation className="w-3.5 h-3.5 shrink-0" />;
      case 'In Progress':
        return <Wrench className="w-3.5 h-3.5 shrink-0" />;
      case 'Cancelled':
      case 'Rejected':
        return <XCircle className="w-3.5 h-3.5 shrink-0" />;
      case 'Unpaid':
        return <AlertCircle className="w-3.5 h-3.5 shrink-0" />;
      default:
        return <Clock className="w-3.5 h-3.5 shrink-0" />;
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${style.bg} ${style.text} ${style.border}`}
    >
      {renderIcon()}
      <span>{status}</span>
    </span>
  );
}
