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
import { Upload } from 'lucide-react';

const schema = z.object({
  companyName: z.string().optional(),
  primaryColor: z.string().optional(),
  secondaryColor: z.string().optional(),
  emailFooter: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function BrandingPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const { data: tenant, isLoading } = useQuery({
    queryKey: ['tenant', 'current'],
    queryFn: tenantsApi.getCurrent,
  });

  const branding = tenant?.branding;

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (branding) {
      reset({
        companyName: branding.companyName || '',
        primaryColor: branding.primaryColor || '#2563EB',
        secondaryColor: branding.secondaryColor || '#1E40AF',
        emailFooter: branding.emailFooter || '',
      });
      if (branding.logoUrl) setLogoPreview(branding.logoUrl);
    }
  }, [branding, reset]);

  const updateMutation = useMutation({
    mutationFn: (d: FormData) => tenantsApi.updateBranding(d),
    onSuccess: () => {
      toast('Branding updated', 'success');
      queryClient.invalidateQueries({ queryKey: ['tenant', 'current'] });
    },
    onError: () => toast('Failed to update branding', 'error'),
  });

  if (isLoading) return <PageSpinner />;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Branding</h1>
      <Card>
        <form onSubmit={handleSubmit((d) => updateMutation.mutate(d))} className="space-y-6">
          {/* Logo upload placeholder */}
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Logo</label>
            <div className="flex items-center gap-4">
              {logoPreview ? (
                <img src={logoPreview} alt="Logo" className="h-16 w-16 rounded-lg object-contain border border-gray-200" />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50">
                  <Upload className="h-6 w-6 text-gray-400" />
                </div>
              )}
              <label className="cursor-pointer rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50">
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
          </div>

          <Input label="Company Name" error={errors.companyName?.message} {...register('companyName')} />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Primary Color</label>
              <div className="flex items-center gap-2">
                <input type="color" className="h-10 w-10 cursor-pointer rounded border border-gray-300" {...register('primaryColor')} />
                <Input className="flex-1" {...register('primaryColor')} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Secondary Color</label>
              <div className="flex items-center gap-2">
                <input type="color" className="h-10 w-10 cursor-pointer rounded border border-gray-300" {...register('secondaryColor')} />
                <Input className="flex-1" {...register('secondaryColor')} />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Email Footer</label>
            <textarea
              className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              rows={3}
              {...register('emailFooter')}
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={updateMutation.isPending}>Save Branding</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
