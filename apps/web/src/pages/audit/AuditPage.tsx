import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { auditApi } from "@/lib/api";
import { Table, type TableColumn } from "@/components/ui/Table";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSpinner } from "@/components/ui/Spinner";
import { useDebounce } from "@/hooks/useDebounce";
import { usePagination } from "@/hooks/usePagination";
import { ClipboardList, Search, Filter } from "lucide-react";

export default function AuditPage() {
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const debouncedSearch = useDebounce(search);
  const { page, limit, setPage } = usePagination();

  const { data, isLoading } = useQuery({
    queryKey: [
      "audit",
      { page, limit, search: debouncedSearch, action: actionFilter },
    ],
    queryFn: () =>
      auditApi.list({
        page,
        limit,
        search: debouncedSearch,
        action: actionFilter || undefined,
      }),
  });

  const columns: TableColumn<Record<string, unknown>>[] = [
    {
      key: "action",
      header: "Action",
      render: (row) => (
        <Badge variant="default">
          {(row.action as string).replace(/_/g, " ")}
        </Badge>
      ),
    },
    { key: "resourceType", header: "Resource" },
    {
      key: "userId",
      header: "User",
      render: (row) => (row.userId as string)?.slice(0, 8) ?? "—",
    },
    {
      key: "ipAddress",
      header: "IP",
      render: (row) => (row.ipAddress as string) ?? "—",
    },
    {
      key: "createdAt",
      header: "Timestamp",
      render: (row) => new Date(row.createdAt as string).toLocaleString(),
    },
  ];

  if (isLoading) return <PageSpinner />;

  const actions = [
    "USER_LOGIN",
    "USER_CREATED",
    "TEMPLATE_CREATED",
    "TEMPLATE_PUBLISHED",
    "ENVELOPE_CREATED",
    "ENVELOPE_SENT",
    "ENVELOPE_COMPLETED",
    "ENVELOPE_VOIDED",
  ];
  const actionOptions = [
    { value: "", label: "All Actions" },
    ...actions.map((action) => ({
      value: action,
      label: action.replace(/_/g, " "),
    })),
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-white">Audit Log</h1>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-purple-300/40" />
          <Input
            placeholder="Search events…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <Filter className="h-4 w-4 text-purple-300/20" />
          <Select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            options={actionOptions}
            containerClassName="w-auto"
            className="min-w-[170px]"
          />
        </div>
      </div>

      {data?.data?.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-12 w-12" />}
          title="No audit events found"
        />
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
