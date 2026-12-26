"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./Button";

export type SortDirection = "asc" | "desc";

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  sortable?: boolean;
  align?: "left" | "center" | "right";
  className?: string;
  headerClassName?: string;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  empty: ReactNode;
  ariaLabel: string;
  loading?: boolean;
  sort?: { key: string; direction: SortDirection } | null;
  onSortChange?: (sort: { key: string; direction: SortDirection } | null) => void;
  selectedIds?: ReadonlySet<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  onRowClick?: (row: T) => void;
  getRowClassName?: (row: T) => string | undefined;
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  pageSizeOptions?: readonly number[];
  onPageSizeChange?: (pageSize: number) => void;
  className?: string;
}

function nextDirection(
  current: { key: string; direction: SortDirection } | null | undefined,
  key: string,
): SortDirection {
  if (!current || current.key !== key) return "desc";
  return current.direction === "desc" ? "asc" : "desc";
}

export function DataTable<T>({
  columns,
  rows,
  getRowId,
  empty,
  ariaLabel,
  loading = false,
  sort,
  onSortChange,
  selectedIds,
  onSelectionChange,
  onRowClick,
  getRowClassName,
  page = 1,
  pageSize,
  total,
  onPageChange,
  pageSizeOptions,
  onPageSizeChange,
  className,
}: DataTableProps<T>) {
  const selectable = Boolean(onSelectionChange);
  const selected = selectedIds ?? new Set<string>();
  const rowIds = rows.map(getRowId);
  const allSelected = rowIds.length > 0 && rowIds.every((id) => selected.has(id));
  const someSelected = !allSelected && rowIds.some((id) => selected.has(id));
  const totalPages =
    pageSize && total !== undefined ? Math.max(1, Math.ceil(total / pageSize)) : 1;
  const rangeStart =
    pageSize && total ? Math.min(total, (page - 1) * pageSize + 1) : 0;
  const rangeEnd =
    pageSize && total ? Math.min(total, page * pageSize) : 0;

  function toggleAll() {
    if (!onSelectionChange) return;
    const next = new Set(selected);
    if (allSelected) {
      rowIds.forEach((id) => next.delete(id));
    } else {
      rowIds.forEach((id) => next.add(id));
    }
    onSelectionChange(next);
  }

  function toggleRow(id: string) {
    if (!onSelectionChange) return;
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  }

  return (
    <div className={className}>
      <div className="table-wrap">
        <table className="data-table" aria-label={ariaLabel} aria-busy={loading || undefined}>
          <thead>
            <tr>
              {selectable ? (
                <th scope="col" className="table-check">
                  <input
                    type="checkbox"
                    className="checkbox"
                    aria-label={allSelected ? "Clear all rows" : "Select all rows"}
                    checked={allSelected}
                    ref={(element) => {
                      if (element) element.indeterminate = someSelected;
                    }}
                    onChange={toggleAll}
                  />
                </th>
              ) : null}
              {columns.map((column) => {
                const active = sort?.key === column.key;
                const align = column.align ?? "left";
                return (
                  <th
                    key={column.key}
                    scope="col"
                    data-align={align}
                    className={column.headerClassName}
                  >
                    {column.sortable && onSortChange ? (
                      <button
                        type="button"
                        className="table-sort"
                        data-active={active ? "true" : "false"}
                        onClick={() =>
                          onSortChange({ key: column.key, direction: nextDirection(sort, column.key) })
                        }
                      >
                        {column.header}
                        {active ? (
                          sort?.direction === "asc" ? (
                            <ArrowUp size={13} aria-hidden="true" />
                          ) : (
                            <ArrowDown size={13} aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown size={13} aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  className="table-empty"
                  colSpan={columns.length + (selectable ? 1 : 0)}
                >
                  {empty}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const id = getRowId(row);
                const checked = selected.has(id);
                return (
                  <tr
                    key={id}
                    className={getRowClassName?.(row)}
                    data-clickable={onRowClick ? "true" : "false"}
                    onClick={
                      onRowClick
                        ? (event) => {
                            const target = event.target as HTMLElement;
                            if (target.closest("button, a, input, select, textarea, label")) return;
                            onRowClick(row);
                          }
                        : undefined
                    }
                  >
                    {selectable ? (
                      <td className="table-check">
                        <input
                          type="checkbox"
                          className="checkbox"
                          aria-label={`Select row ${id}`}
                          checked={checked}
                          onChange={() => toggleRow(id)}
                        />
                      </td>
                    ) : null}
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        data-align={column.align ?? "left"}
                        className={cn(column.className)}
                      >
                        {column.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pageSize && total !== undefined && onPageChange ? (
        <div className="table-footer">
          <span className="tabular">
            {total === 0
              ? "No rows"
              : `Showing ${rangeStart}–${rangeEnd} of ${total} ${total === 1 ? "row" : "rows"}`}
          </span>
          <div className="table-pagination">
            {pageSizeOptions && onPageSizeChange ? (
              <label className="table-page-size">
                <span>Rows per page</span>
                <span className="select-wrap">
                  <select
                    className="input table-page-select"
                    value={pageSize}
                    disabled={loading}
                    aria-label="Rows per page"
                    onChange={(event) =>
                      onPageSizeChange(Number(event.target.value))
                    }
                  >
                    {pageSizeOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={13}
                    strokeWidth={2}
                    className="select-chevron"
                    aria-hidden="true"
                  />
                </span>
              </label>
            ) : null}
            <span className="tabular table-page-status">
              Page {page} of {totalPages}
            </span>
            <IconButton
              label="Previous page"
              icon={<ChevronLeft size={16} aria-hidden="true" />}
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => onPageChange(page - 1)}
            />
            <IconButton
              label="Next page"
              icon={<ChevronRight size={16} aria-hidden="true" />}
              size="sm"
              disabled={page >= totalPages || loading}
              onClick={() => onPageChange(page + 1)}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
