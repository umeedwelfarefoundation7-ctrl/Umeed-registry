"use client";
import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
}

/** Shared pagination footer for finance tables. */
const PaginationBar = React.memo(function PaginationBar({
  page,
  pageSize,
  totalItems,
  onPageChange,
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-3 border-t border-white/40 dark:border-[#38163f]/60 text-xs text-slate-500">
      <span>
        Showing <strong>{start}</strong>–<strong>{end}</strong> of <strong>{totalItems}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="neu-btn px-2.5 py-1 rounded-lg disabled:opacity-40 cursor-pointer flex items-center gap-1"
        >
          <ChevronLeft size={13} />
          Prev
        </button>
        <span className="px-2 font-semibold text-[#3A0F34] dark:text-[#f6f1f7]">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          className="neu-btn px-2.5 py-1 rounded-lg disabled:opacity-40 cursor-pointer flex items-center gap-1"
        >
          Next
          <ChevronRight size={13} />
        </button>
      </div>
    </div>
  );
});

export default PaginationBar;
