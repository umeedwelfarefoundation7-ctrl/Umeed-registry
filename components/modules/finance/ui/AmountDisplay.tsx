"use client";
import React from "react";
import { formatPKR } from "@/lib/financeService";

interface AmountDisplayProps {
  amount: number | null | undefined;
  tone?: "default" | "income" | "expense";
  className?: string;
}

/** Memoized currency formatter for consistent PKR tabular alignment. */
const AmountDisplay = React.memo(function AmountDisplay({
  amount,
  tone = "default",
  className = "",
}: AmountDisplayProps) {
  const colorCls =
    tone === "income"
      ? "text-emerald-600 dark:text-emerald-400"
      : tone === "expense"
        ? "text-rose-600 dark:text-rose-400"
        : "text-[#3A0F34] dark:text-[#f6f1f7]";

  return (
    <span className={`font-mono font-bold tabular-nums ${colorCls} ${className}`}>
      {formatPKR(amount)}
    </span>
  );
});

export default AmountDisplay;
