"use client";
import React from "react";
import { VoucherStatus, BillStatus } from "@/types/finance";

interface StatusBadgeProps {
  status: VoucherStatus | BillStatus | string;
  size?: "sm" | "md";
}

const VoucherStatusBadge = React.memo(function VoucherStatusBadge({
  status,
  size = "sm",
}: StatusBadgeProps) {
  const norm = status.toLowerCase();

  let colorCls = "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300";

  if (norm === "posted" || norm === "paid" || norm === "received") {
    colorCls = "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30";
  } else if (norm === "reversed" || norm === "cancelled" || norm === "rejected") {
    colorCls = "bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30";
  } else if (norm === "partially_paid" || norm === "pending" || norm === "pending_approval") {
    colorCls = "bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30";
  } else if (norm === "approved") {
    colorCls = "bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/30";
  }

  const text = norm.replace(/_/g, " ");

  return (
    <span
      className={`inline-flex items-center gap-1 font-bold uppercase rounded-lg tracking-wider ${
        size === "sm" ? "text-[9px] px-2 py-0.5" : "text-xs px-2.5 py-1"
      } ${colorCls}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
      {text}
    </span>
  );
});

export default VoucherStatusBadge;

