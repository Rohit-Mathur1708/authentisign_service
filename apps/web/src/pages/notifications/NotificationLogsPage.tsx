import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { notificationsApi } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { PageSpinner } from '@/components/ui/Spinner';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import { Search, Bell } from 'lucide-react';

export default function NotificationLogsPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const { page, limit, setPage } = usePagination();

  const logsQuery = useQuery({
    queryKey: ['notifications', 'logs', { page, limit, search: debouncedSearch }],
    queryFn: () => notificationsApi.logs({ page, limit }),
  });

  if (logsQuery.isLoading) {
    return <PageSpinner />;
  }

  const rows = ((logsQuery.data?.data as Array<Record<string, unknown>>) ?? []).filter((row) => {
    if (!debouncedSearch) {
      return true;
    }

    const haystack = [
      String(row.recipientEmail ?? ''),
      String(row.subject ?? ''),
      String(row.type ?? ''),
      String(row.status ?? ''),
    ].join(' ').toLowerCase();

    return haystack.includes(debouncedSearch.toLowerCase());
  });

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Notifications</h1>
          <p className="mt-1 text-sm text-purple-300/40">Delivery diagnostics for SendGrid-backed emails</p>
        </div>
      </div>

      <div className="mb-4">
        <div className="relative w-80 max-w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-purple-300/40" />
          <Input
            placeholder="Search recipient, subject, type..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-purple-500/10 bg-[#0f0e22] p-10 text-center">
          <Bell className="mx-auto mb-3 h-10 w-10 text-gray-300" />
          <p className="text-sm text-purple-300/40">No notification logs found.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-purple-500/10 bg-[#0f0e22]">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-purple-500/10">
              <thead className="bg-[#13112a]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-purple-300/40">Recipient</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-purple-300/40">Type</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-purple-300/40">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-purple-300/40">Provider</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-purple-300/40">Subject</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-purple-300/40">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-500/10 bg-[#0f0e22]">
                {rows.map((row) => {
                  const metadata = (row.metadata as Record<string, unknown> | null) ?? {};
                  return (
                    <tr key={String(row.id)} className="align-top">
                      <td className="px-4 py-3 text-sm text-purple-200">{String(row.recipientEmail ?? '-')}</td>
                      <td className="px-4 py-3 text-sm text-purple-200">{String(row.type ?? '-')}</td>
                      <td className="px-4 py-3 text-sm text-purple-200">
                        <Badge variant={String((row.status as string)?.toUpperCase?.() || row.status || 'default')}>
                          {String(row.status ?? '-')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-purple-200">
                        <div>{String(metadata.provider ?? 'sendgrid')}</div>
                        <div className="text-xs text-purple-300/40">msg: {String(metadata.providerMessageId ?? '-')}</div>
                        <div className="text-xs text-purple-300/40">code: {String(metadata.providerStatusCode ?? '-')}</div>
                      </td>
                      <td className="px-4 py-3 text-sm text-purple-200">
                        <div>{String(row.subject ?? '-')}</div>
                        {row.failReason ? <div className="mt-1 text-xs text-red-400">{String(row.failReason)}</div> : null}
                      </td>
                      <td className="px-4 py-3 text-sm text-purple-200">{new Date(String(row.createdAt)).toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-purple-500/10 px-4 py-3 text-xs text-purple-300/40">
            Showing {rows.length} of {Number(logsQuery.data?.meta?.total ?? rows.length)} notifications
          </div>
        </div>
      )}
    </div>
  );
}