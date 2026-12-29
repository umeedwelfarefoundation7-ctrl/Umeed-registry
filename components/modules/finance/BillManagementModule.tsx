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
  FinanceBill,
  FinanceFund,
  ChartOfAccount,
  PaymentMethod,
  FinanceVoucher,
} from "@/types/finance";
import {
  getBills,
  createBill,
  payBill,
  getChartOfAccounts,
  getFunds,
  formatPKR,
} from "@/lib/financeService";
import { useAuth } from "@/context/auth";
import VoucherStatusBadge from "./ui/VoucherStatusBadge";
import PaginationBar from "./ui/PaginationBar";
import SearchInput from "./ui/SearchInput";
import {
  FileText,
  Plus,
  DollarSign,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  History,
  Phone,
  Landmark,
  Wallet,
  ExternalLink,
} from "lucide-react";

interface BillManagementModuleProps {
  onViewVoucher?: (voucher: FinanceVoucher) => void;
  isOpenCreateModal?: boolean;
  onCloseCreateModal?: () => void;
}

export default function BillManagementModule({
  onViewVoucher,
  isOpenCreateModal = false,
  onCloseCreateModal,
}: BillManagementModuleProps) {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [bills, setBills] = useState<FinanceBill[]>([]);
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [funds, setFunds] = useState<FinanceFund[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(isOpenCreateModal);
  const [payingBill, setPayingBill] = useState<FinanceBill | null>(null);
  const [historyBill, setHistoryBill] = useState<FinanceBill | null>(null);

  // Create Bill Form
  const [formVendor, setFormVendor] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formAccountId, setFormAccountId] = useState("");
  const [formFundId, setFormFundId] = useState("");
  const [formCategory, setFormCategory] = useState("Utilities");
  const [formTotal, setFormTotal] = useState("");
  const [formBillDate, setFormBillDate] = useState(new Date().toISOString().slice(0, 10));
  const [formDueDate, setFormDueDate] = useState(
    new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10)
  );
  const [formReferenceNo, setFormReferenceNo] = useState("");
  const [formDesc, setFormDesc] = useState("");

  // Pay Bill Form
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState<PaymentMethod>("bank_transfer");
  const [payAccountId, setPayAccountId] = useState("");
  const [payRef, setPayRef] = useState("");
  const [payNotes, setPayNotes] = useState("");

  useEffect(() => {
    if (isOpenCreateModal) setShowCreateModal(true);
  }, [isOpenCreateModal]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [bData, accs, fnds] = await Promise.all([
        getBills(),
        getChartOfAccounts(),
        getFunds(),
      ]);
      setBills(bData);
      setAccounts(accs);
      setFunds(fnds);

      const elec = accs.find((a) => a.account_code === "5001") || accs.find((a) => a.account_type === "expense");
      if (elec && !formAccountId) setFormAccountId(String(elec.id));
      if (fnds.length > 0 && !formFundId) setFormFundId(String(fnds[0].id));
    } catch (err: any) {
      addToast("error", "Bills Load Error", err?.message || "Failed to load bills.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenCreate = () => {
    setFormVendor("");
    setFormPhone("");
    setFormCategory("Utilities");
    setFormTotal("");
    setFormBillDate(new Date().toISOString().slice(0, 10));
    setFormDueDate(new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10));
    setFormReferenceNo("");
    setFormDesc("");
    setShowCreateModal(true);
  };

  const handleCloseCreate = () => {
    setShowCreateModal(false);
    if (onCloseCreateModal) onCloseCreateModal();
  };

  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();
    const tot = parseFloat(formTotal);
    if (isNaN(tot) || tot <= 0) {
      addToast("warning", "Invalid Total", "Please enter a valid bill total amount.");
      return;
    }

    if (!formVendor.trim()) {
      addToast("warning", "Vendor Required", "Please provide vendor or supplier name.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await createBill({
        vendor_name: formVendor.trim(),
        vendor_phone: formPhone.trim() || undefined,
        expense_account_id: Number(formAccountId),
        fund_id: formFundId ? Number(formFundId) : null,
        bill_category: formCategory,
        description: formDesc.trim() || undefined,
        bill_date: formBillDate,
        due_date: formDueDate || undefined,
        total_amount: tot,
        reference_no: formReferenceNo.trim() || undefined,
        created_by: user?.id || null,
      });

      if (res.success && res.data) {
        addToast(
          "success",
          "Bill Recognised",
          `Bill ${res.data.bill_no} registered. Expense and Accounts Payable recognized via JV.`
        );
        handleCloseCreate();
        loadData();
      } else {
        addToast("error", "Creation Failed", res.error || "Could not register bill.");
      }
    } catch (err: any) {
      addToast("error", "Error", err?.message || "Failed to create bill.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenPayment = (bill: FinanceBill) => {
    setPayingBill(bill);
    const outstanding = bill.total_amount - (bill.paid_amount || 0);
    setPayAmount(String(outstanding));
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayMethod("bank_transfer");
    const bankAcc = accounts.find((a) => a.account_code === "1003");
    if (bankAcc) setPayAccountId(String(bankAcc.id));
    setPayRef("");
    setPayNotes(`Payment against Bill ${bill.bill_no}`);
  };

  const handleProcessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingBill) return;

    const amt = parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) {
      addToast("warning", "Invalid Amount", "Please enter a valid payment amount.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await payBill(
        payingBill.id,
        amt,
        payMethod,
        payRef.trim(),
        payNotes.trim(),
        user?.id || null,
        payDate,
        payAccountId ? Number(payAccountId) : undefined
      );

      if (res.success) {
        addToast(
          "success",
          "Payment Posted",
          `Payment of Rs. ${amt.toLocaleString("en-PK")} posted against Bill ${payingBill.bill_no}.`
        );
        setPayingBill(null);
        loadData();
      } else {
        addToast("error", "Payment Failed", res.error || "Could not record payment.");
      }
    } catch (err: any) {
      addToast("error", "Error", err?.message || "Payment execution failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const expenseAccounts = useMemo(() => {
    return accounts.filter((a) => a.account_type === "expense");
  }, [accounts]);

  const cashBankAccounts = useMemo(() => {
    return accounts.filter(
      (a) =>
        a.is_active &&
        a.account_type === "asset" &&
        (a.account_code.startsWith("1001") || a.account_code.startsWith("1003"))
    );
  }, [accounts]);

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (filterStatus !== "all" && b.status !== filterStatus) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        b.bill_no.toLowerCase().includes(q) ||
        b.vendor_name.toLowerCase().includes(q) ||
        (b.description && b.description.toLowerCase().includes(q))
      );
    });
  }, [bills, filterStatus, search]);

  const totalOutstanding = useMemo(() => {
    return bills.reduce((sum, b) => sum + (b.total_amount - (b.paid_amount || 0)), 0);
  }, [bills]);

  const paginatedBills = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredBills.slice(start, start + pageSize);
  }, [filteredBills, page]);

  useEffect(() => {
    setPage(1);
  }, [search, filterStatus]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ─── Control Bar ─── */}
      <div className="neu-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search vendor, bill #..."
            className="w-64"
          />

          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">Status:</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="neu-inset px-2.5 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="all">All Statuses</option>
              <option value="approved">Unpaid / Approved</option>
              <option value="partially_paid">Partially Paid</option>
              <option value="paid">Fully Paid</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <span className="text-[10px] text-slate-500 uppercase block">Total Outstanding Payable</span>
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
              {formatPKR(totalOutstanding)}
            </span>
          </div>
          <button onClick={handleOpenCreate} className={`${btnCls} text-xs py-2 px-3.5`}>
            <Plus size={14} />
            <span>Add Vendor Bill</span>
          </button>
        </div>
      </div>

      {/* ─── Bills Table ─── */}
      <div className="neu-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
              Vendor Invoices & Expense Recognition
            </h3>
            <p className="text-xs text-slate-500">
              Expense is recognized at bill creation via Accounts Payable (2001). Subsequent payments settle the liability without double counting.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/50 dark:border-[#38163f]/60 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3 font-semibold">Bill #</th>
                <th className="py-2.5 px-3 font-semibold">Vendor / Supplier</th>
                <th className="py-2.5 px-3 font-semibold">Expense Account</th>
                <th className="py-2.5 px-3 font-semibold">Bill Date</th>
                <th className="py-2.5 px-3 font-semibold">Due Date</th>
                <th className="py-2.5 px-3 font-semibold text-right">Total Amount</th>
                <th className="py-2.5 px-3 font-semibold text-right">Paid Amount</th>
                <th className="py-2.5 px-3 font-semibold text-right">Balance Due</th>
                <th className="py-2.5 px-3 font-semibold text-center">Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/20 dark:divide-white/5">
              {filteredBills.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-500 text-xs">
                    No vendor bills recorded. Click "Add Vendor Bill" to recognize an expense.
                  </td>
                </tr>
              ) : (
                paginatedBills.map((b) => {
                  const balDue = b.total_amount - (b.paid_amount || 0);
                  const isPaid = balDue <= 0.01;

                  return (
                    <tr key={b.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-[#EAAA00]">
                        {b.bill_no}
                      </td>
                      <td className="py-3 px-3">
                        <div>
                          <span className="font-semibold text-[#3A0F34] dark:text-[#f6f1f7]">
                            {b.vendor_name}
                          </span>
                          {b.vendor_phone && (
                            <span className="text-[10px] text-slate-400 block">{b.vendor_phone}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {b.expense_account?.account_name || "Expense"}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-500">
                        {b.bill_date}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-500">
                        {b.due_date || "-"}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                        {formatPKR(b.total_amount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                        {formatPKR(b.paid_amount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                        {formatPKR(balDue)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <VoucherStatusBadge status={isPaid ? "paid" : b.paid_amount > 0 ? "partially_paid" : "approved"} />
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isPaid && (
                            <button
                              onClick={() => handleOpenPayment(b)}
                              className="px-2.5 py-1 rounded-lg neu-btn text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:scale-[1.02] cursor-pointer"
                            >
                              Pay Now
                            </button>
                          )}
                          <button
                            onClick={() => setHistoryBill(b)}
                            title="View Payments History"
                            className="p-1 rounded-lg neu-btn text-slate-500 hover:text-[#EAAA00] cursor-pointer"
                          >
                            <History size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={page}
          pageSize={pageSize}
          totalItems={filteredBills.length}
          onPageChange={setPage}
        />
      </div>

      {/* ─── Add Vendor Bill Modal ─── */}
      <Modal isOpen={showCreateModal} onClose={handleCloseCreate} title="Recognise New Vendor Bill">
        <form onSubmit={handleCreateBill} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Vendor / Supplier Name *
              </label>
              <input
                type="text"
                placeholder="e.g. LESCO Electricity Distribution"
                value={formVendor}
                onChange={(e) => setFormVendor(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Vendor Contact / Phone
              </label>
              <input
                type="text"
                placeholder="042-111-XXXXXX"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Expense Category Account *
              </label>
              <select
                value={formAccountId}
                onChange={(e) => setFormAccountId(e.target.value)}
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
                value={formFundId}
                onChange={(e) => setFormFundId(e.target.value)}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
              >
                {funds.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fund_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Total Bill Amount (PKR) *
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 15000"
                value={formTotal}
                onChange={(e) => setFormTotal(e.target.value)}
                className={`${inputCls} py-2 text-xs font-mono font-bold`}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Bill Date *
              </label>
              <input
                type="date"
                value={formBillDate}
                onChange={(e) => setFormBillDate(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={formDueDate}
                onChange={(e) => setFormDueDate(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Vendor Invoice / Reference # (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. INV-2026-8841 or Meter Ref # (defaults to Bill #)"
              value={formReferenceNo}
              onChange={(e) => setFormReferenceNo(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Description / Meter / Reference Details
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Electricity bill for November 2026, Reference # 24-11234-56789"
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
            />
          </div>

          <div className="p-3 rounded-xl bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
            <CheckCircle2 size={16} className="flex-shrink-0" />
            <span>
              Accounting standard: Creates a Journal Voucher (JV) debiting the selected Expense Account and crediting <strong>2001 - Accounts Payable</strong>.
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/50 dark:border-[#38163f]/60">
            <button type="button" onClick={handleCloseCreate} className={btnSecondary} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className={btnCls} disabled={submitting}>
              {submitting ? "Recognising..." : "Recognise Bill & Create JV"}
            </button>
          </div>
        </form>
      </Modal>

      {/* ─── Record Bill Payment Modal ─── */}
      <Modal
        isOpen={!!payingBill}
        onClose={() => setPayingBill(null)}
        title={`Pay Bill: ${payingBill?.bill_no} (${payingBill?.vendor_name})`}
      >
        <form onSubmit={handleProcessPayment} className="space-y-4">
          <div className="neu-inset p-3 rounded-xl text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Invoice Amount:</span>
              <strong className="font-mono text-[#3A0F34] dark:text-[#f6f1f7]">
                {formatPKR(payingBill?.total_amount)}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Already Paid:</span>
              <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                {formatPKR(payingBill?.paid_amount)}
              </strong>
            </div>
            <div className="flex justify-between border-t border-white/50 dark:border-[#38163f]/60 pt-1">
              <span className="text-slate-500">Outstanding Balance:</span>
              <strong className="font-mono text-rose-600 dark:text-rose-400">
                {formatPKR((payingBill?.total_amount || 0) - (payingBill?.paid_amount || 0))}
              </strong>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Payment Amount (PKR) *
              </label>
              <input
                type="number"
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className={`${inputCls} py-2 text-xs font-mono font-bold`}
                required
              />
              <span className="text-[10px] text-slate-500 mt-0.5 block">
                Supports full or partial installment payment.
              </span>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Payment Method *
              </label>
              <select
                value={payMethod}
                onChange={(e) => {
                  const m = e.target.value as PaymentMethod;
                  setPayMethod(m);
                  const targetCode = m === "cash" ? "1001" : "1003";
                  const match = cashBankAccounts.find((a) => a.account_code === targetCode);
                  if (match) setPayAccountId(String(match.id));
                }}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
              >
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="online">Online / Raast</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Cash / Bank Account *
              </label>
              <select
                value={payAccountId}
                onChange={(e) => setPayAccountId(e.target.value)}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
                required
              >
                {cashBankAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.account_code} - {acc.account_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Payment Reference (Cheque # / Bank Trans ID)
            </label>
            <input
              type="text"
              placeholder="e.g. CHQ-99120"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Payment Notes
            </label>
            <textarea
              rows={2}
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
            />
          </div>

          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 text-xs">
            <strong>Double-entry verification:</strong> This creates a Payment Voucher (PV) debiting <strong>2001 Accounts Payable</strong> and crediting <strong>{payMethod === "cash" ? "1001 Cash in Hand" : "1003 Bank Account"}</strong>. No secondary expense is recognized.
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/50 dark:border-[#38163f]/60">
            <button type="button" onClick={() => setPayingBill(null)} className={btnSecondary} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className={btnCls} disabled={submitting}>
              {submitting ? "Posting..." : "Confirm & Post Payment"}
            </button>
          </div>
        </form>
      </Modal>

      {/* ─── Payment History Modal ─── */}
      <Modal
        isOpen={!!historyBill}
        onClose={() => setHistoryBill(null)}
        title={`Payment History: Bill ${historyBill?.bill_no}`}
      >
        <div className="space-y-4">
          <div className="neu-inset p-3 rounded-xl text-xs space-y-1">
            <p><strong>Vendor:</strong> {historyBill?.vendor_name}</p>
            <p><strong>Total Bill:</strong> {formatPKR(historyBill?.total_amount)}</p>
            <p><strong>Paid to Date:</strong> {formatPKR(historyBill?.paid_amount)}</p>
            <p><strong>Outstanding Balance:</strong> {formatPKR((historyBill?.total_amount || 0) - (historyBill?.paid_amount || 0))}</p>
          </div>

          <div>
            <h4 className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7] mb-2">
              Payment Installments ({historyBill?.payments?.length || 0})
            </h4>

            {(!historyBill?.payments || historyBill.payments.length === 0) ? (
              <p className="text-xs text-slate-500 py-3 text-center">No payment installments recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {historyBill.payments.map((p, idx) => (
                  <div key={p.id || idx} className="neu-card p-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#3A0F34] dark:text-[#f6f1f7]">
                        Installment #{idx + 1} • {p.payment_date}
                      </p>
                      <p className="text-[10px] text-slate-500 uppercase">
                        {p.payment_method} {p.reference_no ? `(Ref: ${p.reference_no})` : ""}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {formatPKR(p.payment_amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button onClick={() => setHistoryBill(null)} className={btnSecondary}>
              Close
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
