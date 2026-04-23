import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tenantsApi } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Upload, Building2 } from 'lucide-react';

const schema = z.object({
  brandName: z.string().optional(),
  companyName: z.string().optional(),
  primaryColor: z.string().optional(),
  secondaryColor: z.string().optional(),
  accentColor: z.string().optional(),
  emailHeader: z.string().optional(),
  emailBannerUrl: z.string().optional(),
  emailFooter: z.string().optional(),
  portalTitle: z.string().optional(),
  portalSubtitle: z.string().optional(),
  customCss: z.string().optional(),
  logoUrl: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function BrandingPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isOnboarding = searchParams.get('onboarding') === '1';
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const { data: tenant, isLoading } = useQuery({
    queryKey: ['tenant', 'current'],
    queryFn: tenantsApi.getCurrent,
  });

  const branding = tenant?.branding;

  // Use stricter schema during onboarding — brand, company, portal title required
  const onboardingSchema = schema.extend({
    brandName: z.string().min(1, 'Brand name is required'),
    companyName: z.string().min(1, 'Company name is required'),
    portalTitle: z.string().min(1, 'Portal title is required'),
  });
  const activeSchema = isOnboarding ? onboardingSchema : schema;

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(activeSchema),
  });

  useEffect(() => {
    if (branding) {
      reset({
        brandName: branding.brandName || '',
        companyName: branding.companyName || '',
        primaryColor: branding.primaryColor || '#2563EB',
        secondaryColor: branding.secondaryColor || '#1E40AF',
        accentColor: branding.accentColor || '#0F172A',
        emailHeader: branding.emailHeader || '',
        emailBannerUrl: branding.emailBannerUrl || '',
        emailFooter: branding.emailFooter || '',
        portalTitle: branding.portalTitle || '',
        portalSubtitle: branding.portalSubtitle || '',
        customCss: branding.customCss || '',
        logoUrl: branding.logoUrl || '',
      });
      if (branding.logoUrl) setLogoPreview(branding.logoUrl);
    }
  }, [branding, reset]);

  const updateMutation = useMutation({
    mutationFn: (d: FormData) => tenantsApi.updateBranding(d),
    onSuccess: () => {
      toast(isOnboarding ? 'Welcome! Your organization is set up.' : 'Branding updated', 'success');
      queryClient.invalidateQueries({ queryKey: ['tenant', 'current'] });
      if (isOnboarding) {
        navigate('/', { replace: true });
      }
    },
    onError: () => toast('Failed to update branding', 'error'),
  });

  if (isLoading) return <PageSpinner />;

  return (
    <div className="mx-auto max-w-2xl">
      {isOnboarding && (
        <div className="mb-6 rounded-lg border border-blue-200 bg-blue-500/10 p-4">
          <div className="flex items-center gap-3">
            <Building2 className="h-6 w-6 text-blue-400" />
            <div>
              <h2 className="text-lg font-semibold text-blue-900">Welcome! Set up your organization</h2>
              <p className="text-sm text-blue-400">
                Please provide the required details below to get started. 
                <strong>Brand Name</strong>, <strong>Company Name</strong>, and <strong>Portal Title</strong> are required.
              </p>
            </div>
          </div>
        </div>
      )}
      <h1 className="mb-6 text-2xl font-bold text-white">
        {isOnboarding ? 'Organization Setup' : 'Branding'}
      </h1>
      <Card>
        <form onSubmit={handleSubmit((d) => updateMutation.mutate(d))} className="space-y-6">
          <div>
            <label className="mb-1 block text-sm font-medium text-purple-200">Logo</label>
            <div className="flex items-center gap-4">
              {logoPreview ? (
                <img src={logoPreview} alt="Logo" className="h-16 w-16 rounded-lg object-contain border border-purple-500/10" />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-purple-500/20 bg-[#13112a]">
                  <Upload className="h-6 w-6 text-purple-300/40" />
                </div>
              )}
              <label className="cursor-pointer rounded-lg border border-purple-500/20 px-4 py-2 text-sm text-purple-300/50 hover:bg-[#13112a]">
                Upload Logo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setLogoPreview(URL.createObjectURL(f));
                  }}
                />
              </label>
            </div>
            <p className="mt-2 text-xs text-purple-300/40">Phase one stores hosted asset URLs. Image uploads still preview locally until asset-backed uploads are added.</p>
          </div>

          <Input label="Hosted Logo URL" error={errors.logoUrl?.message} {...register('logoUrl')} />
          <Input label="Brand Name" error={errors.brandName?.message} {...register('brandName')} />
          <Input label="Company Name" error={errors.companyName?.message} {...register('companyName')} />
          <Input label="Portal Title" error={errors.portalTitle?.message} {...register('portalTitle')} />

          <div>
            <label className="mb-1 block text-sm font-medium text-purple-200">Portal Subtitle</label>
            <textarea
              className="block w-full rounded-lg border border-purple-500/20 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-purple-500/500"
              rows={3}
              {...register('portalSubtitle')}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-purple-200">Primary Color</label>
              <div className="flex items-center gap-2">
                <input type="color" className="h-10 w-10 cursor-pointer rounded border border-purple-500/20" {...register('primaryColor')} />
                <Input className="flex-1" {...register('primaryColor')} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-purple-200">Secondary Color</label>
              <div className="flex items-center gap-2">
                <input type="color" className="h-10 w-10 cursor-pointer rounded border border-purple-500/20" {...register('secondaryColor')} />
                <Input className="flex-1" {...register('secondaryColor')} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-purple-200">Accent Color</label>
              <div className="flex items-center gap-2">
                <input type="color" className="h-10 w-10 cursor-pointer rounded border border-purple-500/20" {...register('accentColor')} />
                <Input className="flex-1" {...register('accentColor')} />
              </div>
            </div>
          </div>

          <Input label="Email Banner URL" error={errors.emailBannerUrl?.message} {...register('emailBannerUrl')} />
          <Input label="Email Header" error={errors.emailHeader?.message} {...register('emailHeader')} />

          <div>
            <label className="mb-1 block text-sm font-medium text-purple-200">Email Footer</label>
            <textarea
              className="block w-full rounded-lg border border-purple-500/20 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-purple-500/500"
              rows={3}
              {...register('emailFooter')}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-purple-200">Custom CSS</label>
            <textarea
              className="block w-full rounded-lg border border-purple-500/20 px-3 py-2 font-mono text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-purple-500/500"
              rows={6}
              {...register('customCss')}
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={updateMutation.isPending}>
              {isOnboarding ? 'Save & Continue to Dashboard' : 'Save Branding'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
