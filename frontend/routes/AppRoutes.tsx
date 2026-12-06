import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { HomePage } from '../pages/public/HomePage';
import { ServicesPage } from '../pages/public/ServicesPage';
import { ProviderHomePage } from '../pages/public/ProviderHomePage';
import { AboutPage } from '../pages/public/AboutPage';
import { TrackPage } from '../pages/public/TrackPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { SignupPage } from '../pages/auth/SignupPage';
import { CustomerDashboard } from '../pages/portal/CustomerDashboard';
import { ProviderDashboard } from '../pages/portal/ProviderDashboard';
import { AdminDashboard } from '../pages/portal/AdminDashboard';
import type { UserRole } from '../types';

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    const target =
      user.role === 'Admin'
        ? '/portal/admin'
        : user.role === 'Provider'
        ? '/portal/provider'
        : '/portal/customer';
    return <Navigate to={target} replace />;
  }

  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/services" element={<ServicesPage />} />
      <Route path="/providers" element={<ProviderHomePage />} />
      <Route path="/providers/:id" element={<ProviderHomePage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/track" element={<TrackPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />

      <Route
        path="/portal/customer"
        element={
          <ProtectedRoute allowedRoles={['Customer']}>
            <CustomerDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/portal/provider"
        element={
          <ProtectedRoute allowedRoles={['Provider']}>
            <ProviderDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/portal/admin"
        element={
          <ProtectedRoute allowedRoles={['Admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
