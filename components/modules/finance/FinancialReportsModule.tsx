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
  TrialBalanceItem,
  LedgerReportData,
} from "@/types/finance";
import {
  getChartOfAccounts,
  getFunds,
  calculateTrialBalance,
  calculateGeneralLedger,
  getDonations,
  getBills,
  getVoucherLines,
  saveLedgerReportPrint,
  formatPKR,
} from "@/lib/financeService";
import { generateLedgerPDF, openPDFInNewTab, downloadPDF } from "@/lib/pdfGenerator";
import { useAuth } from "@/context/auth";
import {
  FileText,
  Printer,
  Calendar,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Scale,
  Landmark,
  Coins,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  Layers,
} from "lucide-react";

export default function FinancialReportsModule() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [activeReport, setActiveReport] = useState<string>("trial_balance");
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [funds, setFunds] = useState<FinanceFund[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [dateFrom, setDateFrom] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)
  );
  const [dateTo, setDateTo] = useState(new Date().toISOString().slice(0, 10));
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().slice(0, 10));

  // Trial Balance State
  const [trialBalanceData, setTrialBalanceData] = useState<{
    items: TrialBalanceItem[];
    totalDebitBalance: number;
    totalCreditBalance: number;
    isBalanced: boolean;
  } | null>(null);

  // Income Statement / Balance Sheet Computed State
  const [incomeStatement, setIncomeStatement] = useState<{
    incomes: { code: string; name: string; amount: number }[];
    expenses: { code: string; name: string; amount: number }[];
    totalIncome: number;
    totalExpense: number;
    netSurplus: number;
  }>({ incomes: [], expenses: [], totalIncome: 0, totalExpense: 0, netSurplus: 0 });

  // Balance Sheet State
  const [balanceSheet, setBalanceSheet] = useState<{
    assets: { code: string; name: string; amount: number }[];
    liabilities: { code: string; name: string; amount: number }[];
    equity: { code: string; name: string; amount: number }[];
    totalAssets: number;
    totalLiabilities: number;
    totalEquity: number;
    isBalanced: boolean;
  }>({
    assets: [],
    liabilities: [],
    equity: [],
    totalAssets: 0,
    totalLiabilities: 0,
    totalEquity: 0,
    isBalanced: true,
  });

  // Zakat Utilisation State
  const [zakatReport, setZakatReport] = useState<{
    totalReceived: number;
    totalDisbursed: number;
    balanceRemaining: number;
    disbursements: any[];
  }>({ totalReceived: 0, totalDisbursed: 0, balanceRemaining: 0, disbursements: [] });

  const loadReportData = async () => {
    setLoading(true);
    try {
      const [accs, fnds, lines, tb] = await Promise.all([
        getChartOfAccounts(),
        getFunds(),
        getVoucherLines(),
        calculateTrialBalance(asOfDate),
      ]);
      setAccounts(accs);
      setFunds(fnds);
      setTrialBalanceData(tb);

      // Compute Income Statement using O(1) account lookup
      const accMap = new Map(accs.map((a) => [a.id, a]));
      const postedLines = lines.filter((l: any) => {
        const txDate = l.finance_vouchers?.transaction_date || l.created_at?.slice(0, 10);
        const st = l.finance_vouchers?.status;
        return (st === "posted" || st === "reversed") && txDate >= dateFrom && txDate <= dateTo;
      });

      const incMap = new Map<number, number>();
      const expMap = new Map<number, number>();

      postedLines.forEach((l: any) => {
        const acc = accMap.get(l.account_id);
        if (!acc) return;
        if (acc.account_type === "income") {
          const cur = incMap.get(acc.id) || 0;
          incMap.set(acc.id, cur + (Number(l.credit || 0) - Number(l.debit || 0)));
        } else if (acc.account_type === "expense") {
          const cur = expMap.get(acc.id) || 0;
          expMap.set(acc.id, cur + (Number(l.debit || 0) - Number(l.credit || 0)));
        }
      });

      const incList = Array.from(incMap.entries())
        .map(([id, amount]) => {
          const a = accs.find((x) => x.id === id);
          return { code: a?.account_code || "", name: a?.account_name || "", amount };
        })
        .filter((x) => x.amount !== 0);

      const expList = Array.from(expMap.entries())
        .map(([id, amount]) => {
          const a = accs.find((x) => x.id === id);
          return { code: a?.account_code || "", name: a?.account_name || "", amount };
        })
        .filter((x) => x.amount !== 0);

      const totInc = incList.reduce((sum, i) => sum + i.amount, 0);
      const totExp = expList.reduce((sum, e) => sum + e.amount, 0);

      setIncomeStatement({
        incomes: incList,
        expenses: expList,
        totalIncome: totInc,
        totalExpense: totExp,
        netSurplus: totInc - totExp,
      });

      // Compute Balance Sheet as of date
      const asOfPosted = lines.filter((l: any) => {
        const txDate = l.finance_vouchers?.transaction_date || l.created_at?.slice(0, 10);
        const st = l.finance_vouchers?.status;
        return (st === "posted" || st === "reversed") && txDate <= asOfDate;
      });

      const bsMap = new Map<number, number>();
      let cumulativeIncome = 0;
      let cumulativeExpense = 0;
      asOfPosted.forEach((l: any) => {
        const acc = accMap.get(l.account_id);
        if (!acc) return;
        const cur = bsMap.get(acc.id) || 0;
        const d = Number(l.debit || 0);
        const c = Number(l.credit || 0);
        if (acc.account_type === "asset") {
          bsMap.set(acc.id, cur + (d - c));
        } else if (acc.account_type === "liability" || acc.account_type === "equity") {
          bsMap.set(acc.id, cur + (c - d));
        } else if (acc.account_type === "income") {
          cumulativeIncome += c - d;
        } else if (acc.account_type === "expense") {
          cumulativeExpense += d - c;
        }
      });

      const cumulativeSurplus = cumulativeIncome - cumulativeExpense;

      const astList = accs
        .filter((a) => a.account_type === "asset")
        .map((a) => ({ code: a.account_code, name: a.account_name, amount: bsMap.get(a.id) || 0 }))
        .filter((x) => x.amount !== 0);

      const liaList = accs
        .filter((a) => a.account_type === "liability")
        .map((a) => ({ code: a.account_code, name: a.account_name, amount: bsMap.get(a.id) || 0 }))
        .filter((x) => x.amount !== 0);

      const eqList = accs
        .filter((a) => a.account_type === "equity")
        .map((a) => ({ code: a.account_code, name: a.account_name, amount: bsMap.get(a.id) || 0 }))
        .filter((x) => x.amount !== 0);

      const totAst = astList.reduce((s, a) => s + a.amount, 0);
      const totLia = liaList.reduce((s, l) => s + l.amount, 0);
      const totEq = eqList.reduce((s, e) => s + e.amount, 0);

      setBalanceSheet({
        assets: astList,
        liabilities: liaList,
        equity: eqList,
        totalAssets: totAst,
        totalLiabilities: totLia,
        totalEquity: totEq + cumulativeSurplus,
        isBalanced: Math.abs(totAst - (totLia + totEq + cumulativeSurplus)) < 1.0,
      });

      // Compute Zakat Utilisation Report
      const zakatFund = fnds.find((f) => f.fund_type === "zakat");
      if (zakatFund) {
        let zRec = 0;
        let zDis = 0;
        const disList: any[] = [];

        asOfPosted.forEach((l: any) => {
          if (l.fund_id !== zakatFund.id) return;
          const acc = accMap.get(l.account_id);
          if (!acc) return;
          if (acc.account_type === "income") {
            zRec += Number(l.credit || 0) - Number(l.debit || 0);
          } else if (acc.account_type === "expense") {
            zDis += Number(l.debit || 0) - Number(l.credit || 0);
            disList.push({
              date: l.finance_vouchers?.transaction_date || l.created_at?.slice(0, 10),
              voucher_no: l.finance_vouchers?.voucher_no,
              purpose: l.description || acc.account_name,
              amount: Number(l.debit || 0),
            });
          }
        });

        setZakatReport({
          totalReceived: Math.max(0, zRec),
          totalDisbursed: Math.max(0, zDis),
          balanceRemaining: zRec - zDis,
          disbursements: disList,
        });
      }
    } catch (err: any) {
      addToast("error", "Report Error", err?.message || "Failed to compile financial reports.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReportData();
  }, [dateFrom, dateTo, asOfDate]);

  // Print Trial Balance / Statement
  const handlePrintTrialBalance = async () => {
    if (!trialBalanceData) return;
    try {
      const entries = trialBalanceData.items.map((item, idx) => ({
        line_id: idx + 1,
        voucher_id: 0,
        voucher_no: "-",
        voucher_type: "journal" as any,
        transaction_date: asOfDate,
        account_code: item.account_code,
        account_name: item.account_name,
        account_type: item.account_type as any,
        fund_name: null,
        description: `Trial Balance as of ${asOfDate}`,
        reference_no: null,
        payment_method: null,
        debit: item.debit_balance,
        credit: item.credit_balance,
        balance_after: 0,
      }));

      const reportData: LedgerReportData = {
        title: "OFFICIAL TRIAL BALANCE REPORT",
        report_no: `TB-${asOfDate.replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`,
        report_type: "trial_balance",
        date_from: "2020-01-01",
        date_to: asOfDate,
        opening_balance: 0,
        entries,
        total_debit: trialBalanceData.totalDebitBalance,
        total_credit: trialBalanceData.totalCreditBalance,
        closing_balance: 0,
        generated_at: new Date().toISOString(),
        generated_by: user?.name || "Finance Officer",
      };

      const { doc, blob } = await generateLedgerPDF(reportData, user?.name || "Auditor");
      openPDFInNewTab(doc, blob);

      // Save immutable snapshot to archive (no storage bucket required)
      await saveLedgerReportPrint(reportData, null, user?.id || null);
      addToast("success", "Trial Balance Archived", `Trial balance saved.`);
    } catch (err: any) {
      addToast("error", "Print Failed", err?.message || "Could not generate PDF.");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ─── Report Selection Tabs ─── */}
      <div className="neu-card p-3 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setActiveReport("trial_balance")}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeReport === "trial_balance" ? "neu-inset text-[#EAAA00]" : "neu-btn text-slate-600 dark:text-slate-300"
          }`}
        >
          1. Trial Balance
        </button>

        <button
          onClick={() => setActiveReport("income_statement")}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeReport === "income_statement" ? "neu-inset text-[#EAAA00]" : "neu-btn text-slate-600 dark:text-slate-300"
          }`}
        >
          2. Income & Expenditure
        </button>

        <button
          onClick={() => setActiveReport("balance_sheet")}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeReport === "balance_sheet" ? "neu-inset text-[#EAAA00]" : "neu-btn text-slate-600 dark:text-slate-300"
          }`}
        >
          3. Statement of Financial Position
        </button>

        <button
          onClick={() => setActiveReport("zakat_report")}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeReport === "zakat_report" ? "neu-inset text-[#EAAA00]" : "neu-btn text-slate-600 dark:text-slate-300"
          }`}
        >
          4. Zakat Utilisation Report
        </button>
      </div>

      {/* ─── Date Controls ─── */}
      <div className="neu-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {activeReport === "trial_balance" || activeReport === "balance_sheet" ? (
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500 font-medium">As of Date:</label>
              <input
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                className="neu-inset px-2.5 py-1.5 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl"
              />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500 font-medium">From:</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="neu-inset px-2.5 py-1.5 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl"
              />
              <label className="text-xs text-slate-500 font-medium">To:</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="neu-inset px-2.5 py-1.5 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl"
              />
            </div>
          )}
        </div>

        <button onClick={handlePrintTrialBalance} className={`${btnCls} text-xs py-2 px-3.5`}>
          <Printer size={14} />
          <span>Print Official Statement (PDF)</span>
        </button>
      </div>

      {/* ─── 1. TRIAL BALANCE VIEW ─── */}
      {activeReport === "trial_balance" && (
        <div className="neu-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-3">
            <div>
              <h3 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                Trial Balance (Double-Entry Verification)
              </h3>
              <p className="text-xs text-slate-500">
                As of {asOfDate}. Confirms that total debits equal total credits across all accounts.
              </p>
            </div>

            <div
              className={`p-2 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                trialBalanceData?.isBalanced
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
              }`}
            >
              <Scale size={16} />
              <span>
                {trialBalanceData?.isBalanced
                  ? "✓ PERFECTLY BALANCED"
                  : `UNBALANCED (${formatPKR(Math.abs((trialBalanceData?.totalDebitBalance || 0) - (trialBalanceData?.totalCreditBalance || 0)))})`}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/50 dark:border-[#38163f]/60 text-slate-500">
                  <th className="py-2.5 px-3 font-semibold w-24">Account #</th>
                  <th className="py-2.5 px-3 font-semibold">Account Title</th>
                  <th className="py-2.5 px-3 font-semibold">Classification</th>
                  <th className="py-2.5 px-3 font-semibold text-right text-emerald-600">Debit Balance (PKR)</th>
                  <th className="py-2.5 px-3 font-semibold text-right text-rose-600">Credit Balance (PKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/20 dark:divide-white/5">
                {trialBalanceData?.items.map((item) => (
                  <tr key={item.account_id} className="hover:bg-black/5 dark:hover:bg-white/5">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#EAAA00]">{item.account_code}</td>
                    <td className="py-2.5 px-3 text-[#3A0F34] dark:text-[#f6f1f7]">{item.account_name}</td>
                    <td className="py-2.5 px-3 uppercase text-slate-500 text-[10px]">{item.account_type}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {item.debit_balance > 0 ? formatPKR(item.debit_balance) : "-"}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                      {item.credit_balance > 0 ? formatPKR(item.credit_balance) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 dark:bg-slate-900/50 font-bold font-mono text-sm border-t-2 border-[#EAAA00]">
                <tr>
                  <td colSpan={3} className="py-3 px-3 uppercase text-slate-500">
                    Grand Totals:
                  </td>
                  <td className="py-3 px-3 text-right text-emerald-600">
                    {formatPKR(trialBalanceData?.totalDebitBalance)}
                  </td>
                  <td className="py-3 px-3 text-right text-rose-600">
                    {formatPKR(trialBalanceData?.totalCreditBalance)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ─── 2. STATEMENT OF INCOME & EXPENDITURE ─── */}
      {activeReport === "income_statement" && (
        <div className="neu-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-3">
            <div>
              <h3 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                Statement of Income & Expenditure
              </h3>
              <p className="text-xs text-slate-500">
                For the period {dateFrom} to {dateTo}
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-slate-500 uppercase block">Net Period Result</span>
              <span
                className={`text-base font-extrabold font-mono ${
                  incomeStatement.netSurplus >= 0 ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {incomeStatement.netSurplus >= 0 ? "Surplus: " : "Deficit: "}
                {formatPKR(Math.abs(incomeStatement.netSurplus))}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Income Side */}
            <div className="space-y-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold text-xs uppercase flex justify-between">
                <span>Income & Inflows (4000)</span>
                <span>{formatPKR(incomeStatement.totalIncome)}</span>
              </div>

              <div className="space-y-1.5">
                {incomeStatement.incomes.map((inc) => (
                  <div key={inc.code} className="neu-inset p-2.5 rounded-xl flex justify-between text-xs">
                    <span>
                      <strong className="font-mono text-[#EAAA00] mr-2">{inc.code}</strong>
                      {inc.name}
                    </span>
                    <span className="font-mono font-bold text-emerald-600">{formatPKR(inc.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Expense Side */}
            <div className="space-y-3">
              <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-700 dark:text-rose-300 font-bold text-xs uppercase flex justify-between">
                <span>Expenses & Disbursements (5000)</span>
                <span>{formatPKR(incomeStatement.totalExpense)}</span>
              </div>

              <div className="space-y-1.5">
                {incomeStatement.expenses.map((exp) => (
                  <div key={exp.code} className="neu-inset p-2.5 rounded-xl flex justify-between text-xs">
                    <span>
                      <strong className="font-mono text-[#EAAA00] mr-2">{exp.code}</strong>
                      {exp.name}
                    </span>
                    <span className="font-mono font-bold text-rose-600">{formatPKR(exp.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── 3. STATEMENT OF FINANCIAL POSITION (BALANCE SHEET) ─── */}
      {activeReport === "balance_sheet" && (
        <div className="neu-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-3">
            <div>
              <h3 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                Statement of Financial Position (Balance Sheet)
              </h3>
              <p className="text-xs text-slate-500">As of {asOfDate}</p>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-slate-500 uppercase block">Accounting Equation</span>
              <span className="text-xs font-mono font-bold text-[#EAAA00]">
                Assets = Liabilities + Accumulated Funds
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Assets */}
            <div className="space-y-3">
              <div className="p-2.5 rounded-xl bg-sky-500/10 text-sky-700 dark:text-sky-300 font-bold text-xs uppercase flex justify-between">
                <span>Assets (1000)</span>
                <span>{formatPKR(balanceSheet.totalAssets)}</span>
              </div>

              <div className="space-y-1.5">
                {balanceSheet.assets.map((ast) => (
                  <div key={ast.code} className="neu-inset p-2.5 rounded-xl flex justify-between text-xs">
                    <span>
                      <strong className="font-mono text-[#EAAA00] mr-2">{ast.code}</strong>
                      {ast.name}
                    </span>
                    <span className="font-mono font-bold">{formatPKR(ast.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Liabilities & Net Assets */}
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold text-xs uppercase flex justify-between">
                  <span>Liabilities (2000)</span>
                  <span>{formatPKR(balanceSheet.totalLiabilities)}</span>
                </div>
                {balanceSheet.liabilities.map((lia) => (
                  <div key={lia.code} className="neu-inset p-2.5 rounded-xl flex justify-between text-xs">
                    <span>
                      <strong className="font-mono text-[#EAAA00] mr-2">{lia.code}</strong>
                      {lia.name}
                    </span>
                    <span className="font-mono font-bold">{formatPKR(lia.amount)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-700 dark:text-purple-300 font-bold text-xs uppercase flex justify-between">
                  <span>Accumulated Funds & Equity (3000)</span>
                  <span>{formatPKR(balanceSheet.totalEquity)}</span>
                </div>
                <div className="neu-inset p-2.5 rounded-xl flex justify-between text-xs font-semibold">
                  <span>Retained Surplus / Reserve Funds</span>
                  <span className="font-mono">{formatPKR(balanceSheet.totalEquity)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── 4. ZAKAT UTILISATION REPORT ─── */}
      {activeReport === "zakat_report" && (
        <div className="neu-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-3">
            <div>
              <h3 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                Shariah Zakat Collection & Utilisation Report
              </h3>
              <p className="text-xs text-slate-500">
                Strict tracking of Zakat proceeds disbursed exclusively for life-saving Hemophilia treatment
              </p>
            </div>
            <Badge variant="primary">Strict Shariah Compliance</Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="neu-inset p-3.5 rounded-xl">
              <span className="text-[10px] text-slate-500 uppercase block">Total Zakat Received</span>
              <span className="text-base font-bold text-emerald-600 font-mono">
                {formatPKR(zakatReport.totalReceived)}
              </span>
            </div>
            <div className="neu-inset p-3.5 rounded-xl">
              <span className="text-[10px] text-slate-500 uppercase block">Total Zakat Disbursed</span>
              <span className="text-base font-bold text-rose-600 font-mono">
                {formatPKR(zakatReport.totalDisbursed)}
              </span>
            </div>
            <div className="neu-inset p-3.5 rounded-xl border-l-2 border-[#EAAA00]">
              <span className="text-[10px] text-[#EAAA00] uppercase font-bold block">
                Zakat Balance Remaining
              </span>
              <span className="text-base font-bold text-[#EAAA00] font-mono">
                {formatPKR(zakatReport.balanceRemaining)}
              </span>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7] mb-2">
              Audited Zakat Disbursements
            </h4>

            {zakatReport.disbursements.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No Zakat disbursements recorded in this period.
              </p>
            ) : (
              <div className="space-y-2">
                {zakatReport.disbursements.map((d, i) => (
                  <div key={i} className="neu-card p-3 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono text-[#EAAA00] mr-2 font-bold">{d.voucher_no}</span>
                      <span className="font-semibold">{d.purpose}</span>
                      <span className="text-[10px] text-slate-400 block">{d.date}</span>
                    </div>
                    <span className="font-mono font-bold text-rose-600">{formatPKR(d.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

