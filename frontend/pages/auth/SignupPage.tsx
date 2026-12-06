import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Briefcase, Eye, EyeOff, KeyRound, ShieldCheck, User as UserIcon } from 'lucide-react';
import { PublicNavbar } from '../../components/layout/PublicNavbar';
import { authApi, extractApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  AREAS_BY_CITY,
  PAKISTAN_CITIES,
  SERVICE_CATEGORIES,
} from '../../utils/formatters';
import type { ServiceCategory, UserRole } from '../../types';

interface SignupFormValues {
  name: string;
  email: string;
  password: string;
  phone: string;
  city: string;
  area: string;
  businessName?: string;
  category?: ServiceCategory;
  experienceYears?: number;
  adminPasscode?: string;
  invitePasscode?: string;
}

const ROLE_CARDS: Array<{
  role: UserRole;
  title: string;
  subtitle: string;
  icon: typeof UserIcon;
}> = [
  {
    role: 'Customer',
    title: 'Customer',
    subtitle: 'Book home & health services, track live updates, pay via wallet.',
    icon: UserIcon,
  },
  {
    role: 'Provider',
    title: 'Provider',
    subtitle: 'Submit verification docs, accept jobs, update arrival status.',
    icon: Briefcase,
  },
  {
    role: 'Admin',
    title: 'Admin',
    subtitle: 'Verify provider documents, monitor revenue & city bookings.',
    icon: ShieldCheck,
  },
];

