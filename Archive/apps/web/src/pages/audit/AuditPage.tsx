import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { auditApi } from '@/lib/api';
import { Table, type TableColumn } from '@/components/ui/Table';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import { ClipboardList, Search } from 'lucide-react';

export default function AuditPage() {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const debouncedSearch = useDebounce(search);
  const { page, limit, setPage } = usePagination();

  const { data, isLoading } = useQuery({
    queryKey: ['audit', { page, limit, search: debouncedSearch, action: actionFilter }],
    queryFn: () => auditApi.list({ page, limit, search: debouncedSearch, action: actionFilter || undefined }),
  });

  const columns: TableColumn<Record<string, unknown>>[] = [
    {
      key: 'action',
      header: 'Action',
      render: (row) => <Badge variant="default">{(row.action as string).replace(/_/g, ' ')}</Badge>,
    },
    { key: 'resourceType', header: 'Resource' },
    {
      key: 'userId',
      header: 'User',
      render: (row) => (row.userId as string)?.slice(0, 8) ?? '—',
    },
    {
      key: 'ipAddress',
      header: 'IP',
      render: (row) => (row.ipAddress as string) ?? '—',
    },
    {
      key: 'createdAt',
      header: 'Timestamp',
      render: (row) => new Date(row.createdAt as string).toLocaleString(),
    },
  ];

  if (isLoading) return <PageSpinner />;

  const actions = [
    'USER_LOGIN', 'USER_CREATED', 'TEMPLATE_CREATED', 'TEMPLATE_PUBLISHED',
    'ENVELOPE_CREATED', 'ENVELOPE_SENT', 'ENVELOPE_COMPLETED', 'ENVELOPE_VOIDED',
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Audit Log</h1>

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search events…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">All Actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>
          ))}
        </select>
      </div>

      {data?.data?.length === 0 ? (
        <EmptyState icon={<ClipboardList className="h-12 w-12" />} title="No audit events found" />
      ) : (
        <Table
          columns={columns}
          data={data?.data ?? []}
          page={page}
          totalPages={data?.meta?.totalPages ?? 1}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
