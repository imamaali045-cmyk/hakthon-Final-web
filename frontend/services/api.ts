import axios from 'axios';
import type {
  AdminDashboardStats,
  AdminSettings,
  AppNotification,
  Booking,
  BookingStatus,
  BulkApproveResult,
  ProviderProfile,
  ProviderStorefrontData,
  PublicProviderProfile,
  ReceiptData,
  ServiceItem,
  User,
  WalletTransaction,
} from '../types';

// Keep JWT solely in JS memory (never in localStorage or sessionStorage)
let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export const apiClient = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryAuthToken) {
    config.headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  return config;
});

function readServerErrorMessage(data: unknown): string | undefined {
  if (typeof data === 'string') {
    const trimmed = data.trim();
    if (trimmed && !trimmed.startsWith('<')) {
      return trimmed.slice(0, 200);
    }
    return undefined;
  }
  if (data && typeof data === 'object' && 'message' in data) {
    const msg = (data as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) {
      return msg.trim();
    }
  }
  return undefined;
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error)) {
      const serverMsg = readServerErrorMessage(error.response?.data);
      if (serverMsg) {
        error.message = serverMsg;
      } else if (error.response?.status === 403) {
        error.message = 'Access denied (403): please check your account role or Admin invite passcode.';
      }
    }
    return Promise.reject(error);
  }
);

export function extractApiError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const serverMsg = readServerErrorMessage(err.response?.data);
    if (serverMsg) return serverMsg;
    if (err.response?.status === 403) {
      return 'Access denied (403): please check your account role or Admin invite passcode.';
    }
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'An unexpected error occurred.';
}

export const authApi = {
  getAdminSetupStatus: async () => {
    const { data } = await apiClient.get<{ configured: boolean; envManaged: boolean }>(
      '/auth/admin-setup-status'
    );
    return data;
  },
  bootstrapAdmin: async (payload: {
    invitePasscode: string;
    name: string;
    email: string;
    password: string;
    phone?: string;
    city?: string;
    area?: string;
  }) => {
    const { data } = await apiClient.post<{
      token: string;
      user: User;
      providerProfile: ProviderProfile | null;
    }>('/auth/bootstrap-admin', payload);
    return data;
  },
  register: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<{
      token: string;
      user: User;
      providerProfile: ProviderProfile | null;
    }>('/auth/register', payload);
    return data;
  },
  login: async (payload: { email: string; password: string }) => {
    const { data } = await apiClient.post<{
      token: string;
      user: User;
      providerProfile: ProviderProfile | null;
    }>('/auth/login', payload);
    return data;
  },
  getMe: async () => {
    const { data } = await apiClient.get<{
      user: User;
      providerProfile: ProviderProfile | null;
    }>('/auth/me');
    return data;
  },
};

export const serviceApi = {
  list: async (params?: {
    category?: string;
    city?: string;
    area?: string;
    search?: string;
    verifiedOnly?: boolean;
    providerProfileId?: string;
    providerId?: string;
  }) => {
    const { data } = await apiClient.get<{ services: ServiceItem[] }>('/services', { params });
    return data.services;
  },
  create: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<{ service: ServiceItem }>('/services', payload);
    return data.service;
  },
};

