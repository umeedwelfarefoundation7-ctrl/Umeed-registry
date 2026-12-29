"use client";
import React from "react";
import { formatPKR } from "@/lib/financeService";

interface FinanceMetricCardProps {
  title: string;
  value: number | string | undefined | null;
  subtitle?: string;
  icon: React.ReactNode;
  iconBgColor?: string;
  isCurrency?: boolean;
  valueColor?: string;
  onClick?: () => void;
  className?: string;
}

const FinanceMetricCard = React.memo(function FinanceMetricCard({
  title,
  value,
  subtitle,
  icon,
  iconBgColor = "bg-[#EAAA00]/10 text-[#EAAA00]",
  isCurrency = true,
  valueColor = "text-[#3A0F34] dark:text-[#f6f1f7]",
  onClick,
  className = "",
}: FinanceMetricCardProps) {
  const displayVal =
    value === undefined || value === null
      ? "-"
      : typeof value === "number" && isCurrency
        ? formatPKR(value)
        : String(value);

  return (
    <div
      onClick={onClick}
      className={`neu-card p-4 relative overflow-hidden transition-all duration-200 ${
        onClick ? "neu-card-hover cursor-pointer" : ""
      } ${className}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {title}
        </span>
        <div className={`p-2 rounded-xl ${iconBgColor}`}>{icon}</div>
      </div>

      <div className="mt-2">
        <h3 className={`text-xl font-extrabold tracking-tight ${valueColor}`}>
          {displayVal}
        </h3>
        {subtitle && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
});

export default FinanceMetricCard;

