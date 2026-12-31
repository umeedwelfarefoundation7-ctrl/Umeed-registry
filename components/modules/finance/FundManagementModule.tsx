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
import { FinanceFund, FundType } from "@/types/finance";
import {
  getFunds,
  createFund,
  updateFund,
  getVoucherLines,
  getChartOfAccounts,
  formatPKR,
} from "@/lib/financeService";
import FundBadge from "./ui/FundBadge";
import SearchInput from "./ui/SearchInput";
import PaginationBar from "./ui/PaginationBar";
import { LoadingState, EmptyState } from "./ui/FinanceStates";
import {
  ShieldCheck,
  Plus,
  Edit2,
  Lock,
  Unlock,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Coins,
  FileText,
  HeartHandshake,
} from "lucide-react";

interface FundManagementModuleProps {
  onOpenFundLedger?: (fundId: number) => void;
}

export default function FundManagementModule({ onOpenFundLedger }: FundManagementModuleProps) {
  const { addToast } = useToast();
  const [funds, setFunds] = useState<FinanceFund[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterRestriction, setFilterRestriction] = useState<"all" | "restricted" | "unrestricted">("all");
  const [page, setPage] = useState(1);
  const pageSize = 6;

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingFund, setEditingFund] = useState<FinanceFund | null>(null);

  // Form State
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState<FundType>("general");
  const [formRestricted, setFormRestricted] = useState(false);
  const [formDescription, setFormDescription] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [fData, lines, accounts] = await Promise.all([
        getFunds(),
        getVoucherLines(),
        getChartOfAccounts(),
      ]);

      const postedLines = lines.filter((l: any) => {
        const st = l.finance_vouchers?.status;
        return st === "posted" || st === "reversed";
      });
      const accMap = new Map(accounts.map((a) => [a.id, a]));
      const fundTotals = new Map<number, { rec: number; uti: number }>();

      postedLines.forEach((l: any) => {
        if (!l.fund_id) return;
        const acc = accMap.get(l.account_id);
        if (!acc) return;
        const cur = fundTotals.get(l.fund_id) || { rec: 0, uti: 0 };
        if (acc.account_type === "income") {
          cur.rec += Number(l.credit || 0) - Number(l.debit || 0);
        } else if (acc.account_type === "expense") {
          cur.uti += Number(l.debit || 0) - Number(l.credit || 0);
        }
        fundTotals.set(l.fund_id, cur);
      });

      const enriched = fData.map((f) => {
        const tot = fundTotals.get(f.id) || { rec: 0, uti: 0 };
        return {
          ...f,
          total_received: Math.max(0, tot.rec),
          total_utilised: Math.max(0, tot.uti),
          current_balance: tot.rec - tot.uti,
        };
      });

      setFunds(enriched);
    } catch (err: any) {
      addToast("error", "Fund Load Error", err?.message || "Failed to load funds.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredFunds = useMemo(() => {
    return funds.filter((f) => {
      if (filterRestriction === "restricted" && !f.is_restricted) return false;
      if (filterRestriction === "unrestricted" && f.is_restricted) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        f.fund_name.toLowerCase().includes(q) ||
        f.fund_type.toLowerCase().includes(q) ||
        (f.description && f.description.toLowerCase().includes(q))
      );
    });
  }, [funds, filterRestriction, search]);

  const paginatedFunds = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredFunds.slice(start, start + pageSize);
  }, [filteredFunds, page]);

  useEffect(() => {
    setPage(1);
  }, [search, filterRestriction]);

  const handleOpenAdd = () => {
    setFormName("");
    setFormType("project");
    setFormRestricted(true);
    setFormDescription("");
    setShowAddModal(true);
  };

  const handleOpenEdit = (f: FinanceFund) => {
    setEditingFund(f);
    setFormName(f.fund_name);
    setFormType(f.fund_type);
    setFormRestricted(f.is_restricted);
    setFormDescription(f.description || "");
  };

  const handleSaveFund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      addToast("warning", "Required", "Please provide a fund name.");
      return;
    }

    if (editingFund) {
      const res = await updateFund(editingFund.id, {
        fund_name: formName.trim(),
        description: formDescription.trim() || null,
        is_restricted: formRestricted,
      });

      if (res.success) {
        addToast("success", "Fund Updated", `${formName} has been updated.`);
        setEditingFund(null);
        loadData();
      } else {
        addToast("error", "Update Error", res.error || "Could not update fund.");
      }
    } else {
      const res = await createFund({
        fund_name: formName.trim(),
        fund_type: formType,
        is_restricted: formRestricted,
        description: formDescription.trim() || null,
        is_active: true,
      });

      if (res.success) {
        addToast("success", "Fund Created", `Fund "${formName}" created.`);
        setShowAddModal(false);
        loadData();
      } else {
        addToast("error", "Creation Error", res.error || "Could not create fund.");
      }
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ─── Shariah & Restricted Fund Notice ─── */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border-l-4 border-amber-500 flex items-start gap-3">
        <AlertCircle size={20} className="text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <p className="font-bold text-amber-800 dark:text-amber-300">
            Shariah Compliance & Strict Fund Segregation Rule
          </p>
          <p className="text-amber-700 dark:text-amber-400">
            Restricted Zakat funds are strictly segregated and maintained in dedicated ledger accounts. Zakat receipts must never be co-mingled with unrestricted General donations or used for unauthorized administrative overheads.
          </p>
        </div>
      </div>

      {/* ─── Action Bar ─── */}
      <div className="neu-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
            Charity Fund Allocations & Reserve Balances
          </h2>
          <p className="text-xs text-slate-500">
            Real-time balance tracking per fund from posted receipt and expense vouchers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search fund name, type..."
            className="w-56"
          />
          <select
            value={filterRestriction}
            onChange={(e) => setFilterRestriction(e.target.value as any)}
            className="neu-inset px-2.5 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
          >
            <option value="all">All Funds</option>
            <option value="restricted">Restricted Only</option>
            <option value="unrestricted">Unrestricted Only</option>
          </select>
          <button onClick={handleOpenAdd} className={`${btnCls} text-xs py-2 px-3.5`}>
            <Plus size={14} />
            <span>Add Custom Project Fund</span>
          </button>
        </div>
      </div>

      {/* ─── Fund Cards Grid ─── */}
      {loading ? (
        <LoadingState message="Calculating fund balances..." />
      ) : filteredFunds.length === 0 ? (
        <div className="neu-card">
          <EmptyState title="No funds match your filter" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginatedFunds.map((fund) => {
          const isZakat = fund.fund_type === "zakat";
          const isGeneral = fund.fund_type === "general";

          return (
            <div
              key={fund.id}
              className={`neu-card p-5 space-y-4 relative overflow-hidden flex flex-col justify-between ${
                isZakat ? "border-l-4 border-amber-500" : ""
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`p-2 rounded-xl ${
                        isZakat
                          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                          : isGeneral
                            ? "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                            : "bg-[#EAAA00]/15 text-[#EAAA00]"
                      }`}
                    >
                      {fund.is_restricted ? <Lock size={16} /> : <Unlock size={16} />}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                        {fund.fund_name}
                      </h3>
                      <p className="text-[10px] text-slate-500 capitalize">
                        Type: {fund.fund_type}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <FundBadge fundType={fund.fund_type} isRestricted={fund.is_restricted} />
                    <button
                      onClick={() => handleOpenEdit(fund)}
                      className="p-1 rounded-lg neu-btn text-slate-500 hover:text-[#EAAA00]"
                    >
                      <Edit2 size={12} />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 min-h-[32px]">
                  {fund.description || "General philanthropic fund for charity welfare initiatives."}
                </p>

                {/* Balance Metrics */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/50 dark:border-[#38163f]/60">
                  <div className="neu-inset p-2 rounded-xl">
                    <span className="text-[10px] text-slate-500 block">Total Received</span>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      {formatPKR(fund.total_received)}
                    </span>
                  </div>
                  <div className="neu-inset p-2 rounded-xl">
                    <span className="text-[10px] text-slate-500 block">Total Utilised</span>
                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                      {formatPKR(fund.total_utilised)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Current Balance Strip */}
              <div className="pt-3 border-t border-white/50 dark:border-[#38163f]/60 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block">
                    Available Balance
                  </span>
                  <span className="text-base font-extrabold text-[#3A0F34] dark:text-[#f6f1f7]">
                    {formatPKR(fund.current_balance)}
                  </span>
                </div>

                {onOpenFundLedger && (
                  <button
                    onClick={() => onOpenFundLedger(fund.id)}
                    className="text-xs text-[#EAAA00] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <FileText size={12} />
                    <span>Ledger</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
          </div>
          <PaginationBar
            page={page}
            pageSize={pageSize}
            totalItems={filteredFunds.length}
            onPageChange={setPage}
          />
        </>
      )}

      {/* ─── Add/Edit Fund Modal ─── */}
      <Modal
        isOpen={showAddModal || !!editingFund}
        onClose={() => {
          setShowAddModal(false);
          setEditingFund(null);
        }}
        title={editingFund ? `Edit Fund: ${editingFund.fund_name}` : "Create New Charity Fund"}
      >
        <form onSubmit={handleSaveFund} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Fund Name *
            </label>
            <input
              type="text"
              placeholder="e.g. Factor VIII Treatment Emergency Fund"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Fund Type *
              </label>
              <select
                disabled={!!editingFund}
                value={formType}
                onChange={(e) => setFormType(e.target.value as FundType)}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00] disabled:opacity-60"
              >
                <option value="general">General (Unrestricted)</option>
                <option value="zakat">Zakat (Strictly Restricted)</option>
                <option value="sadaqah">Sadaqah</option>
                <option value="fitrana">Fitrana (Restricted)</option>
                <option value="project">Project Specific</option>
                <option value="grant">Institutional Grant</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Restriction Status
              </label>
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="restrictedCheckbox"
                  checked={formRestricted}
                  onChange={(e) => setFormRestricted(e.target.checked)}
                  className="rounded text-[#EAAA00] focus:ring-[#EAAA00] cursor-pointer"
                />
                <label
                  htmlFor="restrictedCheckbox"
                  className="text-xs text-[#3A0F34] dark:text-[#f6f1f7] cursor-pointer font-medium"
                >
                  Restricted Purpose
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Description & Purpose Guidelines
            </label>
            <textarea
              rows={3}
              placeholder="Eligibility criteria, approved medicines or relief initiatives for this fund..."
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
                setEditingFund(null);
              }}
              className={btnSecondary}
            >
              Cancel
            </button>
            <button type="submit" className={btnCls}>
              {editingFund ? "Save Changes" : "Create Fund"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
