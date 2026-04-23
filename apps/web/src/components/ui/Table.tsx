import React from 'react';
import { cn } from '@/lib/cn';
import { Pagination } from './Pagination';

export interface TableColumn<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
}

interface TableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  keyField?: string;
  className?: string;
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  onRowClick?: (row: T) => void;
}

export function Table<T extends Record<string, unknown>>({
  columns,
  data,
  keyField = 'id',
  className,
  page,
  totalPages,
  onPageChange,
  onRowClick,
}: TableProps<T>) {
  return (
    <div className={cn('overflow-hidden rounded-xl border border-purple-500/10', className)}>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-purple-500/10">
          <thead className="bg-[#13112a]">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    'px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-purple-300/50',
                    col.className,
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-purple-500/10 bg-[#0f0e22]">
            {data.map((row, idx) => (
              <tr
                key={(row[keyField] as string) ?? idx}
                className={cn(onRowClick && 'cursor-pointer hover:bg-purple-500/5')}
                onClick={() => onRowClick?.(row)}
              >
                {columns.map((col) => (
                  <td key={col.key} className={cn('whitespace-nowrap px-4 py-3 text-sm text-purple-100', col.className)}>
                    {col.render ? col.render(row) : (row[col.key] as React.ReactNode)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {page !== undefined && totalPages !== undefined && onPageChange && (
        <div className="border-t border-purple-500/10 bg-[#0f0e22] px-4 py-3">
          <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
        </div>
      )}
    </div>
  );
}
