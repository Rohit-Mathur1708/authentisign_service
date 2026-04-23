import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { templatesApi, documentAssetsApi } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { useState } from 'react';
import { Upload } from 'lucide-react';

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function TemplateCreatePage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const createMutation = useMutation({
    mutationFn: async (data: FormData) => {
      if (!file) throw new Error('PDF is required');
      const asset = await documentAssetsApi.upload(file);
      return templatesApi.create({
        name: data.name,
        description: data.description,
        documentAssetId: asset.id,
      });
    },
    onSuccess: (template) => {
      toast('Template created', 'success');
      navigate(`/templates/${template.id}/edit`);
    },
    onError: () => toast('Failed to create template', 'error'),
  });

  const onSubmit = (data: FormData) => {
    if (!file) {
      setFileError('Please select a PDF file');
      return;
    }
    setFileError('');
    createMutation.mutate(data);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      if (f.type !== 'application/pdf') {
        setFileError('Only PDF files are allowed');
        return;
      }
      if (f.size > 25 * 1024 * 1024) {
        setFileError('File must be under 25MB');
        return;
      }
      setFile(f);
      setFileError('');
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Create Template</h1>
      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <Input label="Template Name" error={errors.name?.message} {...register('name')} />
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Description</label>
            <textarea
              className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              rows={3}
              {...register('description')}
            />
          </div>

          {/* File upload */}
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">PDF Document</label>
            <div className="flex items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-6 py-8 text-center hover:border-primary-400">
                <Upload className="h-6 w-6 text-gray-400" />
                <span className="text-sm text-gray-500">
                  {file ? file.name : 'Click to upload PDF'}
                </span>
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>
            </div>
            {fileError && <p className="mt-1 text-sm text-red-600">{fileError}</p>}
          </div>

          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => navigate('/templates')}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Create & Open Builder
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
