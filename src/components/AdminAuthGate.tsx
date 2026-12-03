import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';

interface AdminAuthGateProps {
  setupRequired: boolean;
  configuredEmail: string;
  loadingStatus?: boolean;
  onSetup: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onLogin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onNavigate: (hash: string) => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  setupRequired,
  configuredEmail,
  loadingStatus = false,
  onSetup,
  onLogin,
  onNavigate,
}) => {
  const [email, setEmail] = useState(setupRequired ? configuredEmail : '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (setupRequired && configuredEmail && !email) {
      setEmail(configuredEmail);
    }
  }, [setupRequired, configuredEmail, email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Please enter your administrator email address.');
      return;
    }

    if (setupRequired) {
      if (password.length < 8) {
        setErrorMsg('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await onSetup(cleanEmail, password);
        if (!res.ok) {
          setErrorMsg(res.error || 'Could not complete admin setup.');
        } else {
          setPassword('');
          setConfirmPassword('');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setErrorMsg('Please enter your admin password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onLogin(cleanEmail, password);
      if (!res.ok) {
        setErrorMsg(res.error || 'Invalid admin email or password.');
      } else {
        setPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[540px] px-4 py-14 sm:px-6">
      <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-8 shadow-sm">
        <div className="flex items-center gap-2.5 text-xs font-medium tracking-[0.16em] text-[#665156] uppercase">
          {setupRequired ? (
            <ShieldCheck className="h-4 w-4 text-[#8C233B]" />
          ) : (
            <Lock className="h-4 w-4 text-[#1E1417]" />
          )}
          <span>SOPHIA Back-Office Console</span>
        </div>

        <h1 className="mt-2 font-serif text-3xl font-normal text-[#1E1417]">
          {loadingStatus
            ? 'Admin Console'
            : setupRequired
              ? 'Register Admin Password'
              : 'Admin Sign In'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#665156]">
          {loadingStatus
            ? 'Verifying administrator console status...'
            : setupRequired
              ? 'No admin password is currently set. Enter your admin email and register a new password manually to manage the store. Setup locks automatically once saved.'
              : 'Sign in with your administrator email and password to access and edit the store.'}
        </p>

        {loadingStatus ? (
          <div className="mt-8 border border-[#ECCFD7] bg-[#FCEEF2] px-4 py-6 text-center text-xs tracking-[0.1em] text-[#665156] uppercase">
            Checking admin console status...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor={setupRequired ? 'admin-setup-email' : 'admin-login-email'}
                className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
              >
                Admin Email
              </label>
              <input
                id={setupRequired ? 'admin-setup-email' : 'admin-login-email'}
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={configuredEmail || 'sophiastyle@gmail.com'}
                className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3.5 text-sm text-[#1E1417] focus:border-[#1E1417] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor={setupRequired ? 'admin-setup-password' : 'admin-login-password'}
                className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
              >
                {setupRequired ? 'Create Admin Password' : 'Password'}
              </label>
              <div className="relative mt-1.5">
                <input
                  id={setupRequired ? 'admin-setup-password' : 'admin-login-password'}
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={setupRequired ? 8 : undefined}
                  autoComplete={setupRequired ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={setupRequired ? 'Minimum 8 characters' : 'Enter your password'}
                  className="h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] pl-3.5 pr-10 text-sm text-[#1E1417] focus:border-[#1E1417] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#665156] hover:text-[#1E1417]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {setupRequired && (
              <div>
                <label
                  htmlFor="admin-setup-confirm"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Confirm Admin Password
                </label>
                <input
                  id="admin-setup-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3.5 text-sm text-[#1E1417] focus:border-[#1E1417] focus:outline-none"
                />
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="border border-[#8C233B]/40 bg-[#FBE9EE] px-3.5 py-2.5 text-xs text-[#8C233B]"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 w-full items-center justify-center gap-2 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.14em] text-white uppercase transition-colors hover:bg-[#3A272D] disabled:opacity-60"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {submitting
                ? 'Verifying...'
                : setupRequired
                  ? 'Register Password & Enter Admin'
                  : 'Log In to Admin'}
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-[#ECCFD7] pt-4 text-center">
          <button
            type="button"
            onClick={() => onNavigate('#/home')}
            className="text-xs font-medium tracking-[0.12em] text-[#665156] uppercase underline-offset-4 hover:text-[#1E1417] hover:underline"
          >
            Return to Storefront
          </button>
        </div>
      </div>
    </div>
  );
};
