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
import { ChartOfAccount, AccountType } from "@/types/finance";
import {
  getChartOfAccounts,
  createChartOfAccount,
  updateChartOfAccount,
  deleteChartOfAccount,
  getVoucherLines,
  formatPKR,
} from "@/lib/financeService";
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  FolderTree,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  Layers,
} from "lucide-react";
import SearchInput from "./ui/SearchInput";
import { LoadingState, EmptyState } from "./ui/FinanceStates";

export default function ChartOfAccountsModule() {
  const { addToast } = useToast();
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<ChartOfAccount | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<ChartOfAccount | null>(null);

  // Form State
  const [formCode, setFormCode] = useState("");
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState<AccountType>("asset");
  const [formParentId, setFormParentId] = useState<string>("");
  const [formDescription, setFormDescription] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [accs, lines] = await Promise.all([
        getChartOfAccounts(),
        getVoucherLines(),
      ]);

      // Calculate account balances in a single O(N) pass
      const totalsMap = new Map<number, { d: number; c: number }>();
      lines.forEach((l: any) => {
        const st = l.finance_vouchers?.status;
        if (st !== "posted" && st !== "reversed") return;
        const cur = totalsMap.get(l.account_id) || { d: 0, c: 0 };
        cur.d += Number(l.debit || 0);
        cur.c += Number(l.credit || 0);
        totalsMap.set(l.account_id, cur);
      });

      const mapped = accs.map((a) => {
        const { d, c } = totalsMap.get(a.id) || { d: 0, c: 0 };
        const bal =
          a.account_type === "asset" || a.account_type === "expense" ? d - c : c - d;

        return {
          ...a,
          total_debit: d,
          total_credit: c,
          balance: bal,
        };
      });

      setAccounts(mapped);
    } catch (err: any) {
      addToast("error", "COA Error", err?.message || "Failed to load Chart of Accounts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered Accounts
  const filteredAccounts = useMemo(() => {
    return accounts.filter((a) => {
      if (filterType !== "all" && a.account_type !== filterType) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        a.account_code.toLowerCase().includes(q) ||
        a.account_name.toLowerCase().includes(q) ||
        (a.description && a.description.toLowerCase().includes(q))
      );
    });
  }, [accounts, filterType, search]);

  // Grouped by Type for Hierarchy Display
  const groupedByType = useMemo(() => {
    const types: AccountType[] = ["asset", "liability", "equity", "income", "expense"];
    const map: Record<AccountType, ChartOfAccount[]> = {
      asset: [],
      liability: [],
      equity: [],
      income: [],
      expense: [],
    };
    filteredAccounts.forEach((a) => {
      if (map[a.account_type]) {
        map[a.account_type].push(a);
      }
    });
    return map;
  }, [filteredAccounts]);

  const handleOpenAdd = () => {
    setFormCode("");
    setFormName("");
    setFormType("asset");
    setFormParentId("");
    setFormDescription("");
    setShowAddModal(true);
  };

  const handleOpenEdit = (acc: ChartOfAccount) => {
    setEditingAccount(acc);
    setFormCode(acc.account_code);
    setFormName(acc.account_name);
    setFormType(acc.account_type);
    setFormParentId(acc.parent_id ? String(acc.parent_id) : "");
    setFormDescription(acc.description || "");
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCode.trim() || !formName.trim()) {
      addToast("warning", "Required Fields", "Please provide account code and name.");
      return;
    }

    if (editingAccount) {
      const res = await updateChartOfAccount(editingAccount.id, {
        account_name: formName.trim(),
        description: formDescription.trim() || null,
        parent_id: formParentId ? Number(formParentId) : null,
      });

      if (res.success) {
        addToast("success", "Account Updated", `${formCode} - ${formName} updated.`);
        setEditingAccount(null);
        loadData();
      } else {
        addToast("error", "Update Error", res.error || "Could not update account.");
      }
    } else {
      const res = await createChartOfAccount({
        account_code: formCode.trim(),
        account_name: formName.trim(),
        account_type: formType,
        parent_id: formParentId ? Number(formParentId) : null,
        description: formDescription.trim() || null,
        is_system: false,
        is_active: true,
      });

      if (res.success) {
        addToast("success", "Account Created", `Account ${formCode} created.`);
        setShowAddModal(false);
        loadData();
      } else {
        addToast("error", "Creation Error", res.error || "Could not create account.");
      }
    }
  };

  const handleToggleActive = async (acc: ChartOfAccount) => {
    const res = await updateChartOfAccount(acc.id, { is_active: !acc.is_active });
    if (res.success) {
      addToast("info", "Status Changed", `${acc.account_code} is now ${!acc.is_active ? "active" : "inactive"}.`);
      loadData();
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingAccount) return;
    const res = await deleteChartOfAccount(deletingAccount.id);
    if (res.success) {
      addToast("success", "Account Deleted", `Account ${deletingAccount.account_code} removed.`);
      setDeletingAccount(null);
      loadData();
    } else {
      addToast("error", "Delete Blocked", res.error || "Could not delete account.");
      setDeletingAccount(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ─── Control Bar ─── */}
      <div className="neu-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search code, name..."
            className="w-64"
          />

          {/* Type Filter */}
          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">Type:</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="neu-inset px-2.5 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="all">All Types (5 Categories)</option>
              <option value="asset">Assets (1000)</option>
              <option value="liability">Liabilities (2000)</option>
              <option value="equity">Equity (3000)</option>
              <option value="income">Income (4000)</option>
              <option value="expense">Expenses (5000)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={handleOpenAdd} className={`${btnCls} text-xs py-2 px-3.5`}>
            <Plus size={14} />
            <span>Create Account</span>
          </button>
        </div>
      </div>

      {/* ─── Hierarchy / Category Sections ─── */}
      {loading ? (
        <LoadingState message="Loading Chart of Accounts..." />
      ) : filteredAccounts.length === 0 ? (
        <div className="neu-card">
          <EmptyState title="No accounts match your search" />
        </div>
      ) : null}
      {!loading && (["asset", "liability", "equity", "income", "expense"] as AccountType[]).map((type) => {
        const typeAccounts = groupedByType[type] || [];
        if (filterType !== "all" && filterType !== type) return null;
        if (typeAccounts.length === 0) return null;

        const typeColor =
          type === "asset"
            ? "text-sky-600 dark:text-sky-400 border-sky-500/20 bg-sky-500/5"
            : type === "liability"
              ? "text-amber-600 dark:text-amber-400 border-amber-500/20 bg-amber-500/5"
              : type === "equity"
                ? "text-purple-600 dark:text-purple-400 border-purple-500/20 bg-purple-500/5"
                : type === "income"
                  ? "text-emerald-600 dark:text-emerald-400 border-emerald-500/20 bg-emerald-500/5"
                  : "text-rose-600 dark:text-rose-400 border-rose-500/20 bg-rose-500/5";

        const typeTotal = typeAccounts.reduce((sum, a) => sum + (a.balance || 0), 0);

        return (
          <div key={type} className="neu-card p-5 space-y-4">
            <div className={`flex items-center justify-between p-3 rounded-xl border ${typeColor}`}>
              <div className="flex items-center gap-2.5">
                <FolderTree size={18} />
                <h3 className="text-sm font-bold uppercase tracking-wider">
                  {type === "asset"
                    ? "1000 - Assets"
                    : type === "liability"
                      ? "2000 - Liabilities"
                      : type === "equity"
                        ? "3000 - Net Assets / Equity"
                        : type === "income"
                          ? "4000 - Revenue / Income"
                          : "5000 - Operational & Welfare Expenses"}
                </h3>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold">{formatPKR(typeTotal)}</span>
                <p className="text-[10px] text-slate-500">Normal Balance: {type === "asset" || type === "expense" ? "DEBIT" : "CREDIT"}</p>
              </div>
            </div>

            {/* Account List Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/50 dark:border-[#38163f]/60 text-slate-500 dark:text-slate-400">
                    <th className="py-2 px-3 font-semibold w-24">Code</th>
                    <th className="py-2 px-3 font-semibold">Account Name & Description</th>
                    <th className="py-2 px-3 font-semibold text-right">Debit Total</th>
                    <th className="py-2 px-3 font-semibold text-right">Credit Total</th>
                    <th className="py-2 px-3 font-semibold text-right">Current Balance</th>
                    <th className="py-2 px-3 font-semibold text-center w-20">Status</th>
                    <th className="py-2 px-3 font-semibold text-right w-24">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/20 dark:divide-white/5">
                  {typeAccounts.map((acc) => {
                    const isParent = !acc.parent_id;
                    return (
                      <tr
                        key={acc.id}
                        className={`hover:bg-black/5 dark:hover:bg-white/5 transition-colors ${
                          isParent ? "font-bold bg-slate-50/50 dark:bg-slate-900/30" : ""
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono font-bold text-[#EAAA00]">
                          {acc.account_code}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className={`flex items-center gap-2 ${!isParent ? "pl-5" : ""}`}>
                            {!isParent && <span className="text-slate-400">└─</span>}
                            <div>
                              <span className="text-[#3A0F34] dark:text-[#f6f1f7]">
                                {acc.account_name}
                              </span>
                              {acc.is_system && (
                                <span className="ml-2 text-[9px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                                  System Core
                                </span>
                              )}
                              {acc.description && (
                                <p className="text-[10px] text-slate-400">{acc.description}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300 font-mono">
                          {acc.total_debit ? formatPKR(acc.total_debit) : "-"}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300 font-mono">
                          {acc.total_credit ? formatPKR(acc.total_credit) : "-"}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                          {formatPKR(acc.balance)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => handleToggleActive(acc)}
                            title={acc.is_active ? "Click to deactivate" : "Click to activate"}
                            className="cursor-pointer"
                          >
                            {acc.is_active ? (
                              <CheckCircle2 size={15} className="text-emerald-500 inline" />
                            ) : (
                              <XCircle size={15} className="text-rose-500 inline" />
                            )}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEdit(acc)}
                              title="Edit account details"
                              className="p-1 rounded-lg neu-btn text-slate-600 dark:text-slate-300 hover:text-[#EAAA00] cursor-pointer"
                            >
                              <Edit2 size={13} />
                            </button>
                            {!acc.is_system && (
                              <button
                                onClick={() => setDeletingAccount(acc)}
                                title="Delete account (if no transactions exist)"
                                className="p-1 rounded-lg neu-btn text-rose-500 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      {/* ─── Add/Edit Account Modal ─── */}
      <Modal
        isOpen={showAddModal || !!editingAccount}
        onClose={() => {
          setShowAddModal(false);
          setEditingAccount(null);
        }}
        title={editingAccount ? `Edit Account: ${editingAccount.account_code}` : "Create New Chart of Account"}
      >
        <form onSubmit={handleSaveAccount} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Account Code *
              </label>
              <input
                type="text"
                disabled={!!editingAccount}
                placeholder="e.g. 5013"
                value={formCode}
                onChange={(e) => setFormCode(e.target.value)}
                className={`${inputCls} py-2 text-xs font-mono disabled:opacity-60`}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Account Type *
              </label>
              <select
                disabled={!!editingAccount}
                value={formType}
                onChange={(e) => setFormType(e.target.value as AccountType)}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00] disabled:opacity-60"
              >
                <option value="asset">Asset (1000)</option>
                <option value="liability">Liability (2000)</option>
                <option value="equity">Equity (3000)</option>
                <option value="income">Income (4000)</option>
                <option value="expense">Expense (5000)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Account Name *
            </label>
            <input
              type="text"
              placeholder="e.g. Courier & Dispatch Expense"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Parent Account (Optional Hierarchy)
            </label>
            <select
              value={formParentId}
              onChange={(e) => setFormParentId(e.target.value)}
              className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="">None (Top Level Header)</option>
              {accounts
                .filter((a) => !editingAccount || a.id !== editingAccount.id)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.account_code} - {a.account_name} ({a.account_type})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Description / Financial Purpose
            </label>
            <textarea
              rows={2}
              placeholder="Describe accounting usage, tax applicability, etc."
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/50 dark:border-[#38163f]/60">
            <button
              type="button"
              onClick={() => {
                setShowAddModal(false);
                setEditingAccount(null);
              }}
              className={btnSecondary}
            >
              Cancel
            </button>
            <button type="submit" className={btnCls}>
              {editingAccount ? "Save Changes" : "Create Account"}
            </button>
          </div>
        </form>
      </Modal>

      {/* ─── Delete Confirmation Modal ─── */}
      <Modal
        isOpen={!!deletingAccount}
        onClose={() => setDeletingAccount(null)}
        title="Confirm Account Deletion"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs flex items-start gap-2.5">
            <AlertTriangle size={18} className="flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Accounting Integrity Protection</p>
              <p className="mt-0.5">
                Accounts that have past recorded transactions in the General Ledger cannot be removed to preserve historical audits.
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300">
            Are you sure you want to delete account{" "}
            <strong>
              {deletingAccount?.account_code} - {deletingAccount?.account_name}
            </strong>
            ?
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setDeletingAccount(null)} className={btnSecondary}>
              Cancel
            </button>
            <button onClick={handleDeleteConfirm} className={btnDanger}>
              Confirm Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

