"use client";
import React, { useState, useEffect, useMemo } from "react";
import {
  Card,
  Badge,
  btnCls,
  btnSecondary,
  btnGhost,
  inputCls,
  useToast,
} from "@/components/ui";
import {
  FinanceDashboardMetrics,
  FinanceFund,
  ChartOfAccount,
  FinanceDonation,
  FinanceVoucher,
} from "@/types/finance";
import {
  getFinanceDashboardMetrics,
  getFunds,
  getChartOfAccounts,
  formatPKR,
  formatPKRCompact,
} from "@/lib/financeService";
import { generateDonationReceiptPDF, generateVoucherPDF, openPDFInNewTab } from "@/lib/pdfGenerator";
import FinanceMetricCard from "./ui/FinanceMetricCard";
import VoucherStatusBadge from "./ui/VoucherStatusBadge";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Landmark,
  Coins,
  ShieldCheck,
  FileText,
  Clock,
  ArrowRight,
  Filter,
  RefreshCw,
  PlusCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Printer,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

interface FinanceDashboardProps {
  onNavigateTab: (tab: string) => void;
  onOpenDonationModal: () => void;
  onOpenExpenseModal: () => void;
  onOpenContraModal: () => void;
  onOpenBillModal: () => void;
  onViewVoucher: (voucher: FinanceVoucher) => void;
}

