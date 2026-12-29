"use client";
import React from "react";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";

/** Consistent loading spinner state for finance modules and lazy tabs. */
export const LoadingState = React.memo(function LoadingState({
  message = "Loading finance data...",
}: {
  message?: string;
}) {
  return (
    <div className="neu-card p-8 flex flex-col items-center justify-center gap-2 text-slate-500">
      <Loader2 size={20} className="animate-spin text-[#EAAA00]" />
      <span className="text-xs font-medium">{message}</span>
    </div>
  );
});

/** Consistent empty table/section state. */
export const EmptyState = React.memo(function EmptyState({
  title = "No records found",
  description = "Try adjusting your filters or create a new entry.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="py-10 px-4 flex flex-col items-center justify-center text-center gap-1.5 text-slate-400">
      <Inbox size={24} className="text-slate-400/80" />
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-300">{title}</p>
      <p className="text-[11px] text-slate-400">{description}</p>
    </div>
  );
});

/** Consistent error banner with optional retry callback. */
export const ErrorState = React.memo(function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="neu-card p-5 flex items-center justify-between gap-3 border border-rose-500/30">
      <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
        <AlertTriangle size={18} />
        <span className="text-xs font-medium">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="neu-btn px-3 py-1.5 rounded-lg text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
});
