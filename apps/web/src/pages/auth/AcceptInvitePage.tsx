import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { authApi } from '@/lib/api';

const schema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string().min(8, 'Confirm your password'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type FormData = z.infer<typeof schema>;

export default function AcceptInvitePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const email = searchParams.get('email') || '';
  const tenantId = searchParams.get('tenantId') || '';
  const token = searchParams.get('token') || '';
  const hasValidParams = Boolean(email && tenantId && token);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    setError('');

    if (!hasValidParams) {
      setError('This invitation link is incomplete or invalid.');
      return;
    }

    try {
      await authApi.acceptInvite({
        email,
        tenantId,
        token,
        password: data.password,
      });
      setSuccess(true);
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message
          : undefined;
      setError(msg || 'Unable to accept invitation');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#13112a] px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-purple-400">Authentisign</h1>
          <p className="mt-2 text-purple-300/40">Set your password to activate your account</p>
        </div>
        <div className="rounded-lg border border-purple-500/10 bg-[#0f0e22] p-8 shadow-sm">
          {error && (
            <div className="mb-4 rounded-md bg-red-500/10 p-3 text-sm text-red-400">{error}</div>
          )}

          {success ? (
            <div className="space-y-4 text-center">
              <div className="rounded-md bg-emerald-500/10 p-4 text-sm text-emerald-400">
                Your password has been set. You can now sign in.
              </div>
              <Button className="w-full" onClick={() => navigate(`/login?email=${encodeURIComponent(email)}`)}>
                Go to Sign In
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Input label="Email" type="email" value={email} disabled readOnly />
              <Input
                label="New Password"
                type="password"
                autoComplete="new-password"
                error={errors.password?.message}
                {...register('password')}
              />
              <Input
                label="Confirm Password"
                type="password"
                autoComplete="new-password"
                error={errors.confirmPassword?.message}
                {...register('confirmPassword')}
              />
              <Button type="submit" className="w-full" loading={isSubmitting} disabled={!hasValidParams}>
                Set Password
              </Button>
              <p className="text-center text-sm text-purple-300/40">
                Already activated?{' '}
                <Link to={email ? `/login?email=${encodeURIComponent(email)}` : '/login'} className="font-medium text-purple-400 hover:text-primary-500">
                  Sign in
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}