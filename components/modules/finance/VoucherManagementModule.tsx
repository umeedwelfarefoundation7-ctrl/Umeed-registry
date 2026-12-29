"use client";
import React, { useState, useEffect, useMemo } from "react";
import {
  Card,
  Badge,
  Modal,
  btnCls,
  btnSecondary,
  btnDanger,
  btnGhost,
  inputCls,
  useToast,
} from "@/components/ui";
import {
  FinanceVoucher,
  FinanceVoucherLine,
  ChartOfAccount,
  FinanceFund,
  VoucherType,
  PaymentMethod,
} from "@/types/finance";
import {
  getVouchers,
  getChartOfAccounts,
  getFunds,
  createVoucherWithLines,
  getNextVoucherNo,
  postVoucher,
  reverseVoucher,
  formatPKR,
} from "@/lib/financeService";
import { generateVoucherPDF, openPDFInNewTab } from "@/lib/pdfGenerator";
import VoucherStatusBadge from "./ui/VoucherStatusBadge";
import PaginationBar from "./ui/PaginationBar";
import SearchInput from "./ui/SearchInput";
import { useAuth } from "@/context/auth";
import {
  FileText,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  RotateCcw,
  Printer,
  Trash2,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";

interface VoucherManagementModuleProps {
  initialSelectedVoucher?: FinanceVoucher | null;
  onClearSelectedVoucher?: () => void;
}

export default function VoucherManagementModule({
  initialSelectedVoucher = null,
  onClearSelectedVoucher,
}: VoucherManagementModuleProps) {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [vouchers, setVouchers] = useState<FinanceVoucher[]>([]);
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [funds, setFunds] = useState<FinanceFund[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 12;

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedVoucher, setSelectedVoucher] = useState<FinanceVoucher | null>(initialSelectedVoucher);
  const [reversingVoucher, setReversingVoucher] = useState<FinanceVoucher | null>(null);
  const [reversalReason, setReversalReason] = useState("");

  // Create Voucher Form
  const [formType, setFormType] = useState<VoucherType>("journal");
  const [formDate, setFormDate] = useState(new Date().toISOString().slice(0, 10));
  const [formDesc, setFormDesc] = useState("");
  const [formMethod, setFormMethod] = useState<PaymentMethod | "">("");
  const [formRef, setFormRef] = useState("");
  const [formStatus, setFormStatus] = useState<"draft" | "posted">("posted");

  // Dynamic Lines
  const [lines, setLines] = useState<
    { account_id: string; fund_id: string; description: string; debit: string; credit: string }[]
  >([
    { account_id: "", fund_id: "", description: "", debit: "", credit: "" },
    { account_id: "", fund_id: "", description: "", debit: "", credit: "" },
  ]);

  useEffect(() => {
    if (initialSelectedVoucher) {
      setSelectedVoucher(initialSelectedVoucher);
    }
  }, [initialSelectedVoucher]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [vData, accs, fnds] = await Promise.all([
        getVouchers(),
        getChartOfAccounts(),
        getFunds(),
      ]);
      setVouchers(vData);
      setAccounts(accs);
      setFunds(fnds);

      if (accs.length >= 2 && !lines[0].account_id) {
        setLines([
          { account_id: String(accs[0].id), fund_id: "", description: "", debit: "1000", credit: "0" },
          { account_id: String(accs[1].id), fund_id: "", description: "", debit: "0", credit: "1000" },
        ]);
      }
    } catch (err: any) {
      addToast("error", "Vouchers Load Error", err?.message || "Failed to load vouchers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Balance Calculation for Form Lines
  const totalDebit = useMemo(() => {
    return lines.reduce((sum, l) => sum + (parseFloat(l.debit) || 0), 0);
  }, [lines]);

  const totalCredit = useMemo(() => {
    return lines.reduce((sum, l) => sum + (parseFloat(l.credit) || 0), 0);
  }, [lines]);

  const isBalanced = useMemo(() => {
    return Math.abs(totalDebit - totalCredit) < 0.01 && totalDebit > 0;
  }, [totalDebit, totalCredit]);

  const handleAddLine = () => {
    setLines([
      ...lines,
      { account_id: accounts[0] ? String(accounts[0].id) : "", fund_id: "", description: "", debit: "0", credit: "0" },
    ]);
  };

  const handleRemoveLine = (index: number) => {
    if (lines.length <= 2) {
      addToast("warning", "Required Lines", "A voucher must have at least 2 lines (Debit and Credit).");
      return;
    }
    setLines(lines.filter((_, i) => i !== index));
  };

  const handleLineChange = (index: number, field: string, value: string) => {
    setLines(
      lines.map((l, i) => {
        if (i !== index) return l;
        // If updating debit, auto zero-out credit
        if (field === "debit" && parseFloat(value) > 0) {
          return { ...l, debit: value, credit: "0" };
        }
        // If updating credit, auto zero-out debit
        if (field === "credit" && parseFloat(value) > 0) {
          return { ...l, credit: value, debit: "0" };
        }
        return { ...l, [field]: value };
      })
    );
  };

  const handleOpenCreate = () => {
    setFormType("journal");
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormDesc("");
    setFormMethod("");
    setFormRef("");
    setFormStatus("posted");
    if (accounts.length >= 2) {
      setLines([
        { account_id: String(accounts[0].id), fund_id: "", description: "", debit: "0", credit: "0" },
        { account_id: String(accounts[1].id), fund_id: "", description: "", debit: "0", credit: "0" },
      ]);
    }
    setShowCreateModal(true);
  };

  const handleCreateVoucherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isBalanced) {
      addToast(
        "error",
        "Unbalanced Voucher",
        `Total Debit (${formatPKR(totalDebit)}) must equal Total Credit (${formatPKR(totalCredit)}) and be greater than zero.`
      );
      return;
    }

    if (!formDesc.trim()) {
      addToast("warning", "Description Required", "Please provide a voucher description.");
      return;
    }

    setSubmitting(true);
    try {
      const voucherNo = await getNextVoucherNo(formType);

      const lineItems = lines.map((l) => ({
        account_id: Number(l.account_id),
        fund_id: l.fund_id ? Number(l.fund_id) : null,
        line_no: 1,
        description: l.description.trim() || formDesc.trim(),
        debit: parseFloat(l.debit) || 0,
        credit: parseFloat(l.credit) || 0,
      }));

      const res = await createVoucherWithLines(
        {
          voucher_no: voucherNo,
          voucher_type: formType,
          source_module: "manual",
          source_record_id: formRef.trim() || voucherNo,
          transaction_date: formDate,
          description: formDesc.trim(),
          payment_method: (formMethod as PaymentMethod) || null,
          reference_no: formRef.trim() || voucherNo,
          status: formStatus,
          created_by: user?.id || null,
          approved_by: formStatus === "posted" ? user?.id || null : null,
          posted_by: formStatus === "posted" ? user?.id || null : null,
          approved_at: formStatus === "posted" ? new Date().toISOString() : null,
          posted_at: formStatus === "posted" ? new Date().toISOString() : null,
          reversed_voucher_id: null,
        },
        lineItems
      );

      if (res.success && res.data) {
        addToast("success", "Voucher Created", `Voucher ${res.data.voucher_no} (${formStatus}) saved.`);
        setShowCreateModal(false);
        loadData();
      } else {
        addToast("error", "Creation Failed", res.error || "Could not create voucher.");
      }
    } catch (err: any) {
      addToast("error", "Error", err?.message || "Execution error.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePostVoucherAction = async (voucher: FinanceVoucher) => {
    const isAuthorized = user?.role === "super_admin" || user?.role === "admin";
    if (!isAuthorized) {
      addToast("error", "Authorization Denied", "Only administrators can approve and post vouchers to the official ledger.");
      return;
    }

    const res = await postVoucher(voucher.id, user?.id || null);
    if (res.success) {
      addToast("success", "Voucher Posted", `Voucher ${voucher.voucher_no} is now officially posted to the ledger.`);
      setSelectedVoucher(null);
      loadData();
    } else {
      addToast("error", "Posting Failed", res.error || "Could not post voucher.");
    }
  };

  const handleReverseVoucherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reversingVoucher) return;

    const isAuthorized = user?.role === "super_admin" || user?.role === "admin";
    if (!isAuthorized) {
      addToast("error", "Authorization Denied", "Only administrators can reverse posted transactions.");
      return;
    }

    if (!reversalReason.trim()) {
      addToast("warning", "Reason Required", "Please provide a reason for the reversal.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await reverseVoucher(reversingVoucher.id, user?.id || null, reversalReason.trim());
      if (res.success) {
        addToast(
          "success",
          "Voucher Reversed",
          `Reversal voucher ${res.reversalVoucherNo} posted. Original ${reversingVoucher.voucher_no} marked reversed.`
        );
        setReversingVoucher(null);
        setSelectedVoucher(null);
        setReversalReason("");
        loadData();
      } else {
        addToast("error", "Reversal Failed", res.error || "Could not reverse voucher.");
      }
    } catch (err: any) {
      addToast("error", "Error", err?.message || "Reversal failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintVoucher = async (voucher: FinanceVoucher) => {
    try {
      const { doc } = await generateVoucherPDF(voucher);
      openPDFInNewTab(doc);
    } catch (err: any) {
      addToast("error", "Print Failed", err?.message || "Failed to generate voucher PDF.");
    }
  };

  const filteredVouchers = useMemo(() => {
    return vouchers.filter((v) => {
      if (filterType !== "all" && v.voucher_type !== filterType) return false;
      if (filterStatus !== "all" && v.status !== filterStatus) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        v.voucher_no.toLowerCase().includes(q) ||
        (v.description && v.description.toLowerCase().includes(q)) ||
        (v.reference_no && v.reference_no.toLowerCase().includes(q))
      );
    });
  }, [vouchers, filterType, filterStatus, search]);

  const paginatedVouchers = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredVouchers.slice(start, start + pageSize);
  }, [filteredVouchers, page]);

  useEffect(() => {
    setPage(1);
  }, [search, filterType, filterStatus]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ─── Control Bar ─── */}
      <div className="neu-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search voucher #, description, ref..."
            className="w-64"
          />

          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">Type:</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="neu-inset px-2.5 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="all">All Types (RV, PV, CV, JV)</option>
              <option value="receipt">Receipt Voucher (RV)</option>
              <option value="payment">Payment Voucher (PV)</option>
              <option value="contra">Contra Voucher (CV)</option>
              <option value="journal">Journal Voucher (JV)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">Status:</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="neu-inset px-2.5 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="all">All Statuses</option>
              <option value="posted">Posted (Official Ledger)</option>
              <option value="draft">Draft</option>
              <option value="pending_approval">Pending Approval</option>
              <option value="reversed">Reversed (Audited)</option>
            </select>
          </div>
        </div>

        <button onClick={handleOpenCreate} className={`${btnCls} text-xs py-2 px-3.5`}>
          <Plus size={14} />
          <span>Create Manual Voucher</span>
        </button>
      </div>

      {/* ─── Vouchers Table ─── */}
      <div className="neu-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
              Financial Accounting Vouchers & Ledger Journal
            </h3>
            <p className="text-xs text-slate-500">
              Double-entry audit log. Posted vouchers are immutable and corrected via Reversal Vouchers.
            </p>
          </div>
          <Badge variant="primary">{filteredVouchers.length} Vouchers Listed</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/50 dark:border-[#38163f]/60 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3 font-semibold">Voucher #</th>
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Type</th>
                <th className="py-2.5 px-3 font-semibold">Source</th>
                <th className="py-2.5 px-3 font-semibold">Description</th>
                <th className="py-2.5 px-3 font-semibold text-right">Debit / Credit (PKR)</th>
                <th className="py-2.5 px-3 font-semibold text-center">Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/20 dark:divide-white/5">
              {filteredVouchers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500 text-xs">
                    No accounting vouchers match your search criteria.
                  </td>
                </tr>
              ) : (
                paginatedVouchers.map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => setSelectedVoucher(v)}
                    className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-3 font-mono font-bold text-[#EAAA00]">
                      {v.voucher_no}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {v.transaction_date}
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-[10px] px-2 py-0.5 rounded font-bold uppercase bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                        {v.voucher_type}
                      </span>
                    </td>
                    <td className="py-3 px-3 capitalize text-slate-500">
                      {v.source_module}
                    </td>
                    <td className="py-3 px-3 text-[#3A0F34] dark:text-[#f6f1f7] max-w-xs truncate">
                      {v.description || "-"}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                      {formatPKR(v.total_debit || 0)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <VoucherStatusBadge status={v.status} />
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handlePrintVoucher(v)}
                          title="Print Voucher PDF"
                          className="p-1 rounded-lg neu-btn text-slate-600 dark:text-slate-300 hover:text-[#EAAA00] cursor-pointer"
                        >
                          <Printer size={13} />
                        </button>
                        {v.status === "posted" && !v.reversed_voucher_id && (
                          <button
                            onClick={() => setReversingVoucher(v)}
                            title="Reverse posted voucher (Audit Correction)"
                            className="p-1 rounded-lg neu-btn text-rose-500 hover:text-rose-700 cursor-pointer"
                          >
                            <RotateCcw size={13} />
                          </button>
                        )}
                      </div>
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
          totalItems={filteredVouchers.length}
          onPageChange={setPage}
        />
      </div>

      {/* ─── Voucher Details Drawer / Modal ─── */}
      <Modal
        isOpen={!!selectedVoucher}
        onClose={() => {
          setSelectedVoucher(null);
          if (onClearSelectedVoucher) onClearSelectedVoucher();
        }}
        title={`Voucher Details: ${selectedVoucher?.voucher_no}`}
      >
        <div className="space-y-4">
          {/* Header Metadata */}
          <div className="neu-inset p-3.5 rounded-xl text-xs space-y-2">
            <div className="flex justify-between items-center border-b border-white/50 dark:border-[#38163f]/60 pb-2">
              <div>
                <span className="text-[10px] text-slate-500 block uppercase">Voucher Classification</span>
                <strong className="text-sm text-[#3A0F34] dark:text-[#f6f1f7] uppercase font-bold">
                  {selectedVoucher?.voucher_type} Voucher ({selectedVoucher?.voucher_no})
                </strong>
              </div>
              {selectedVoucher && <VoucherStatusBadge status={selectedVoucher.status} size="md" />}
            </div>

            <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
              <p><strong>Transaction Date:</strong> {selectedVoucher?.transaction_date}</p>
              <p><strong>Source Module:</strong> {selectedVoucher?.source_module?.toUpperCase()}</p>
              <p><strong>Payment Method:</strong> {selectedVoucher?.payment_method?.toUpperCase() || "N/A"}</p>
              <p><strong>Reference #:</strong> {selectedVoucher?.reference_no || "-"}</p>
            </div>

            <p className="pt-1 text-[#3A0F34] dark:text-[#f6f1f7]">
              <strong>Description:</strong> {selectedVoucher?.description || "-"}
            </p>
          </div>

          {/* Lines Table */}
          <div>
            <h4 className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7] mb-2">
              Accounting Entries (Debit & Credit Lines)
            </h4>

            <div className="overflow-x-auto rounded-xl border border-white/50 dark:border-[#38163f]/60">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-500">
                  <tr>
                    <th className="py-2 px-2.5">#</th>
                    <th className="py-2 px-2.5">Account Code & Name</th>
                    <th className="py-2 px-2.5">Fund</th>
                    <th className="py-2 px-2.5 text-right">Debit (PKR)</th>
                    <th className="py-2 px-2.5 text-right">Credit (PKR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/20 dark:divide-white/5">
                  {(selectedVoucher?.lines || []).map((l, idx) => (
                    <tr key={l.id || idx}>
                      <td className="py-2 px-2.5 font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-2 px-2.5 font-medium text-[#3A0F34] dark:text-[#f6f1f7]">
                        {l.account?.account_code || (l as any).chart_of_accounts?.account_code || "-"} -{" "}
                        {l.account?.account_name || (l as any).chart_of_accounts?.account_name || "Account Line"}
                      </td>
                      <td className="py-2 px-2.5 text-slate-500">
                        {l.fund?.fund_name || (l as any).finance_funds?.fund_name || "-"}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {Number(l.debit || 0) > 0 ? formatPKR(l.debit) : "-"}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                        {Number(l.credit || 0) > 0 ? formatPKR(l.credit) : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 dark:bg-slate-900/50 font-bold font-mono">
                  <tr>
                    <td colSpan={3} className="py-2 px-2.5 text-right uppercase text-slate-500">
                      Total Balanced Entries:
                    </td>
                    <td className="py-2 px-2.5 text-right text-emerald-600">
                      {formatPKR(selectedVoucher?.total_debit || 0)}
                    </td>
                    <td className="py-2 px-2.5 text-right text-rose-600">
                      {formatPKR(selectedVoucher?.total_credit || 0)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Audit Trail */}
          <div className="text-[11px] text-slate-500 space-y-0.5 border-t border-white/50 dark:border-[#38163f]/60 pt-2">
            <p><strong>Created:</strong> {selectedVoucher?.created_at ? new Date(selectedVoucher.created_at).toLocaleString("en-PK") : "-"}</p>
            {selectedVoucher?.posted_at && (
              <p><strong>Posted to Ledger:</strong> {new Date(selectedVoucher.posted_at).toLocaleString("en-PK")}</p>
            )}
            {selectedVoucher?.reversed_voucher_id && (
              <p className="text-rose-600 font-semibold">
                This transaction has been reversed. Reversal ID: {selectedVoucher.reversed_voucher_id}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-between items-center pt-2 border-t border-white/50 dark:border-[#38163f]/60">
            <button
              onClick={() => handlePrintVoucher(selectedVoucher!)}
              className={`${btnSecondary} text-xs py-2 flex items-center gap-1.5`}
            >
              <Printer size={13} />
              <span>Print Official Voucher (PDF)</span>
            </button>

            <div className="flex items-center gap-2">
              {selectedVoucher?.status !== "posted" && selectedVoucher?.status !== "reversed" && (
                <button
                  onClick={() => handlePostVoucherAction(selectedVoucher!)}
                  className={`${btnCls} text-xs py-2`}
                >
                  <CheckCircle2 size={13} />
                  <span>Approve & Post</span>
                </button>
              )}

              {selectedVoucher?.status === "posted" && !selectedVoucher.reversed_voucher_id && (
                <button
                  onClick={() => setReversingVoucher(selectedVoucher)}
                  className={`${btnDanger} text-xs py-2 flex items-center gap-1.5`}
                >
                  <RotateCcw size={13} />
                  <span>Reverse Voucher</span>
                </button>
              )}

              <button
                onClick={() => {
                  setSelectedVoucher(null);
                  if (onClearSelectedVoucher) onClearSelectedVoucher();
                }}
                className={btnSecondary}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* ─── Create Manual Voucher Modal ─── */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create Double-Entry Accounting Voucher"
      >
        <form onSubmit={handleCreateVoucherSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Voucher Type *
              </label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as VoucherType)}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
              >
                <option value="journal">Journal Voucher (JV)</option>
                <option value="receipt">Receipt Voucher (RV)</option>
                <option value="payment">Payment Voucher (PV)</option>
                <option value="contra">Contra Voucher (CV)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Transaction Date *
              </label>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Payment Method
              </label>
              <select
                value={formMethod}
                onChange={(e) => setFormMethod(e.target.value as any)}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
              >
                <option value="">None / Non-Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash in Hand</option>
                <option value="cheque">Cheque</option>
                <option value="online">Online Payment</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Voucher Narration / Description *
              </label>
              <input
                type="text"
                placeholder="e.g. Month-end factor concentrate inventory adjustment"
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Reference # (Cheque / Order #)
              </label>
              <input
                type="text"
                placeholder="e.g. REF-202611-1"
                value={formRef}
                onChange={(e) => setFormRef(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
              />
            </div>
          </div>

          {/* Dynamic Lines */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                Journal Entries (Debit & Credit Lines)
              </span>
              <button
                type="button"
                onClick={handleAddLine}
                className="text-xs text-[#EAAA00] font-semibold hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} />
                <span>Add Line</span>
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto p-1">
              {lines.map((line, idx) => (
                <div key={idx} className="neu-inset p-2.5 rounded-xl grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-4">
                    <label className="text-[10px] text-slate-500 font-medium block">Account *</label>
                    <select
                      value={line.account_id}
                      onChange={(e) => handleLineChange(idx, "account_id", e.target.value)}
                      className="w-full rounded-lg neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-2 py-1 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none"
                      required
                    >
                      <option value="">Select Account</option>
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.account_code} - {a.account_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-3">
                    <label className="text-[10px] text-slate-500 font-medium block">Fund</label>
                    <select
                      value={line.fund_id}
                      onChange={(e) => handleLineChange(idx, "fund_id", e.target.value)}
                      className="w-full rounded-lg neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-2 py-1 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none"
                    >
                      <option value="">General Fund</option>
                      {funds.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.fund_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-2">
                    <label className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold block">Debit</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={line.debit}
                      onChange={(e) => handleLineChange(idx, "debit", e.target.value)}
                      className="w-full rounded-lg neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-2 py-1 text-xs font-mono font-bold text-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold block">Credit</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={line.credit}
                      onChange={(e) => handleLineChange(idx, "credit", e.target.value)}
                      className="w-full rounded-lg neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-2 py-1 text-xs font-mono font-bold text-rose-600 focus:outline-none"
                    />
                  </div>

                  <div className="col-span-1 text-right pt-3">
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(idx)}
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Real-time Balancer Indicator */}
            <div
              className={`p-2.5 rounded-xl text-xs flex items-center justify-between font-mono font-bold ${
                isBalanced
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
              }`}
            >
              <span>Total Debit: {formatPKR(totalDebit)}</span>
              <span>Total Credit: {formatPKR(totalCredit)}</span>
              <span>{isBalanced ? "✓ BALANCED" : `UNBALANCED (${formatPKR(Math.abs(totalDebit - totalCredit))})`}</span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/50 dark:border-[#38163f]/60">
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7]">Status:</label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as any)}
                className="rounded-lg neu-inset px-2 py-1 text-xs text-[#3A0F34] dark:text-[#f6f1f7]"
              >
                <option value="posted">Post Directly to Ledger</option>
                <option value="draft">Save as Draft</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setShowCreateModal(false)} className={btnSecondary} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className={btnCls} disabled={submitting || !isBalanced}>
                {submitting ? "Saving..." : "Save Voucher"}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* ─── Reverse Voucher Confirmation Modal ─── */}
      <Modal
        isOpen={!!reversingVoucher}
        onClose={() => setReversingVoucher(null)}
        title={`Reverse Voucher: ${reversingVoucher?.voucher_no}`}
      >
        <form onSubmit={handleReverseVoucherSubmit} className="space-y-4">
          <div className="p-3 rounded-xl bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2.5">
            <AlertTriangle size={18} className="flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Audit-Preserving Financial Reversal</p>
              <p className="mt-0.5">
                In accordance with GAAP/IFRS charity accounting standards, posted entries are never deleted. A linked reversal voucher (REV-{reversingVoucher?.voucher_no}) will be posted with inverted debit and credit entries to balance out the account.
              </p>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Reason for Reversal *
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Wrong account credited or donor amount entry error"
              value={reversalReason}
              onChange={(e) => setReversalReason(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/50 dark:border-[#38163f]/60">
            <button
              type="button"
              onClick={() => setReversingVoucher(null)}
              className={btnSecondary}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className={btnDanger} disabled={submitting}>
              {submitting ? "Reversing..." : "Confirm & Post Reversal Voucher"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
