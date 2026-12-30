"use client";
import React, { useState, useEffect, useMemo } from "react";
import {
  Card,
  Badge,
  Modal,
  btnCls,
  btnSecondary,
  btnGhost,
  inputCls,
  useToast,
} from "@/components/ui";
import {
  ChartOfAccount,
  FinanceFund,
  FinanceVoucher,
  LedgerReportData,
} from "@/types/finance";
import {
  getChartOfAccounts,
  getFunds,
  getPettyCashMetrics,
  transferBankToPettyCash,
  recordPettyCashExpense,
  calculateGeneralLedger,
  saveLedgerReportPrint,
  formatPKR,
} from "@/lib/financeService";
import { generateLedgerPDF, openPDFInNewTab } from "@/lib/pdfGenerator";
import { useAuth } from "@/context/auth";
import PaginationBar from "./ui/PaginationBar";
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Printer,
  Plus,
  Landmark,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Paperclip,
} from "lucide-react";

interface PettyCashModuleProps {
  onViewVoucher?: (voucher: FinanceVoucher) => void;
  isOpenContraModal?: boolean;
  onCloseContraModal?: () => void;
  isOpenExpenseModal?: boolean;
  onCloseExpenseModal?: () => void;
}

export default function PettyCashModule({
  onViewVoucher,
  isOpenContraModal = false,
  onCloseContraModal,
  isOpenExpenseModal = false,
  onCloseExpenseModal,
}: PettyCashModuleProps) {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [metrics, setMetrics] = useState<{
    balance: number;
    totalCashIn: number;
    totalExpenses: number;
    custodianAccounts: ChartOfAccount[];
  }>({ balance: 0, totalCashIn: 0, totalExpenses: 0, custodianAccounts: [] });

  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [funds, setFunds] = useState<FinanceFund[]>([]);
  const [ledgerData, setLedgerData] = useState<LedgerReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  // Modals
  const [showContraModal, setShowContraModal] = useState(isOpenContraModal);
  const [showExpenseModal, setShowExpenseModal] = useState(isOpenExpenseModal);

  // Contra Form (Bank -> Petty Cash)
  const [contraAmount, setContraAmount] = useState("");
  const [contraDate, setContraDate] = useState(new Date().toISOString().slice(0, 10));
  const [contraRef, setContraRef] = useState("");
  const [contraDesc, setContraDesc] = useState("Bank cheque withdrawal for petty cash replenishment");

  // Expense Form (Petty Cash -> Expense Account)
  const [expAccountId, setExpAccountId] = useState("");
  const [expFundId, setExpFundId] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expDesc, setExpDesc] = useState("");
  const [expRef, setExpRef] = useState("");

  useEffect(() => {
    if (isOpenContraModal) setShowContraModal(true);
  }, [isOpenContraModal]);

  useEffect(() => {
    if (isOpenExpenseModal) setShowExpenseModal(true);
  }, [isOpenExpenseModal]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [m, accs, fnds] = await Promise.all([
        getPettyCashMetrics(),
        getChartOfAccounts(),
        getFunds(),
      ]);
      setMetrics(m);
      setAccounts(accs);
      setFunds(fnds);

      const pettyAcc = accs.find((a) => a.account_code === "1002");
      if (pettyAcc) {
        const fromDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
        const toDate = new Date().toISOString().slice(0, 10);
        const l = await calculateGeneralLedger(pettyAcc.id, null, fromDate, toDate);
        setLedgerData(l);
      }

      const stationery = accs.find((a) => a.account_code === "5004") || accs.find((a) => a.account_type === "expense");
      if (stationery && !expAccountId) setExpAccountId(String(stationery.id));
      if (fnds.length > 0 && !expFundId) setExpFundId(String(fnds[0].id));
    } catch (err: any) {
      addToast("error", "Petty Cash Error", err?.message || "Failed to load petty cash module.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const paginatedEntries = useMemo(() => {
    const entries = ledgerData?.entries || [];
    const start = (page - 1) * pageSize;
    return entries.slice(start, start + pageSize);
  }, [ledgerData, page]);

  useEffect(() => {
    setPage(1);
  }, [ledgerData]);

  // Handle Contra Transfer (Bank to Petty Cash)
  const handleContraSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(contraAmount);
    if (isNaN(amt) || amt <= 0) {
      addToast("warning", "Invalid Amount", "Please enter a valid transfer amount.");
      return;
    }

    setProcessing(true);
    try {
      const res = await transferBankToPettyCash(
        amt,
        contraRef.trim(),
        user?.id || null,
        contraDesc.trim(),
        contraDate
      );

      if (res.success && res.data) {
        addToast(
          "success",
          "Contra Transfer Posted",
          `Rs. ${amt.toLocaleString("en-PK")} transferred from Bank to Petty Cash (Voucher: ${res.data.voucher_no}).`
        );
        setShowContraModal(false);
        if (onCloseContraModal) onCloseContraModal();
        setContraAmount("");
        setContraRef("");
        loadData();
      } else {
        addToast("error", "Transfer Failed", res.error || "Could not complete contra transfer.");
      }
    } catch (err: any) {
      addToast("error", "Error", err?.message || "Execution error.");
    } finally {
      setProcessing(false);
    }
  };

  // Handle Petty Cash Expense
  const handleExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(expAmount);
    if (isNaN(amt) || amt <= 0) {
      addToast("warning", "Invalid Amount", "Please enter a valid expense amount.");
      return;
    }

    if (amt > metrics.balance) {
      addToast(
        "warning",
        "Insufficient Balance",
        `Petty cash balance (${formatPKR(metrics.balance)}) is insufficient for this expense (${formatPKR(amt)}).`
      );
      return;
    }

    if (!expDesc.trim()) {
      addToast("warning", "Description Required", "Please provide expense description.");
      return;
    }

    setProcessing(true);
    try {
      const res = await recordPettyCashExpense(
        Number(expAccountId),
        expFundId ? Number(expFundId) : null,
        amt,
        expDesc.trim(),
        expRef.trim(),
        user?.id || null,
        expDate
      );

      if (res.success && res.data) {
        addToast(
          "success",
          "Expense Recorded",
          `Payment voucher ${res.data.voucher_no} posted. Rs. ${amt.toLocaleString("en-PK")} disbursed from Petty Cash.`
        );
        setShowExpenseModal(false);
        if (onCloseExpenseModal) onCloseExpenseModal();
        setExpAmount("");
        setExpDesc("");
        setExpRef("");
        loadData();
      } else {
        addToast("error", "Expense Failed", res.error || "Could not record petty cash expense.");
      }
    } catch (err: any) {
      addToast("error", "Error", err?.message || "Execution error.");
    } finally {
      setProcessing(false);
    }
  };

  // Print Petty Cash Ledger PDF
  const handlePrintPettyLedger = async () => {
    if (!ledgerData) return;
    try {
      const { doc, blob } = await generateLedgerPDF(
        {
          ...ledgerData,
          title: "PETTY CASH REGISTER & LEDGER",
          report_type: "petty_cash_ledger",
        },
        user?.name || "Finance Custodian"
      );

      openPDFInNewTab(doc);

      // Save immutable snapshot to permanent history (no storage bucket required)
      await saveLedgerReportPrint(
        {
          ...ledgerData,
          title: "PETTY CASH REGISTER & LEDGER",
          report_type: "petty_cash_ledger",
        },
        null,
        user?.id || null
      );

      addToast("success", "Ledger Generated & Saved", `Petty Cash ledger ${ledgerData.report_no} archived to storage.`);
    } catch (err: any) {
      addToast("error", "PDF Error", err?.message || "Failed to generate petty cash PDF.");
    }
  };

  const expenseAccounts = useMemo(() => {
    return accounts.filter((a) => a.account_type === "expense");
  }, [accounts]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ─── Top KPI Cards ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Current Available Petty Cash */}
        <div className="neu-card p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Current Petty Cash Balance
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600">
              <Wallet size={18} />
            </div>
          </div>
          <div className="mt-2">
            <h3 className="text-2xl font-extrabold text-[#3A0F34] dark:text-[#f6f1f7]">
              {formatPKR(metrics.balance)}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">Account 1002 (In Hand)</p>
          </div>
        </div>

        {/* Total Inflow (Contra Replenishments) */}
        <div className="neu-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Total Inflows (Contra Transfers)
            </span>
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600">
              <ArrowDownLeft size={18} />
            </div>
          </div>
          <div className="mt-2">
            <h3 className="text-2xl font-extrabold text-[#3A0F34] dark:text-[#f6f1f7]">
              {formatPKR(metrics.totalCashIn)}
            </h3>
            <p className="text-[11px] text-sky-600 mt-1">Bank withdrawals to petty cash</p>
          </div>
        </div>

        {/* Total Outflows (Disbursements) */}
        <div className="neu-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Total Disbursements (Expenses)
            </span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-600">
              <ArrowUpRight size={18} />
            </div>
          </div>
          <div className="mt-2">
            <h3 className="text-2xl font-extrabold text-[#3A0F34] dark:text-[#f6f1f7]">
              {formatPKR(metrics.totalExpenses)}
            </h3>
            <p className="text-[11px] text-rose-600 mt-1">Stationery, tea, emergency medicines</p>
          </div>
        </div>
      </div>

      {/* ─── Control Bar ─── */}
      <div className="neu-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
            Petty Cash Operations & Custodian Management
          </h3>
          <p className="text-xs text-slate-500">
            Designated Custodian: {user?.name || "Lead Clinical Administrator"} (Executive Clinical Committee)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowContraModal(true)}
            className={`${btnSecondary} text-xs py-2 px-3 flex items-center gap-1.5`}
          >
            <Landmark size={14} className="text-[#EAAA00]" />
            <span>Replenish from Bank (Contra)</span>
          </button>

          <button
            onClick={() => setShowExpenseModal(true)}
            className={`${btnCls} text-xs py-2 px-3.5 flex items-center gap-1.5`}
          >
            <Plus size={14} />
            <span>Record Petty Expense</span>
          </button>

          <button
            onClick={handlePrintPettyLedger}
            className={`${btnGhost} text-xs py-2 px-3 flex items-center gap-1.5`}
          >
            <Printer size={14} />
            <span>Print Ledger (PDF)</span>
          </button>
        </div>
      </div>

      {/* ─── Petty Cash Running Ledger Table ─── */}
      <div className="neu-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
              Petty Cash Monthly Register & Running Balance
            </h3>
            <p className="text-xs text-slate-500">
              Showing posted entries from {ledgerData?.date_from} to {ledgerData?.date_to}
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono font-bold">
            <span className="text-slate-500">
              Opening: <strong className="text-[#3A0F34] dark:text-[#f6f1f7]">{formatPKR(ledgerData?.opening_balance)}</strong>
            </span>
            <span className="text-emerald-600">
              In: {formatPKR(ledgerData?.total_debit)}
            </span>
            <span className="text-rose-600">
              Out: {formatPKR(ledgerData?.total_credit)}
            </span>
            <span className="text-[#EAAA00]">
              Closing: {formatPKR(ledgerData?.closing_balance)}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/50 dark:border-[#38163f]/60 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Voucher #</th>
                <th className="py-2.5 px-3 font-semibold">Type</th>
                <th className="py-2.5 px-3 font-semibold">Particulars / Description</th>
                <th className="py-2.5 px-3 font-semibold text-right text-emerald-600">Receipt (Debit)</th>
                <th className="py-2.5 px-3 font-semibold text-right text-rose-600">Disbursement (Credit)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Running Balance</th>
                <th className="py-2.5 px-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/20 dark:divide-white/5">
              {ledgerData?.entries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500 text-xs">
                    No petty cash transactions recorded in this period.
                  </td>
                </tr>
              ) : (
                paginatedEntries.map((e) => (
                  <tr key={e.line_id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-mono">
                      {e.transaction_date}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#EAAA00]">
                      {e.voucher_no}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                          e.voucher_type === "contra"
                            ? "bg-sky-500/20 text-sky-700 dark:text-sky-300"
                            : "bg-rose-500/20 text-rose-700 dark:text-rose-300"
                        }`}
                      >
                        {e.voucher_type}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[#3A0F34] dark:text-[#f6f1f7]">
                      {e.description}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                      {e.debit > 0 ? formatPKR(e.debit) : "-"}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-rose-600 dark:text-rose-400 font-semibold">
                      {e.credit > 0 ? formatPKR(e.credit) : "-"}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                      {formatPKR(e.balance_after)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {onViewVoucher && (
                        <button
                          onClick={() => onViewVoucher({ id: e.voucher_id, voucher_no: e.voucher_no } as any)}
                          className="text-[11px] text-[#EAAA00] hover:underline"
                        >
                          View
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={page}
          pageSize={pageSize}
          totalItems={ledgerData?.entries.length || 0}
          onPageChange={setPage}
        />
      </div>

      {/* ─── Contra Transfer Modal (Bank -> Petty Cash) ─── */}
      <Modal
        isOpen={showContraModal}
        onClose={() => {
          setShowContraModal(false);
          if (onCloseContraModal) onCloseContraModal();
        }}
        title="Bank Transfer to Petty Cash (Contra Replenishment)"
      >
        <form onSubmit={handleContraSubmit} className="space-y-4">
          <div className="p-3 rounded-xl bg-sky-500/10 text-sky-800 dark:text-sky-300 text-xs flex items-start gap-2.5">
            <CheckCircle2 size={18} className="flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Contra Transaction Rule</p>
              <p className="mt-0.5">
                Moving funds from Bank Account (1003) to Petty Cash (1002) is a pure asset transfer. It does <strong>not</strong> count as an expense, keeping financial statements strictly accurate.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Replenishment Amount (PKR) *
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 5000"
                value={contraAmount}
                onChange={(e) => setContraAmount(e.target.value)}
                className={`${inputCls} py-2 text-xs font-mono font-bold`}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Transaction Date *
              </label>
              <input
                type="date"
                value={contraDate}
                onChange={(e) => setContraDate(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
                required
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Cheque / Raast / Transaction Reference #
            </label>
            <input
              type="text"
              placeholder="e.g. CHQ-88219 or TR-202611"
              value={contraRef}
              onChange={(e) => setContraRef(e.target.value)}
              className={`${inputCls} py-2 text-xs font-mono`}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Description / Memo
            </label>
            <input
              type="text"
              value={contraDesc}
              onChange={(e) => setContraDesc(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/50 dark:border-[#38163f]/60">
            <button
              type="button"
              onClick={() => {
                setShowContraModal(false);
                if (onCloseContraModal) onCloseContraModal();
              }}
              className={btnSecondary}
              disabled={processing}
            >
              Cancel
            </button>
            <button type="submit" className={btnCls} disabled={processing}>
              {processing ? "Posting..." : "Confirm & Post Contra Voucher"}
            </button>
          </div>
        </form>
      </Modal>

      {/* ─── Record Petty Expense Modal ─── */}
      <Modal
        isOpen={showExpenseModal}
        onClose={() => {
          setShowExpenseModal(false);
          if (onCloseExpenseModal) onCloseExpenseModal();
        }}
        title="Record Petty Cash Expense Disbursement"
      >
        <form onSubmit={handleExpenseSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Expense Category Account *
              </label>
              <select
                value={expAccountId}
                onChange={(e) => setExpAccountId(e.target.value)}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
                required
              >
                {expenseAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.account_code} - {a.account_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Chargeable Fund Allocation
              </label>
              <select
                value={expFundId}
                onChange={(e) => setExpFundId(e.target.value)}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
              >
                {funds.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fund_name} {f.is_restricted ? "(Restricted)" : "(General)"}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Amount (PKR) *
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 1000"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                className={`${inputCls} py-2 text-xs font-mono font-bold`}
                required
              />
              <span className="text-[10px] text-slate-500 mt-1 block">
                Available: {formatPKR(metrics.balance)}
              </span>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Date *
              </label>
              <input
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Reference #
              </label>
              <input
                type="text"
                placeholder="e.g. INV-9021"
                value={expRef}
                onChange={(e) => setExpRef(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Expense Description & Justification *
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Purchased stationery, A4 paper reams and medical register files for clinical room"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/50 dark:border-[#38163f]/60">
            <button
              type="button"
              onClick={() => {
                setShowExpenseModal(false);
                if (onCloseExpenseModal) onCloseExpenseModal();
              }}
              className={btnSecondary}
              disabled={processing}
            >
              Cancel
            </button>
            <button type="submit" className={btnCls} disabled={processing}>
              {processing ? "Recording..." : "Disburse & Post Payment Voucher"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