export default function FinanceDashboard({
  onNavigateTab,
  onOpenDonationModal,
  onOpenExpenseModal,
  onOpenContraModal,
  onOpenBillModal,
  onViewVoucher,
}: FinanceDashboardProps) {
  const { addToast } = useToast();
  const [metrics, setMetrics] = useState<FinanceDashboardMetrics | null>(null);
  const [funds, setFunds] = useState<FinanceFund[]>([]);
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [dateFrom, setDateFrom] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)
  );
  const [dateTo, setDateTo] = useState(new Date().toISOString().slice(0, 10));
  const [selectedFundId, setSelectedFundId] = useState<string>("all");
  const [selectedAccountId, setSelectedAccountId] = useState<string>("all");

  const loadData = async () => {
    setLoading(true);
    try {
      const [fData, aData, mData] = await Promise.all([
        getFunds(),
        getChartOfAccounts(),
        getFinanceDashboardMetrics(
          dateFrom,
          dateTo,
          selectedFundId === "all" ? null : Number(selectedFundId),
          selectedAccountId === "all" ? null : Number(selectedAccountId)
        ),
      ]);
      setFunds(fData);
      setAccounts(aData);
      setMetrics(mData);
    } catch (err: any) {
      addToast("error", "Finance Load Error", err?.message || "Failed to load dashboard metrics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [dateFrom, dateTo, selectedFundId, selectedAccountId]);

  const handlePrintReceipt = async (donation: FinanceDonation) => {
    try {
      const { doc } = await generateDonationReceiptPDF(donation);
      openPDFInNewTab(doc);
      addToast("success", "Receipt Generated", `Receipt ${donation.receipt_no} opened for printing.`);
    } catch (err: any) {
      addToast("error", "Print Failed", err?.message || "Could not generate receipt PDF.");
    }
  };

  const handlePrintVoucher = async (voucher: FinanceVoucher) => {
    try {
      const { doc } = await generateVoucherPDF(voucher);
      openPDFInNewTab(doc);
      addToast("success", "Voucher Generated", `Voucher ${voucher.voucher_no} opened for printing.`);
    } catch (err: any) {
      addToast("error", "Print Failed", err?.message || "Could not generate voucher PDF.");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ─── Top Filter Bar ─── */}
      <div className="neu-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7] flex items-center gap-1.5">
              <Filter size={14} className="text-[#EAAA00]" />
              Filter By:
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">From:</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="neu-inset px-2.5 py-1.5 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">To:</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="neu-inset px-2.5 py-1.5 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">Fund:</label>
            <select
              value={selectedFundId}
              onChange={(e) => setSelectedFundId(e.target.value)}
              className="neu-inset px-2.5 py-1.5 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="all">All Funds</option>
              {funds.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.fund_name} {f.is_restricted ? "★" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">Account:</label>
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="neu-inset px-2.5 py-1.5 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="all">All Accounts</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.account_code} - {a.account_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            title="Refresh Ledger Calculations"
            className={`${btnGhost} py-1.5 px-3 text-xs`}
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            <span>Recalculate</span>
          </button>
          <button
            onClick={onOpenDonationModal}
            className={`${btnCls} py-1.5 px-3 text-xs`}
          >
            <PlusCircle size={14} />
            <span>Receive Donation</span>
          </button>
        </div>
      </div>

      {/* ─── Primary Accounting KPI Metrics ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <FinanceMetricCard
          title="Total Donations"
          value={metrics?.total_donations ?? metrics?.total_income}
          subtitle={`Period Income: ${formatPKRCompact(metrics?.total_income)}`}
          icon={<TrendingUp size={16} />}
          iconBgColor="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          onClick={() => onNavigateTab("donations")}
        />

        <FinanceMetricCard
          title="Total Expenses"
          value={metrics?.total_expense}
          subtitle={`Net Surplus: ${formatPKRCompact(metrics?.net_surplus)}`}
          icon={<TrendingDown size={16} />}
          iconBgColor="bg-rose-500/10 text-rose-600 dark:text-rose-400"
          onClick={() => onNavigateTab("bills")}
        />

        <FinanceMetricCard
          title="Outstanding Bills"
          value={metrics?.pending_bills_amount}
          subtitle={`${metrics?.pending_bills_count || 0} unpaid bills`}
          icon={<Clock size={16} />}
          iconBgColor="bg-amber-500/10 text-amber-600 dark:text-amber-400"
          onClick={() => onNavigateTab("bills")}
        />

        <FinanceMetricCard
          title="Pending Approvals"
          value={metrics?.pending_approvals_count || 0}
          isCurrency={false}
          subtitle="Draft / awaiting posting"
          icon={<FileText size={16} />}
          iconBgColor="bg-purple-500/10 text-purple-600 dark:text-purple-400"
          onClick={() => onNavigateTab("vouchers")}
        />
      </div>

      {/* ─── Cash & Banking Liquidity & Fund Balances ─── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Liquidity Accounts */}
        <div className="neu-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-2">
            <div className="flex items-center gap-2">
              <Wallet size={16} className="text-[#EAAA00]" />
              <h3 className="text-sm font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                Liquidity & Cash in Hand
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onNavigateTab("bank_management")}
                className="text-[11px] text-[#EAAA00] hover:underline font-semibold"
              >
                Banks →
              </button>
              <button
                onClick={() => onNavigateTab("petty_cash")}
                className="text-[11px] text-[#EAAA00] hover:underline font-semibold"
              >
                Petty Cash →
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between p-2.5 rounded-xl neu-inset">
              <div>
                <p className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7]">
                  1001 - Cash in Hand
                </p>
                <p className="text-[10px] text-slate-500">Main safe registry balance</p>
              </div>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {formatPKR(metrics?.cash_balance)}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl neu-inset">
              <div>
                <p className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7]">
                  1002 - Petty Cash
                </p>
                <p className="text-[10px] text-slate-500">Day-to-day office disbursement</p>
              </div>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {formatPKR(metrics?.petty_cash_balance)}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl neu-inset">
              <div>
                <p className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7]">
                  1003 - Bank Account
                </p>
                <p className="text-[10px] text-slate-500">Official foundation bank balance</p>
              </div>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {formatPKR(metrics?.bank_balance)}
              </span>
            </div>
          </div>
        </div>

        {/* Dedicated Charity Fund Balances */}
        <div className="neu-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-2">
            <div className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-[#EAAA00]" />
              <h3 className="text-sm font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                Available Fund Allocations
              </h3>
            </div>
            <button
              onClick={() => onNavigateTab("funds")}
              className="text-[11px] text-[#EAAA00] hover:underline font-semibold"
            >
              All Funds →
            </button>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between p-2.5 rounded-xl neu-inset">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7]">
                    General Donation Fund
                  </p>
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                    Unrestricted
                  </span>
                </div>
                <p className="text-[10px] text-slate-500">Operational & general welfare</p>
              </div>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {formatPKR(metrics?.general_funds_available)}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl neu-inset border-l-2 border-amber-500">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7]">
                    Zakat Fund
                  </p>
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold">
                    Strictly Restricted
                  </span>
                </div>
                <p className="text-[10px] text-slate-500">Never combined with general funds</p>
              </div>
              <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                {formatPKR(metrics?.zakat_funds_available)}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl neu-inset">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7]">
                    Project & Medical Funds
                  </p>
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-700 dark:text-blue-300">
                    Restricted
                  </span>
                </div>
                <p className="text-[10px] text-slate-500">Factor concentrates & patient care</p>
              </div>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {formatPKR(metrics?.project_funds_available)}
              </span>
            </div>
          </div>
        </div>

        {/* Quick Actions Panel */}
        <div className="neu-card p-5 space-y-3 flex flex-col justify-between">
          <div className="border-b border-white/50 dark:border-[#38163f]/60 pb-2">
            <h3 className="text-sm font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
              Financial Quick Actions
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Execute double-entry accounting transactions
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onOpenDonationModal}
              className="neu-btn p-2.5 rounded-xl text-left hover:scale-[1.01] transition-all cursor-pointer"
            >
              <div className="p-1.5 w-fit rounded-lg bg-emerald-500/10 text-emerald-600 mb-1">
                <ArrowDownLeft size={14} />
              </div>
              <p className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                Receive Donation
              </p>
              <p className="text-[10px] text-slate-500">Cash, Bank or Zakat</p>
            </button>

            <button
              onClick={onOpenContraModal}
              className="neu-btn p-2.5 rounded-xl text-left hover:scale-[1.01] transition-all cursor-pointer"
            >
              <div className="p-1.5 w-fit rounded-lg bg-sky-500/10 text-sky-600 mb-1">
                <Landmark size={14} />
              </div>
              <p className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                Bank to Petty Cash
              </p>
              <p className="text-[10px] text-slate-500">Contra replenishment</p>
            </button>

            <button
              onClick={onOpenExpenseModal}
              className="neu-btn p-2.5 rounded-xl text-left hover:scale-[1.01] transition-all cursor-pointer"
            >
              <div className="p-1.5 w-fit rounded-lg bg-rose-500/10 text-rose-600 mb-1">
                <ArrowUpRight size={14} />
              </div>
              <p className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                Petty Cash Expense
              </p>
              <p className="text-[10px] text-slate-500">Stationery, repairs</p>
            </button>

            <button
              onClick={onOpenBillModal}
              className="neu-btn p-2.5 rounded-xl text-left hover:scale-[1.01] transition-all cursor-pointer"
            >
              <div className="p-1.5 w-fit rounded-lg bg-amber-500/10 text-amber-600 mb-1">
                <FileText size={14} />
              </div>
              <p className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                Add Vendor Bill
              </p>
              <p className="text-[10px] text-slate-500">Electricity, medical</p>
            </button>
          </div>

          <div className="pt-2">
            <button
              onClick={() => onNavigateTab("ledger")}
              className={`${btnSecondary} w-full text-xs py-2 flex items-center justify-center gap-1.5`}
            >
              <Landmark size={14} className="text-[#EAAA00]" />
              <span>Open General Ledger System</span>
            </button>
          </div>
        </div>
      </div>

      {/* ─── Monthly Income vs Expense Chart ─── */}
      <div className="neu-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2 border-b border-white/50 dark:border-[#38163f]/60">
          <div>
            <h3 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
              Monthly Income vs Expense Trend (6 Months)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Comparative analysis from posted accounting transactions
            </p>
          </div>
          <Badge variant="primary">Double Entry Verified</Badge>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={metrics?.monthly_trend || []}
              margin={{ top: 10, right: 20, left: 20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis
                tick={{ fontSize: 11 }}
                tickFormatter={(val) => formatPKRCompact(val)}
              />
              <Tooltip
                formatter={(value: any) => [formatPKR(Number(value)), ""]}
                contentStyle={{
                  backgroundColor: "#DDE3E8",
                  borderRadius: "12px",
                  border: "none",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar dataKey="income" name="Income (PKR)" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expense" name="Expense (PKR)" fill="#f43f5e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ─── Recent Donations & Recent Vouchers Tables ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Donations */}
        <div className="neu-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-2">
            <h3 className="text-sm font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
              Recent Donations
            </h3>
            <button
              onClick={() => onNavigateTab("donations")}
              className="text-xs text-[#EAAA00] hover:underline font-semibold"
            >
              View All ({metrics?.recent_donations.length || 0}) →
            </button>
          </div>

          <div className="space-y-2.5">
            {metrics?.recent_donations.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">
                No donations recorded yet. Click "Receive Donation" to register your first receipt.
              </p>
            ) : (
              metrics?.recent_donations.map((d) => (
                <div
                  key={d.id}
                  className="p-3 rounded-xl neu-inset flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                        {d.receipt_no}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#EAAA00]/20 text-[#EAAA00] font-semibold uppercase">
                        {d.donation_type}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {d.donor?.donor_name || "Anonymous"} • {d.payment_method.toUpperCase()} • {d.donation_date}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mr-1">
                      {formatPKR(d.amount)}
                    </span>
                    <button
                      onClick={() => onNavigateTab("ledger")}
                      title="Trace in General Ledger"
                      className="p-1.5 rounded-lg neu-btn text-slate-600 dark:text-slate-300 hover:text-[#EAAA00] cursor-pointer flex items-center gap-1 text-[10px]"
                    >
                      <Landmark size={12} className="text-[#EAAA00]" />
                      <span className="hidden sm:inline">Ledger</span>
                    </button>
                    {d.voucher && (
                      <button
                        onClick={() => onViewVoucher(d.voucher!)}
                        title="View Accounting Voucher"
                        className="p-1.5 rounded-lg neu-btn text-slate-600 dark:text-slate-300 hover:text-[#EAAA00] cursor-pointer"
                      >
                        <FileText size={13} />
                      </button>
                    )}
                    <button
                      onClick={() => handlePrintReceipt(d)}
                      title="Print Official PDF Receipt"
                      className="p-1.5 rounded-lg neu-btn text-slate-600 dark:text-slate-300 hover:text-[#EAAA00] cursor-pointer"
                    >
                      <Printer size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Vouchers */}
        <div className="neu-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-2">
            <h3 className="text-sm font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
              Recent Accounting Transactions
            </h3>
            <button
              onClick={() => onNavigateTab("vouchers")}
              className="text-xs text-[#EAAA00] hover:underline font-semibold"
            >
              View All Vouchers →
            </button>
          </div>

          <div className="space-y-2.5">
            {metrics?.recent_vouchers.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">
                No accounting vouchers created yet.
              </p>
            ) : (
              metrics?.recent_vouchers.map((v) => (
                <div
                  key={v.id}
                  onClick={() => onViewVoucher(v)}
                  className="p-3 rounded-xl neu-inset flex items-center justify-between gap-3 cursor-pointer hover:border-l-2 hover:border-[#EAAA00] transition-all"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                        {v.voucher_no}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold uppercase">
                        {v.voucher_type}
                      </span>
                      <VoucherStatusBadge status={v.status} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-xs">
                      {v.description || "Accounting entry"} • {v.transaction_date}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                      {formatPKR(v.total_debit || 0)}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePrintVoucher(v);
                      }}
                      title="Print Official Voucher"
                      className="p-1.5 rounded-lg neu-btn text-slate-600 dark:text-slate-300 hover:text-[#EAAA00] cursor-pointer"
                    >
                      <Printer size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
