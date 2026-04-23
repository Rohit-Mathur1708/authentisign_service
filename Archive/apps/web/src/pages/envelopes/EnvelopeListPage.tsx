import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { envelopesApi } from '@/lib/api';
import { Table, type TableColumn } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import { Plus, Mail, Search } from 'lucide-react';

export default function EnvelopeListPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const debouncedSearch = useDebounce(search);
  const { page, limit, sortBy, sortOrder, setPage } = usePagination();

  const { data, isLoading } = useQuery({
    queryKey: ['envelopes', { page, limit, search: debouncedSearch, status: statusFilter, sortBy, sortOrder }],
    queryFn: () =>
      envelopesApi.list({ page, limit, search: debouncedSearch, status: statusFilter || undefined, sortBy, sortOrder }),
  });

  const columns: TableColumn<Record<string, unknown>>[] = [
    { key: 'subject', header: 'Subject' },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={row.status as string}>{row.status as string}</Badge>,
    },
    {
      key: 'recipients',
      header: 'Recipients',
      render: (row) => {
        const recipients = row.recipients as Record<string, unknown>[] | undefined;
        return <span>{recipients?.length ?? 0}</span>;
      },
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (row) => new Date(row.createdAt as string).toLocaleDateString(),
    },
  ];

  if (isLoading) return <PageSpinner />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Envelopes</h1>
        <Button onClick={() => navigate('/envelopes/new')}>
          <Plus className="h-4 w-4" /> New Envelope
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search envelopes…"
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
          <option value="SENT">Sent</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="COMPLETED">Completed</option>
          <option value="VOIDED">Voided</option>
          <option value="EXPIRED">Expired</option>
          <option value="DECLINED">Declined</option>
        </select>
      </div>

      {data?.data?.length === 0 ? (
        <EmptyState
          icon={<Mail className="h-12 w-12" />}
          title="No envelopes found"
          description="Send your first envelope to get started."
          action={<Button onClick={() => navigate('/envelopes/new')}>Create Envelope</Button>}
        />
      ) : (
        <Table
          columns={columns}
          data={data?.data ?? []}
          page={page}
          totalPages={data?.meta?.totalPages ?? 1}
          onPageChange={setPage}
          onRowClick={(row) => navigate(`/envelopes/${row.id}`)}
        />
      )}
    </div>
  );
}
