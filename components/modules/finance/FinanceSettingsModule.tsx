"use client";
import React, { useEffect, useState } from "react";
import { btnCls, btnSecondary, inputCls, useToast } from "@/components/ui";
import { ChartOfAccount, FinanceFund, FundType } from "@/types/finance";
import {
  getFunds,
  createFund,
  getChartOfAccounts,
  createChartOfAccount,
} from "@/lib/financeService";
import { useAuth } from "@/context/auth";
import { Settings, ShieldAlert, Plus, CheckCircle2 } from "lucide-react";

const SETTINGS_KEY = "umeed_finance_settings_v1";

interface FinanceSettingsState {
  requireVoucherApproval: boolean;
  defaultCashCode: string;
  defaultBankCode: string;
  defaultPayableCode: string;
  receiptPrefix: string;
  billPrefix: string;
  voucherYear: string;
  periodStart: string;
  periodEnd: string;
}

const DEFAULT_SETTINGS: FinanceSettingsState = {
  requireVoucherApproval: false,
  defaultCashCode: "1001",
  defaultBankCode: "1003",
  defaultPayableCode: "2001",
  receiptPrefix: "REC",
  billPrefix: "BILL",
  voucherYear: new Date().getFullYear().toString(),
  periodStart: `${new Date().getFullYear()}-01-01`,
  periodEnd: `${new Date().getFullYear()}-12-31`,
};

