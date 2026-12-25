/**Page header, data table and shared formatting helpers.*/

import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { EmptyState, TableSkeleton } from "@/components/ui/feedback";
import { cn } from "@/utils/cn";

export function PageHeader({
  title,
  description,
  actions,
  backTo,
  badge,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  backTo?: { label: string; to: string };
  badge?: ReactNode;
}) {
  return (
    <header className="mb-5 space-y-2">
      {backTo && (
        <Link
          to={backTo.to}
          className="inline-flex min-h-9 items-center gap-1.5 text-label font-semibold text-ink-600 transition-colors hover:text-indigo"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          <span>{backTo.label}</span>
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-balance text-title-sm text-ink md:text-title">{title}</h1>
            {badge}
          </div>
          {description && (
            <p className="mt-1 max-w-[70ch] text-pretty text-base text-ink-600">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

function rowKey<T extends object>(row: T, index: number): string {
  return "id" in row && typeof row.id === "string" ? row.id : String(index);
}

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  numeric?: boolean;
  /**Hidden in the stacked mobile card view; the desktop table still shows it.*/
  hideOnMobile?: boolean;
}

export function DataTable<T extends object>({
  columns,
  rows,
  empty,
  rowClassName,
  bare = false,
  loading = false,
  stickyHeader = false,
  caption,
}: {
  columns: Column<T>[];
  rows: T[];
  empty?: ReactNode;
  rowClassName?: (row: T) => string;
  /**Embedded inside a Card: no second frame around the table.*/
  bare?: boolean;
  /**Reserves the table shape while the first page loads.*/
  loading?: boolean;
  stickyHeader?: boolean;
  /**Screen-reader description of the table's content.*/
  caption?: string;
}) {
  if (loading) return <TableSkeleton columns={columns.length} />;
  if (!rows.length)
    return (
      <>
        {empty ?? (
          <EmptyState
            bare
            title="Ma’lumot yo‘q"
            description="Hozircha ko‘rsatish uchun yozuv yo‘q. Filtrni o‘zgartirib ko‘ring yoki yangi yozuv qo‘shing."
          />
        )}
      </>
    );
  return (
    <div className={cn(!bare && "rounded-table overflow-hidden border border-fog bg-card")}>
      {/* relative: absolutely positioned descendants (e.g. sr-only spans inside
          cells) must be contained by the scroll box, not the viewport, or a wide
          table adds horizontal page scroll. */}
      <div className="relative hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-base">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className={cn("bg-ice", stickyHeader && "sticky top-0 z-10")}>
            <tr className="border-b border-fog">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    "whitespace-nowrap px-4 py-3 text-left text-label font-semibold text-ink-600",
                    column.numeric && "text-right tabular-nums",
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={rowKey(row, index)}
                className={cn(
                  "h-[52px] border-b border-fog transition-colors last:border-0 hover:bg-ice",
                  rowClassName?.(row),
                )}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "px-4 py-2 text-ink",
                      column.numeric && "text-right tabular-nums",
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="divide-y divide-line md:hidden">
        {rows.map((row, index) => (
          <div key={rowKey(row, index)} className={cn("space-y-2.5 p-4", rowClassName?.(row))}>
            {columns
              .filter((column) => !column.hideOnMobile)
              .map((column) =>
                column.key === "actions" ? (
                  <div
                    key={column.key}
                    className="flex flex-wrap items-center justify-end gap-2 border-t border-fog/70 pt-2.5"
                  >
                    {column.cell(row)}
                  </div>
                ) : (
                  <div key={column.key} className="flex items-start justify-between gap-3">
                    <span className="shrink-0 text-label text-ink-600">{column.header}</span>
                    <span
                      className={cn(
                        "min-w-0 break-words text-right text-base text-ink",
                        column.numeric && "font-mono text-label",
                      )}
                    >
                      {column.cell(row)}
                    </span>
                  </div>
                ),
              )}
          </div>
        ))}
      </div>
    </div>
  );
}
