import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { templatesApi } from '@/lib/api';
import { Table, type TableColumn } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import { Plus, FileText, Search } from 'lucide-react';

export default function TemplateListPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const debouncedSearch = useDebounce(search);
  const { page, limit, sortBy, sortOrder, setPage } = usePagination();

  const { data, isLoading } = useQuery({
    queryKey: ['templates', { page, limit, search: debouncedSearch, status: statusFilter, sortBy, sortOrder }],
    queryFn: () =>
      templatesApi.list({ page, limit, search: debouncedSearch, status: statusFilter || undefined, sortBy, sortOrder }),
  });

  const columns: TableColumn<Record<string, unknown>>[] = [
    { key: 'name', header: 'Name' },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={row.status as string}>{row.status as string}</Badge>,
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (row) => new Date(row.createdAt as string).toLocaleDateString(),
    },
    {
      key: 'updatedAt',
      header: 'Updated',
      render: (row) => new Date(row.updatedAt as string).toLocaleDateString(),
    },
  ];

  if (isLoading) return <PageSpinner />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Templates</h1>
        <Button onClick={() => navigate('/templates/new')}>
          <Plus className="h-4 w-4" /> New Template
        </Button>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search templates…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {data?.data?.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-12 w-12" />}
          title="No templates found"
          description="Create your first template to get started."
          action={<Button onClick={() => navigate('/templates/new')}>Create Template</Button>}
        />
      ) : (
        <Table
          columns={columns}
          data={data?.data ?? []}
          page={page}
          totalPages={data?.meta?.totalPages ?? 1}
          onPageChange={setPage}
          onRowClick={(row) => navigate(`/templates/${row.id}`)}
        />
      )}
    </div>
  );
}