export const providerApi = {
  list: async (status?: string) => {
    const { data } = await apiClient.get<{ providers: ProviderProfile[] }>('/providers', {
      params: status ? { status } : undefined,
    });
    return data.providers;
  },
  listPublic: async (params?: {
    category?: string;
    city?: string;
    search?: string;
    verifiedOnly?: boolean;
  }) => {
    const { data } = await apiClient.get<{ providers: PublicProviderProfile[] }>('/providers/public', {
      params,
    });
    return data.providers;
  },
  getStorefront: async (providerProfileId: string) => {
    const { data } = await apiClient.get<ProviderStorefrontData>(
      `/providers/public/${encodeURIComponent(providerProfileId)}`
    );
    return data;
  },
  getMine: async () => {
    const { data } = await apiClient.get<{ providerProfile: ProviderProfile }>('/providers/me');
    return data.providerProfile;
  },
  submitApplication: async (formData: FormData) => {
    const { data } = await apiClient.post<{
      message: string;
      providerProfile: ProviderProfile;
    }>('/providers/apply', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  verify: async (
    providerId: string,
    payload: { decision: 'Verified' | 'Rejected'; rejectionReason?: string }
  ) => {
    const { data } = await apiClient.post<{
      message: string;
      providerProfile: ProviderProfile;
    }>(`/providers/${providerId}/verify`, payload);
    return data;
  },
};

export const bookingApi = {
  list: async (params?: {
    status?: string;
    category?: string;
    area?: string;
    search?: string;
  }) => {
    const { data } = await apiClient.get<{ bookings: Booking[] }>('/bookings', { params });
    return data.bookings;
  },
  create: async (payload: {
    serviceId: string;
    area: string;
    address: string;
    scheduledDate: string;
    scheduledSlot: string;
    notes?: string;
  }) => {
    const { data } = await apiClient.post<{ message: string; booking: Booking }>(
      '/bookings',
      payload
    );
    return data;
  },
  updateStatus: async (bookingId: string, payload: { status: BookingStatus; note?: string }) => {
    const { data } = await apiClient.post<{ message: string; booking: Booking }>(
      `/bookings/${bookingId}/status`,
      payload
    );
    return data;
  },
  trackPublic: async (trackingNumber: string) => {
    const { data } = await apiClient.get<{
      tracking: {
        trackingNumber: string;
        serviceTitle: string;
        category: string;
        city: string;
        area: string;
        scheduledDate: string;
        scheduledSlot: string;
        amount: number;
        status: BookingStatus;
        paymentStatus: 'Unpaid' | 'Paid';
        providerName: string;
        providerVerified: boolean;
        statusHistory: Array<{
          _id: string;
          status: BookingStatus;
          note: string;
          updatedByRole: string;
          timestamp: string;
        }>;
      };
    }>(`/bookings/track/${encodeURIComponent(trackingNumber)}`);
    return data.tracking;
  },
};

export const walletApi = {
  getSummary: async () => {
    const { data } = await apiClient.get<{
      walletBalance: number;
      transactions: WalletTransaction[];
    }>('/wallet');
    return data;
  },
  topUp: async (amount: number, idempotencyKey: string) => {
    const { data } = await apiClient.post<{
      replayed: boolean;
      message: string;
      walletBalance: number;
      transaction: WalletTransaction;
    }>(
      '/wallet/topup',
      { amount },
      { headers: { 'Idempotency-Key': idempotencyKey } }
    );
    return data;
  },
  payBooking: async (bookingId: string, idempotencyKey: string) => {
    const { data } = await apiClient.post<{
      replayed: boolean;
      message: string;
      walletBalance: number;
      transaction: WalletTransaction;
      booking: Booking;
    }>(
      `/wallet/pay/${bookingId}`,
      {},
      { headers: { 'Idempotency-Key': idempotencyKey } }
    );
    return data;
  },
  getReceipt: async (bookingId: string) => {
    const { data } = await apiClient.get<{ receipt: ReceiptData }>(
      `/wallet/receipt/${bookingId}`
    );
    return data.receipt;
  },
};

export const notificationApi = {
  list: async () => {
    const { data } = await apiClient.get<{
      notifications: AppNotification[];
      unreadCount: number;
    }>('/notifications');
    return data;
  },
  markRead: async (id: string) => {
    const { data } = await apiClient.post<{
      notification: AppNotification;
      unreadCount: number;
    }>(`/notifications/${id}/read`);
    return data;
  },
  markAllRead: async () => {
    const { data } = await apiClient.post<{ unreadCount: number }>('/notifications/read-all');
    return data;
  },
};

export const adminApi = {
  getStats: async () => {
    const { data } = await apiClient.get<AdminDashboardStats>('/admin/stats');
    return data;
  },
  getSettings: async () => {
    const { data } = await apiClient.get<AdminSettings>('/admin/settings');
    return data;
  },
  updateSettings: async (payload: Partial<Pick<AdminSettings, 'autoApproveProviders' | 'autoApproveBookings'>>) => {
    const { data } = await apiClient.post<AdminSettings>('/admin/settings', payload);
    return data;
  },
  approveAllPending: async () => {
    const { data } = await apiClient.post<BulkApproveResult>('/admin/approve-all-pending');
    return data;
  },
  getCustomers: async () => {
    const { data } = await apiClient.get<{ customers: User[] }>('/admin/customers');
    return data.customers;
  },
  seedCustomers: async () => {
    const { data } = await apiClient.post<{ addedCount: number; message: string }>(
      '/admin/seed-customers'
    );
    return data;
  },
};
