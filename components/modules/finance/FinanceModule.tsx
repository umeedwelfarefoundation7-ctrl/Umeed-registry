"use client";
import React, { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import {
  useToast,
} from "@/components/ui";
import { FinanceVoucher } from "@/types/finance";
import FinanceDashboard from "./FinanceDashboard";
import DonationModule from "./DonationModule";
import PettyCashModule from "./PettyCashModule";
import BillManagementModule from "./BillManagementModule";
import VoucherManagementModule from "./VoucherManagementModule";
import { LoadingState } from "./ui/FinanceStates";

const ChartOfAccountsModule = dynamic(() => import("./ChartOfAccountsModule"), {
  loading: () => <LoadingState message="Loading Chart of Accounts..." />,
});
const FundManagementModule = dynamic(() => import("./FundManagementModule"), {
  loading: () => <LoadingState message="Loading Funds..." />,
});
const GeneralLedgerModule = dynamic(() => import("./GeneralLedgerModule"), {
  loading: () => <LoadingState message="Loading General Ledger..." />,
});
const FinancialReportsModule = dynamic(() => import("./FinancialReportsModule"), {
  loading: () => <LoadingState message="Loading Financial Reports..." />,
});
const SavedReportsModule = dynamic(() => import("./SavedReportsModule"), {
  loading: () => <LoadingState message="Loading Saved Prints..." />,
});
const BankManagementModule = dynamic(() => import("./BankManagementModule"), {
  loading: () => <LoadingState message="Loading Bank Accounts..." />,
});
const FinanceSettingsModule = dynamic(() => import("./FinanceSettingsModule"), {
  loading: () => <LoadingState message="Loading Finance Settings..." />,
});
import { resetTableCircuitBreakers } from "@/lib/financeService";
import { useAuth } from "@/context/auth";
import {
  LayoutDashboard,
  FolderTree,
  ShieldCheck,
  Heart,
  Wallet,
  Receipt,
  FileText,
  Landmark,
  Archive,
  BarChart3,
  Settings,
  Building2,
  ShieldAlert,
  RotateCcw,
} from "lucide-react";

export type FinanceTab =
  | "dashboard"
  | "coa"
  | "funds"
  | "donations"
  | "petty_cash"
  | "bills"
  | "bank_management"
  | "vouchers"
  | "ledger"
  | "saved_reports"
  | "reports"
  | "settings";

interface TabItem {
  id: FinanceTab;
  label: string;
  icon: React.ReactNode;
  adminOnly?: boolean;
}

const TABS: TabItem[] = [
  { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={14} /> },
  { id: "donations", label: "Donations", icon: <Heart size={14} /> },
  { id: "bills", label: "Bills & Payments", icon: <Receipt size={14} /> },
  { id: "petty_cash", label: "Petty Cash", icon: <Wallet size={14} /> },
  { id: "bank_management", label: "Bank Accounts", icon: <Building2 size={14} /> },
  { id: "funds", label: "Funds", icon: <ShieldCheck size={14} /> },
  { id: "coa", label: "Chart of Accounts", icon: <FolderTree size={14} /> },
  { id: "vouchers", label: "Vouchers", icon: <FileText size={14} /> },
  { id: "ledger", label: "General Ledger", icon: <Landmark size={14} /> },
  { id: "reports", label: "Reports", icon: <BarChart3 size={14} /> },
  { id: "saved_reports", label: "Saved Prints", icon: <Archive size={14} /> },
  { id: "settings", label: "Finance Settings", icon: <Settings size={14} />, adminOnly: true },
];

export default function FinanceModule() {
  const { user, loading: authLoading } = useAuth();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState<FinanceTab>("dashboard");

  // Inter-module shortcut modals
  const [openDonationModal, setOpenDonationModal] = useState(false);
  const [openContraModal, setOpenContraModal] = useState(false);
  const [openExpenseModal, setOpenExpenseModal] = useState(false);
  const [openBillModal, setOpenBillModal] = useState(false);

  // Selected voucher for drilldown
  const [drilldownVoucher, setDrilldownVoucher] = useState<FinanceVoucher | null>(null);

  // General Ledger drilldown filters
  const [ledgerAccountId, setLedgerAccountId] = useState<number | null>(null);
  const [ledgerFundId, setLedgerFundId] = useState<number | null>(null);

  const handleViewVoucher = useCallback((voucher: FinanceVoucher) => {
    setDrilldownVoucher(voucher);
    setActiveTab("vouchers");
  }, []);

  const handleOpenFundLedger = useCallback((fundId: number) => {
    setLedgerFundId(fundId);
    setLedgerAccountId(null);
    setActiveTab("ledger");
  }, []);

  const handleOpenAccountLedger = useCallback((accountId: number) => {
    setLedgerAccountId(accountId);
    setLedgerFundId(null);
    setActiveTab("ledger");
  }, []);

  const role = (user?.role || "").toLowerCase();
  const isSuperAdmin = role === "super_admin";
  const canAccessFinance = isSuperAdmin || role === "accountant";

  if (!authLoading && (!user || user.status === "suspended" || !canAccessFinance)) {
    return (
      <div className="neu-card p-8 text-center space-y-2">
        <ShieldAlert size={30} className="mx-auto text-rose-500" />
        <h3 className="text-sm font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
          Finance Access Restricted
        </h3>
        <p className="text-xs text-slate-500">
          Finance &amp; Accounting is strictly restricted to Super Administrator and Accountant accounts.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ─── Finance Navigation Tabs Bar ─── */}
      <div className="neu-card p-2 flex flex-wrap items-center gap-1.5 overflow-x-auto">
        {TABS.filter((t) => !t.adminOnly || isSuperAdmin).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                isActive
                  ? "neu-inset text-[#EAAA00] scale-[1.02]"
                  : "neu-btn text-slate-600 dark:text-slate-300 hover:text-[#3A0F34] dark:hover:text-[#f6f1f7]"
              }`}
            >
              <span className={isActive ? "text-[#EAAA00]" : "text-slate-400"}>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}

        <button
          onClick={() => {
            resetTableCircuitBreakers();
            addToast("info", "Cache Cleared", "In-memory finance cache and circuit breakers refreshed.");
            setActiveTab((curr) => curr);
          }}
          className="ml-auto flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-[#3A0F34] dark:hover:text-[#f6f1f7] transition-colors cursor-pointer"
          title="Force refresh all finance data from database"
        >
          <RotateCcw size={13} />
          <span className="hidden sm:inline">Refresh Data</span>
        </button>
      </div>

      {/* ─── Active Tab Content ─── */}
      {activeTab === "dashboard" && (
        <FinanceDashboard
          onNavigateTab={(tab) => setActiveTab(tab as FinanceTab)}
          onOpenDonationModal={() => {
            setActiveTab("donations");
            setOpenDonationModal(true);
          }}
          onOpenContraModal={() => {
            setActiveTab("petty_cash");
            setOpenContraModal(true);
          }}
          onOpenExpenseModal={() => {
            setActiveTab("petty_cash");
            setOpenExpenseModal(true);
          }}
          onOpenBillModal={() => {
            setActiveTab("bills");
            setOpenBillModal(true);
          }}
          onViewVoucher={handleViewVoucher}
        />
      )}

      {activeTab === "coa" && <ChartOfAccountsModule />}

      {activeTab === "funds" && (
        <FundManagementModule onOpenFundLedger={handleOpenFundLedger} />
      )}

      {activeTab === "donations" && (
        <DonationModule
          onViewVoucher={handleViewVoucher}
          isOpenReceiveModal={openDonationModal}
          onCloseReceiveModal={() => setOpenDonationModal(false)}
        />
      )}

      {activeTab === "petty_cash" && (
        <PettyCashModule
          onViewVoucher={handleViewVoucher}
          isOpenContraModal={openContraModal}
          onCloseContraModal={() => setOpenContraModal(false)}
          isOpenExpenseModal={openExpenseModal}
          onCloseExpenseModal={() => setOpenExpenseModal(false)}
        />
      )}

      {activeTab === "bills" && (
        <BillManagementModule
          onViewVoucher={handleViewVoucher}
          isOpenCreateModal={openBillModal}
          onCloseCreateModal={() => setOpenBillModal(false)}
        />
      )}

      {activeTab === "vouchers" && (
        <VoucherManagementModule
          initialSelectedVoucher={drilldownVoucher}
          onClearSelectedVoucher={() => setDrilldownVoucher(null)}
        />
      )}

      {activeTab === "ledger" && (
        <GeneralLedgerModule
          initialAccountId={ledgerAccountId}
          initialFundId={ledgerFundId}
          onViewVoucher={handleViewVoucher}
        />
      )}

      {activeTab === "reports" && <FinancialReportsModule />}

      {activeTab === "bank_management" && (
        <BankManagementModule
          onViewVoucher={handleViewVoucher}
          onOpenLedger={handleOpenAccountLedger}
        />
      )}

      {activeTab === "saved_reports" && <SavedReportsModule />}

      {activeTab === "settings" && <FinanceSettingsModule />}
    </div>
  );
}

