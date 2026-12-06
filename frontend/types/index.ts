export type UserRole = 'Customer' | 'Provider' | 'Admin';

export type ServiceCategory =
  | 'AC & Cooling'
  | 'Electrical & Solar'
  | 'Plumbing'
  | 'Home Healthcare'
  | 'Deep Cleaning'
  | 'Appliance Repair';

export type BookingStatus =
  | 'Requested'
  | 'Accepted'
  | 'On the way'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  city: string;
  area: string;
  walletBalance: number;
  createdAt?: string;
}

export interface ProviderDocument {
  _id?: string;
  title: string;
  fileName: string;
  mimeType: string;
  url: string;
  publicId?: string;
  size: number;
  uploadedAt: string;
}

export interface ProviderProfile {
  _id: string;
  user: User | string;
  businessName: string;
  category: ServiceCategory;
  city: string;
  areas: string[];
  experienceYears: number;
  bio: string;
  hourlyRate: number;
  verificationStatus: 'Pending' | 'Verified' | 'Rejected';
  isVerified: boolean;
  rejectionReason?: string;
  documents: ProviderDocument[];
  rating: number;
  completedJobs: number;
  createdAt?: string;
}

export interface ServiceItem {
  _id: string;
  title: string;
  slug: string;
  category: ServiceCategory;
  description: string;
  basePrice: number;
  durationMinutes: number;
  city: string;
  areasAvailable: string[];
  imageUrl: string;
  provider: Pick<User, '_id' | 'name' | 'city' | 'area'>;
  providerProfile: Pick<
    ProviderProfile,
    '_id' | 'businessName' | 'isVerified' | 'verificationStatus' | 'rating' | 'completedJobs' | 'experienceYears'
  >;
  highlights: string[];
  isActive: boolean;
}

export interface StatusHistoryEntry {
  _id: string;
  status: BookingStatus;
  note: string;
  updatedBy: string;
  updatedByName: string;
  updatedByRole: UserRole;
  timestamp: string;
}

export interface Booking {
  _id: string;
  trackingNumber: string;
  customer: Pick<User, '_id' | 'name' | 'email' | 'phone' | 'city' | 'area'>;
  provider: Pick<User, '_id' | 'name' | 'email' | 'phone' | 'city' | 'area'>;
  providerProfile: Pick<
    ProviderProfile,
    '_id' | 'businessName' | 'isVerified' | 'verificationStatus' | 'rating' | 'category'
  >;
  service: string;
  serviceTitle: string;
  category: ServiceCategory;
  city: string;
  area: string;
  address: string;
  scheduledDate: string;
  scheduledSlot: string;
  notes: string;
  amount: number;
  status: BookingStatus;
  paymentStatus: 'Unpaid' | 'Paid';
  paidAt?: string | null;
  receiptNumber?: string | null;
  statusHistory: StatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface WalletTransaction {
  _id: string;
  type: 'Debit' | 'Credit' | 'TopUp';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  idempotencyKey?: string | null;
  receiptNumber?: string | null;
  description: string;
  createdAt: string;
  booking?: Pick<
    Booking,
    '_id' | 'trackingNumber' | 'serviceTitle' | 'status' | 'paymentStatus' | 'receiptNumber' | 'amount'
  > | null;
}

export interface ReceiptData {
  receiptNumber: string;
  trackingNumber: string;
  serviceTitle: string;
  category: string;
  amount: number;
  paidAt: string;
  paymentMethod: string;
  customer: Pick<User, 'name' | 'email' | 'phone' | 'city' | 'area'>;
  provider: string;
  providerVerified: boolean;
  city: string;
  area: string;
  address: string;
  scheduledDate: string;
  scheduledSlot: string;
  transactionId?: string | null;
}

export interface AppNotification {
  _id: string;
  title: string;
  message: string;
  type:
    | 'booking_created'
    | 'booking_status'
    | 'payment_receipt'
    | 'provider_verification'
    | 'system';
  bookingId?: string | null;
  trackingNumber?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface AdminDashboardStats {
  kpis: {
    totalBookings: number;
    simulatedRevenue: number;
    paidBookings: number;
    verifiedProviders: number;
    pendingProviders: number;
    rejectedProviders: number;
    totalCustomers: number;
  };
  groupedByStatus: Array<{ status: BookingStatus; count: number; amount: number }>;
  groupedByCategory: Array<{ category: string; count: number; revenue: number }>;
  groupedByArea: Array<{ area: string; city: string; count: number; revenue: number }>;
}

export interface AdminSettings {
  autoApproveProviders: boolean;
  autoApproveBookings: boolean;
  message?: string;
}

export interface BulkApproveResult {
  approvedProvidersCount: number;
  approvedBookingsCount: number;
  message: string;
}

export interface PublicProviderProfile {
  _id: string;
  user?: Pick<User, '_id' | 'name' | 'city' | 'area'> | string;
  businessName: string;
  category: ServiceCategory;
  city: string;
  areas: string[];
  experienceYears: number;
  bio: string;
  hourlyRate: number;
  verificationStatus: 'Pending' | 'Verified' | 'Rejected';
  isVerified: boolean;
  rating: number;
  completedJobs: number;
  serviceCount?: number;
  createdAt?: string;
}

export interface ProviderStorefrontData {
  providerProfile: PublicProviderProfile;
  services: ServiceItem[];
}