/** Role-gated Finance Settings reusing existing Funds & Chart of Accounts tables. */
export default function FinanceSettingsModule() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const isAdmin = ["super_admin", "admin", "manager"].includes((user?.role || "").toLowerCase());

  const [funds, setFunds] = useState<FinanceFund[]>([]);
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [settings, setSettings] = useState<FinanceSettingsState>(DEFAULT_SETTINGS);

  // Quick Add Fund
  const [fundName, setFundName] = useState("");
  const [fundType, setFundType] = useState<FundType>("project");
  const [fundRestricted, setFundRestricted] = useState(true);

  // Quick Add Category / Cash-Bank Account
  const [accCode, setAccCode] = useState("");
  const [accName, setAccName] = useState("");
  const [accType, setAccType] = useState<"asset" | "income" | "expense">("expense");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(raw) });
    } catch {
      // ignore
    }
    Promise.all([getFunds(), getChartOfAccounts()]).then(([f, a]) => {
      setFunds(f);
      setAccounts(a);
    });
  }, []);

  if (!isAdmin) {
    return (
      <div className="neu-card p-8 text-center space-y-2">
        <ShieldAlert size={28} className="mx-auto text-amber-500" />
        <h3 className="text-sm font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
          Administrator Access Required
        </h3>
        <p className="text-xs text-slate-500">
          Only Super Admin, Admin, or Manager accounts can modify Finance Settings.
        </p>
      </div>
    );
  }

  const handleSavePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    addToast("success", "Settings Saved", "Finance workflow and period preferences updated.");
  };

  const handleQuickAddFund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fundName.trim()) return;
    const res = await createFund({
      fund_name: fundName.trim(),
      fund_type: fundType,
      is_restricted: fundRestricted,
      is_active: true,
      description: `${fundType} fund`,
    });
    if (res.success && res.data) {
      addToast("success", "Fund Added", `${res.data.fund_name} created.`);
      setFundName("");
      setFunds(await getFunds({ forceRefresh: true }));
    } else {
      addToast("error", "Failed", res.error || "Could not create fund.");
    }
  };

  const handleQuickAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accCode.trim() || !accName.trim()) return;
    const parentCode = accType === "asset" ? "1000" : accType === "income" ? "4000" : "5000";
    const parent = accounts.find((a) => a.account_code === parentCode);
    const res = await createChartOfAccount({
      account_code: accCode.trim(),
      account_name: accName.trim(),
      account_type: accType,
      parent_id: parent?.id || null,
      is_system: false,
      is_active: true,
      description: null,
    });
    if (res.success && res.data) {
      addToast("success", "Account Added", `${res.data.account_code} - ${res.data.account_name} created.`);
      setAccCode("");
      setAccName("");
      setAccounts(await getChartOfAccounts({ forceRefresh: true }));
    } else {
      addToast("error", "Failed", res.error || "Could not create account.");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="neu-card p-4 flex items-center gap-2.5">
        <div className="p-2 rounded-xl bg-[#EAAA00]/15 text-[#EAAA00]">
          <Settings size={18} />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
            Finance Settings &amp; Master Configuration
          </h3>
          <p className="text-[11px] text-slate-500">
            Manage funds, donation/expense categories, cash &amp; bank accounts, numbering, and accounting periods
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Quick Manage Funds */}
        <form onSubmit={handleQuickAddFund} className="neu-card p-5 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#3A0F34] dark:text-[#f6f1f7]">
            Funds ({funds.length} Active)
          </h4>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="New fund name"
              value={fundName}
              onChange={(e) => setFundName(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
              required
            />
            <select
              value={fundType}
              onChange={(e) => setFundType(e.target.value as FundType)}
              className="rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7]"
            >
              <option value="general">General</option>
              <option value="zakat">Zakat</option>
              <option value="sadaqah">Sadaqah</option>
              <option value="fitrana">Fitrana</option>
              <option value="project">Project</option>
              <option value="grant">Grant</option>
            </select>
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={fundRestricted}
                onChange={(e) => setFundRestricted(e.target.checked)}
                className="accent-[#EAAA00]"
              />
              Restricted Fund
            </label>
            <button type="submit" className={`${btnCls} py-1.5 px-3 text-xs flex items-center gap-1`}>
              <Plus size={13} /> Add Fund
            </button>
          </div>
        </form>

        {/* Quick Add Donation / Expense / Cash-Bank Account */}
        <form onSubmit={handleQuickAddAccount} className="neu-card p-5 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#3A0F34] dark:text-[#f6f1f7]">
            Categories &amp; Cash/Bank Accounts ({accounts.length})
          </h4>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Code (e.g. 5015)"
              value={accCode}
              onChange={(e) => setAccCode(e.target.value)}
              className={`${inputCls} py-2 text-xs font-mono`}
              required
            />
            <input
              type="text"
              placeholder="Category / Bank Name"
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              className={`${inputCls} py-2 text-xs col-span-2`}
              required
            />
          </div>
          <div className="flex items-center justify-between">
            <select
              value={accType}
              onChange={(e) => setAccType(e.target.value as any)}
              className="rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-1.5 text-xs text-[#3A0F34] dark:text-[#f6f1f7]"
            >
              <option value="expense">Expense Category (5xxx)</option>
              <option value="income">Donation Category (4xxx)</option>
              <option value="asset">Cash / Bank Account (100x)</option>
            </select>
            <button type="submit" className={`${btnCls} py-1.5 px-3 text-xs flex items-center gap-1`}>
              <Plus size={13} /> Add Account
            </button>
          </div>
        </form>
      </div>

      {/* Mappings, Approvals, Numbering & Accounting Period */}
      <form onSubmit={handleSavePreferences} className="neu-card p-5 space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#3A0F34] dark:text-[#f6f1f7]">
          Account Mappings, Approvals, Numbering &amp; Accounting Period
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="font-semibold block mb-1">Default Cash Account Code</label>
            <input
              type="text"
              value={settings.defaultCashCode}
              onChange={(e) => setSettings({ ...settings, defaultCashCode: e.target.value })}
              className={`${inputCls} py-2 text-xs font-mono`}
            />
          </div>
          <div>
            <label className="font-semibold block mb-1">Default Bank Account Code</label>
            <input
              type="text"
              value={settings.defaultBankCode}
              onChange={(e) => setSettings({ ...settings, defaultBankCode: e.target.value })}
              className={`${inputCls} py-2 text-xs font-mono`}
            />
          </div>
          <div>
            <label className="font-semibold block mb-1">Accounts Payable Code</label>
            <input
              type="text"
              value={settings.defaultPayableCode}
              onChange={(e) => setSettings({ ...settings, defaultPayableCode: e.target.value })}
              className={`${inputCls} py-2 text-xs font-mono`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="font-semibold block mb-1">Receipt Prefix</label>
            <input
              type="text"
              value={settings.receiptPrefix}
              onChange={(e) => setSettings({ ...settings, receiptPrefix: e.target.value })}
              className={`${inputCls} py-2 text-xs font-mono`}
            />
          </div>
          <div>
            <label className="font-semibold block mb-1">Bill Prefix</label>
            <input
              type="text"
              value={settings.billPrefix}
              onChange={(e) => setSettings({ ...settings, billPrefix: e.target.value })}
              className={`${inputCls} py-2 text-xs font-mono`}
            />
          </div>
          <div>
            <label className="font-semibold block mb-1">Period Start</label>
            <input
              type="date"
              value={settings.periodStart}
              onChange={(e) => setSettings({ ...settings, periodStart: e.target.value })}
              className={`${inputCls} py-2 text-xs`}
            />
          </div>
          <div>
            <label className="font-semibold block mb-1">Period End</label>
            <input
              type="date"
              value={settings.periodEnd}
              onChange={(e) => setSettings({ ...settings, periodEnd: e.target.value })}
              className={`${inputCls} py-2 text-xs`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/40 dark:border-[#38163f]/60">
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={settings.requireVoucherApproval}
              onChange={(e) =>
                setSettings({ ...settings, requireVoucherApproval: e.target.checked })
              }
              className="accent-[#EAAA00]"
            />
            Require manual approval before posting manual vouchers
          </label>
          <button type="submit" className={`${btnCls} py-2 px-4 text-xs flex items-center gap-1.5`}>
            <CheckCircle2 size={14} /> Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
}
