import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { templatesApi } from "@/lib/api";
import { Table, type TableColumn } from "@/components/ui/Table";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageSpinner } from "@/components/ui/Spinner";
import { useDebounce } from "@/hooks/useDebounce";
import { usePagination } from "@/hooks/usePagination";
import { Plus, FileText, Search, LayoutGrid, List, Filter } from "lucide-react";

export default function TemplateListPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const debouncedSearch = useDebounce(search);
  const { page, limit, sortBy, sortOrder, setPage } = usePagination();
  const statusOptions = [
    { value: "", label: "All Statuses" },
    { value: "DRAFT", label: "Draft" },
    { value: "PUBLISHED", label: "Published" },
    { value: "ARCHIVED", label: "Archived" },
  ];

  const { data, isLoading } = useQuery({
    queryKey: [
      "templates",
      {
        page,
        limit,
        search: debouncedSearch,
        status: statusFilter,
        sortBy,
        sortOrder,
      },
    ],
    queryFn: () =>
      templatesApi.list({
        page,
        limit,
        search: debouncedSearch,
        status: statusFilter || undefined,
        sortBy,
        sortOrder,
      }),
  });

  const columns: TableColumn<Record<string, unknown>>[] = [
    {
      key: "name",
      header: "Name",
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-purple-500/10">
            <FileText className="h-4 w-4 text-purple-400" />
          </div>
          <div>
            <p className="font-medium text-white">{String(row.name)}</p>
            {row.description ? (
              <p className="text-xs text-purple-300/30 truncate max-w-[300px]">
                {String(row.description)}
              </p>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge variant={row.status as string}>{row.status as string}</Badge>
      ),
    },
    {
      key: "createdAt",
      header: "Created",
      render: (row) => (
        <span className="text-sm text-purple-300/50">
          {new Date(row.createdAt as string).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </span>
      ),
    },
    {
      key: "updatedAt",
      header: "Last Modified",
      render: (row) => (
        <span className="text-sm text-purple-300/50">
          {new Date(row.updatedAt as string).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </span>
      ),
    },
  ];

  if (isLoading) return <PageSpinner />;

  const templates = data?.data ?? [];
  const totalCount = data?.meta?.total ?? 0;

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Templates
          </h1>
          <p className="mt-1 text-sm text-purple-300/30">
            {totalCount > 0
              ? `${totalCount} template${totalCount !== 1 ? "s" : ""}`
              : "Manage your document templates"}
          </p>
        </div>
        <Button onClick={() => navigate("/templates/new")}>
          <Plus className="h-4 w-4" /> New Template
        </Button>
      </div>

      {/* Filters Bar */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-purple-300/30" />
          <Input
            placeholder="Search templates..."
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
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={statusOptions}
            containerClassName="w-auto"
            className="min-w-[150px]"
          />
        </div>
        <div className="ml-auto flex rounded-lg border border-purple-500/10 p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`rounded-md p-1.5 transition-colors ${viewMode === "table" ? "bg-purple-500/15 text-purple-300" : "text-purple-300/25 hover:text-purple-300/50"}`}
            title="Table view"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`rounded-md p-1.5 transition-colors ${viewMode === "grid" ? "bg-purple-500/15 text-purple-300" : "text-purple-300/25 hover:text-purple-300/50"}`}
            title="Grid view"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>
      </div>

      {templates.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-12 w-12" />}
          title="No templates found"
          description={
            search || statusFilter
              ? "Try adjusting your filters."
              : "Create your first template to get started with document signing."
          }
          action={
            !search && !statusFilter ? (
              <Button onClick={() => navigate("/templates/new")}>
                Create Template
              </Button>
            ) : undefined
          }
        />
      ) : viewMode === "grid" ? (
        /* Grid View */
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((tmpl: any) => (
            <button
              key={tmpl.id}
              type="button"
              onClick={() => navigate(`/templates/${tmpl.id}`)}
              className="group flex flex-col items-start rounded-2xl border border-purple-500/10 bg-[#0f0e22] p-5 text-left transition-all hover:border-purple-500/20 hover:shadow-lg hover:shadow-purple-500/5"
            >
              <div className="flex w-full items-start justify-between gap-3 mb-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/10 transition-colors group-hover:bg-purple-500/15">
                  <FileText className="h-5 w-5 text-purple-400" />
                </div>
                <Badge variant={tmpl.status}>{tmpl.status}</Badge>
              </div>
              <h3 className="text-sm font-semibold text-white line-clamp-1 group-hover:text-purple-200 transition-colors">
                {tmpl.name}
              </h3>
              {tmpl.description && (
                <p className="mt-1 text-xs text-purple-300/30 line-clamp-2">
                  {tmpl.description}
                </p>
              )}
              <div className="mt-auto pt-4 w-full flex items-center justify-between text-[11px] text-purple-300/25">
                <span>
                  Created{" "}
                  {new Date(tmpl.createdAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
                <span>
                  Modified{" "}
                  {new Date(tmpl.updatedAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        /* Table View */
        <Table
          columns={columns}
          data={templates}
          page={page}
          totalPages={data?.meta?.totalPages ?? 1}
          onPageChange={setPage}
          onRowClick={(row) => navigate(`/templates/${row.id}`)}
        />
      )}
    </div>
  );
}
