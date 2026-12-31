"use client";
import React, { useEffect, useMemo, useState } from "react";
import { Modal, btnCls, btnSecondary, inputCls, useToast } from "@/components/ui";
import { ChartOfAccount, FinanceVoucher, LedgerReportData } from "@/types/finance";
import {
  getChartOfAccounts,
  getAccountBalances,
  createVoucherWithLines,
  calculateGeneralLedger,
  formatPKR,
} from "@/lib/financeService";
import { useAuth } from "@/context/auth";
import PaginationBar from "./ui/PaginationBar";
import { Landmark, ArrowRightLeft, RefreshCw, ExternalLink } from "lucide-react";

interface BankManagementModuleProps {
  onViewVoucher?: (voucher: FinanceVoucher) => void;
  onOpenLedger?: (accountId: number) => void;
}

/** Bank & Cash Account Management with simple Contra Transfers (no manual debit/credit). */
export default function BankManagementModule({
  onViewVoucher,
  onOpenLedger,
}: BankManagementModuleProps) {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<number | null>(null);
  const [ledger, setLedger] = useState<LedgerReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  // Simple transfer form
  const [fromAccId, setFromAccId] = useState("");
  const [toAccId, setToAccId] = useState("");
  const [amount, setAmount] = useState("");
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [referenceNo, setReferenceNo] = useState("");
  const [description, setDescription] = useState("Internal bank / cash transfer");

  const liquidAccounts = useMemo(
    () =>
      accounts.filter(
        (a) =>
          a.is_active &&
          a.account_type === "asset" &&
          (a.account_code.startsWith("1001") ||
            a.account_code.startsWith("1002") ||
            a.account_code.startsWith("1003"))
      ),
    [accounts]
  );

  const loadData = async () => {
    setLoading(true);
    try {
      const [accs, balances] = await Promise.all([
        getChartOfAccounts(),
        getAccountBalances(),
      ]);
      const balMap = new Map(balances.map((b) => [b.account_id, Number(b.balance || 0)]));
      const hydrated = accs.map((a) => ({
        ...a,
        balance: balMap.get(a.id) ?? 0,
      }));
      setAccounts(hydrated);
      const bank =
        hydrated.find((a) => a.account_code === "1003") ||
        hydrated.find((a) => a.account_code.startsWith("1003")) ||
        hydrated.find((a) => a.account_code === "1001");
      if (bank) {
        setSelectedBankId((prev) => prev || bank.id);
      }
    } catch (err: any) {
      addToast("error", "Bank Load Error", err?.message || "Could not load bank accounts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!selectedBankId) return;
    const fromDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      .toISOString()
      .slice(0, 10);
    const toDate = new Date().toISOString().slice(0, 10);
    calculateGeneralLedger(selectedBankId, null, fromDate, toDate)
      .then((res) => {
        setLedger(res);
        setPage(1);
      })
      .catch(() => {});
  }, [selectedBankId, accounts]);

  const paginatedEntries = useMemo(() => {
    const entries = ledger?.entries || [];
    const start = (page - 1) * pageSize;
    return entries.slice(start, start + pageSize);
  }, [ledger, page]);

  const handleOpenTransfer = () => {
    const bank = liquidAccounts.find((a) => a.account_code.startsWith("1003")) || liquidAccounts[0];
    const cash = liquidAccounts.find((a) => a.account_code === "1001") || liquidAccounts[1] || bank;
    setFromAccId(bank ? String(bank.id) : "");
    setToAccId(cash ? String(cash.id) : "");
    setAmount("");
    setTxDate(new Date().toISOString().slice(0, 10));
    setReferenceNo("");
    setDescription("Internal bank / cash transfer");
    setShowTransferModal(true);
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      addToast("warning", "Invalid Amount", "Please enter an amount greater than zero.");
      return;
    }
    if (!fromAccId || !toAccId || fromAccId === toAccId) {
      addToast("warning", "Select Accounts", "Source and destination accounts must be different.");
      return;
    }

    const fromAcc = liquidAccounts.find((a) => String(a.id) === fromAccId);
    const toAcc = liquidAccounts.find((a) => String(a.id) === toAccId);
    if (!fromAcc || !toAcc) return;

    setSubmitting(true);
    try {
      const res = await createVoucherWithLines(
        {
          voucher_no: "",
          voucher_type: "contra",
          source_module: "bank_transfer",
          source_record_id: referenceNo.trim() || null,
          transaction_date: txDate,
          description: description.trim() || `Transfer: ${fromAcc.account_name} → ${toAcc.account_name}`,
          payment_method: "bank_transfer",
          reference_no: referenceNo.trim() || null,
          status: "posted",
          created_by: user?.id || null,
          approved_by: user?.id || null,
          posted_by: user?.id || null,
          approved_at: new Date().toISOString(),
          posted_at: new Date().toISOString(),
          reversed_voucher_id: null,
        },
        [
          {
            account_id: toAcc.id,
            fund_id: null,
            line_no: 1,
            description: `Transfer received from ${fromAcc.account_name}`,
            debit: amt,
            credit: 0,
          },
          {
            account_id: fromAcc.id,
            fund_id: null,
            line_no: 2,
            description: `Transfer sent to ${toAcc.account_name}`,
            debit: 0,
            credit: amt,
          },
        ]
      );

      if (res.success && res.data) {
        addToast("success", "Transfer Posted", `Contra voucher ${res.data.voucher_no} posted.`);
        setShowTransferModal(false);
        loadData();
      } else {
        addToast("error", "Transfer Failed", res.error || "Could not post transfer.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="neu-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <Landmark size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
              Bank &amp; Cash Accounts
            </h3>
            <p className="text-[11px] text-slate-500">
              Live balances from posted vouchers and internal bank transfers
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            className={`${btnSecondary} py-2 px-3 text-xs flex items-center gap-1.5`}
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button onClick={handleOpenTransfer} className={`${btnCls} py-2 px-3.5 text-xs flex items-center gap-1.5`}>
            <ArrowRightLeft size={14} />
            Bank / Cash Transfer
          </button>
        </div>
      </div>

      {/* Liquid Account Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {liquidAccounts.map((acc) => {
          const isSelected = selectedBankId === acc.id;
          return (
            <div
              key={acc.id}
              onClick={() => setSelectedBankId(acc.id)}
              className={`neu-card p-4 cursor-pointer transition-all ${
                isSelected ? "ring-2 ring-[#EAAA00]" : "hover:scale-[1.01]"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 font-bold">
                  {acc.account_code}
                </span>
                {onOpenLedger && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenLedger(acc.id);
                    }}
                    className="text-[11px] text-[#EAAA00] hover:underline flex items-center gap-1 font-semibold"
                  >
                    Full Ledger <ExternalLink size={11} />
                  </button>
                )}
              </div>
              <p className="text-sm font-bold text-[#3A0F34] dark:text-[#f6f1f7]">{acc.account_name}</p>
              <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 mt-2 font-mono">
                {formatPKR(acc.balance)}
              </p>
            </div>
          );
        })}
      </div>

      {/* Selected Account Recent Ledger */}
      <div className="neu-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#3A0F34] dark:text-[#f6f1f7]">
            Current Month Activity — {ledger?.account?.account_name || "Select Account"}
          </h4>
          {ledger && (
            <span className="text-xs font-mono font-bold text-[#EAAA00]">
              Closing: {formatPKR(ledger.closing_balance)}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-white/40 dark:border-[#38163f]/60 text-slate-500">
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Voucher #</th>
                <th className="py-2 px-3">Description</th>
                <th className="py-2 px-3 text-right">Debit (In)</th>
                <th className="py-2 px-3 text-right">Credit (Out)</th>
                <th className="py-2 px-3 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/30 dark:divide-[#38163f]/40">
              {!ledger || ledger.entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No posted transactions for this account in the current month.
                  </td>
                </tr>
              ) : (
                paginatedEntries.map((e) => (
                  <tr key={e.line_id} className="hover:bg-white/20 dark:hover:bg-[#38163f]/20">
                    <td className="py-2 px-3 font-mono">{e.transaction_date}</td>
                    <td className="py-2 px-3 font-mono font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                      {e.voucher_no}
                    </td>
                    <td className="py-2 px-3">{e.description}</td>
                    <td className="py-2 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                      {e.debit > 0 ? formatPKR(e.debit) : "-"}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-rose-600 dark:text-rose-400">
                      {e.credit > 0 ? formatPKR(e.credit) : "-"}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold">
                      {formatPKR(e.balance_after)}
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
          totalItems={ledger?.entries.length || 0}
          onPageChange={setPage}
        />
      </div>

      {/* Bank / Cash Transfer Modal */}
      <Modal
        isOpen={showTransferModal}
        onClose={() => setShowTransferModal(false)}
        title="Bank / Cash Transfer (Contra)"
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                From Account *
              </label>
              <select
                value={fromAccId}
                onChange={(e) => setFromAccId(e.target.value)}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7]"
                required
              >
                {liquidAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.account_code} - {a.account_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                To Account *
              </label>
              <select
                value={toAccId}
                onChange={(e) => setToAccId(e.target.value)}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7]"
                required
              >
                {liquidAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.account_code} - {a.account_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Amount (PKR) *
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 25000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`${inputCls} py-2 text-xs font-mono font-bold`}
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Transfer Date *
              </label>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
                required
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Reference # (Cheque / Slip / Transaction ID)
            </label>
            <input
              type="text"
              placeholder="e.g. CHQ-44102"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/50 dark:border-[#38163f]/60">
            <button
              type="button"
              onClick={() => setShowTransferModal(false)}
              className={btnSecondary}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className={btnCls} disabled={submitting}>
              {submitting ? "Posting..." : "Post Transfer"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