export function SignupPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState<UserRole>('Customer');
  const [adminStatus, setAdminStatus] = useState<{
    configured: boolean;
    envManaged: boolean;
    loaded: boolean;
  }>({ configured: false, envManaged: false, loaded: false });
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SignupFormValues>({
    defaultValues: {
      city: 'Lahore',
      area: 'Gulberg III',
      category: 'AC & Cooling',
      experienceYears: 3,
      phone: '+92 300 1234567',
    },
  });

  const chosenCity = watch('city') || 'Lahore';
  const cityAreas = AREAS_BY_CITY[chosenCity] || ['Gulberg III'];

  useEffect(() => {
    authApi
      .getAdminSetupStatus()
      .then((res) => setAdminStatus({ ...res, loaded: true }))
      .catch(() => setAdminStatus({ configured: true, envManaged: false, loaded: true }));
  }, []);

  useEffect(() => {
    if (!cityAreas.includes(watch('area'))) {
      setValue('area', cityAreas[0]);
    }
  }, [chosenCity, cityAreas, setValue, watch]);

  const onSubmit = async (values: SignupFormValues) => {
    setSubmitting(true);
    setServerError('');
    try {
      let res;
      if (selectedRole === 'Admin' && !adminStatus.configured) {
        res = await authApi.bootstrapAdmin({
          invitePasscode: values.invitePasscode || '',
          name: values.name,
          email: values.email,
          password: values.password,
          phone: values.phone,
          city: values.city,
          area: values.area,
        });
      } else {
        res = await authApi.register({
          name: values.name,
          email: values.email,
          password: values.password,
          phone: values.phone,
          city: values.city,
          area: values.area,
          role: selectedRole,
          businessName: values.businessName,
          category: values.category,
          experienceYears: values.experienceYears,
          adminPasscode: values.adminPasscode,
        });
      }

      setSession(res);
      if (res.user.role === 'Admin') navigate('/portal/admin');
      else if (res.user.role === 'Provider') navigate('/portal/provider');
      else navigate('/portal/customer');
    } catch (err) {
      setServerError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F7]">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 py-8">
        <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 mb-6 max-w-sm">
            <Link
              to="/login"
              className="py-2 text-center rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              Sign In
            </Link>
            <span className="py-2 text-center rounded-md bg-white text-xs font-semibold text-slate-900 shadow-xs">
              Sign Up (New Account)
            </span>
          </div>

          <h1 className="font-display text-2xl font-bold text-slate-900">
            Create your Sahulat account
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Select your role to get started on Pakistan&apos;s everyday services platform.
          </p>

          {/* Figma Role Selector Cards */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {ROLE_CARDS.map((card) => {
              const Icon = card.icon;
              const active = selectedRole === card.role;
              return (
                <button
                  key={card.role}
                  type="button"
                  onClick={() => {
                    setSelectedRole(card.role);
                    setServerError('');
                  }}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    active
                      ? 'border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center mb-2.5 ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <p className="font-display text-sm font-bold text-slate-900">{card.title}</p>
                  <p className="mt-1 text-xs text-slate-500 leading-relaxed">{card.subtitle}</p>
                </button>
              );
            })}
          </div>

          {serverError && (
            <div className="mt-5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Hamza Tariq"
                  {...register('name', { required: 'Full name is required' })}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  {...register('email', { required: 'Email is required' })}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Minimum 6 characters"
                    {...register('password', {
                      required: 'Password is required',
                      minLength: { value: 6, message: 'At least 6 characters' },
                    })}
                    className="w-full pl-3 pr-10 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mobile Number
                </label>
                <input
                  type="text"
                  placeholder="+92 300 0000000"
                  {...register('phone', { required: 'Phone is required' })}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                <select
                  {...register('city')}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                >
                  {PAKISTAN_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Area</label>
                <select
                  {...register('area')}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                >
                  {cityAreas.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedRole === 'Provider' && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                <p className="text-xs font-semibold text-slate-800">
                  Provider Business Profile
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Business / Practice Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Lahore Rapid AC Care"
                      {...register('businessName', {
                        required: selectedRole === 'Provider' ? 'Business name is required' : false,
                      })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Experience (Years)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      {...register('experienceYears')}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Primary Service Category
                  </label>
                  <select
                    {...register('category')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                  >
                    {SERVICE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {selectedRole === 'Admin' && (
              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-3">
                <div className="flex items-start gap-2.5">
                  <KeyRound className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-emerald-950">
                      {!adminStatus.loaded
                        ? 'Checking Admin setup status...'
                        : adminStatus.configured
                        ? 'Admin Invite Passcode Required'
                        : 'First-Run Admin Setup: Claim Invite Passcode'}
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-800">
                      {!adminStatus.loaded
                        ? 'Verifying server configuration...'
                        : adminStatus.configured
                        ? adminStatus.envManaged
                          ? 'Enter the SAHULAT_ADMIN_PASSCODE set in your Settings -> Secrets panel (or clear that secret to use first-run setup here).'
                          : 'Enter the claimed Admin invite passcode to register an Administrator account.'
                        : 'No Admin passcode is configured yet. Choose an Admin invite passcode (min 6 chars) to initialize Admin registration and create the first Admin account.'}
                    </p>
                  </div>
                </div>

                {adminStatus.configured ? (
                  <div>
                    <input
                      type="password"
                      placeholder="Enter Admin Invite Passcode"
                      {...register('adminPasscode', {
                        required:
                          selectedRole === 'Admin' && adminStatus.configured
                            ? 'Admin passcode is required'
                            : false,
                      })}
                      className="w-full px-3 py-2 rounded-lg border border-emerald-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                    {errors.adminPasscode && (
                      <p className="mt-1 text-xs text-rose-600">{errors.adminPasscode.message}</p>
                    )}
                  </div>
                ) : (
                  <div>
                    <input
                      type="password"
                      placeholder="Set New Admin Invite Passcode (min 6 characters)"
                      {...register('invitePasscode', {
                        required:
                          selectedRole === 'Admin' && !adminStatus.configured
                            ? 'Set an Admin invite passcode'
                            : false,
                        minLength: { value: 6, message: 'Minimum 6 characters' },
                      })}
                      className="w-full px-3 py-2 rounded-lg border border-emerald-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                    {errors.invitePasscode && (
                      <p className="mt-1 text-xs text-rose-600">{errors.invitePasscode.message}</p>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Creating account...'
                : selectedRole === 'Admin' && !adminStatus.configured
                ? 'Claim Admin Passcode & Create Account'
                : `Create ${selectedRole} Account`}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have a Sahulat account?{' '}
            <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
