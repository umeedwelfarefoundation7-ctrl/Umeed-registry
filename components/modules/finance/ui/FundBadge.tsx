"use client";
import React from "react";
import { Lock, Unlock } from "lucide-react";

interface FundBadgeProps {
  fundName?: string;
  fundType?: string;
  isRestricted?: boolean;
  size?: "sm" | "md";
}

const FundBadge = React.memo(function FundBadge({
  fundName,
  fundType,
  isRestricted = false,
  size = "sm",
}: FundBadgeProps) {
  const isZakat = fundType === "zakat";

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-bold uppercase rounded-lg ${
        size === "sm" ? "text-[9px] px-2 py-0.5" : "text-xs px-2.5 py-1"
      } ${
        isZakat
          ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30"
          : isRestricted
            ? "bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/30"
            : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
      }`}
    >
      {isRestricted ? <Lock size={10} /> : <Unlock size={10} />}
      <span>{fundName || (isRestricted ? "Restricted Fund" : "General Fund")}</span>
    </span>
  );
});

export default FundBadge;

