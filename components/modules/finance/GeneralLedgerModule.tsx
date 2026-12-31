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
  ChartOfAccount,
  FinanceFund,
  LedgerReportData,
  FinanceVoucher,
} from "@/types/finance";
import {
  getChartOfAccounts,
  getFunds,
  calculateGeneralLedger,
  saveLedgerReportPrint,
  formatPKR,
  downloadLedgerTemplateCSV,
  downloadLedgerTemplateExcel,
  validateLedgerImportRows,
  commitImportedLedgerVouchers,
  RawLedgerImportRow,
  LedgerImportValidationResult,
} from "@/lib/financeService";
import { generateLedgerPDF, openPDFInNewTab, downloadPDF } from "@/lib/pdfGenerator";
import { useAuth } from "@/context/auth";
import SearchInput from "./ui/SearchInput";
import PaginationBar from "./ui/PaginationBar";
import ExcelJS from "exceljs";
import Papa from "papaparse";
import {
  Landmark,
  Search,
  Filter,
  Printer,
  Download,
  FileSpreadsheet,
  Calendar,
  ExternalLink,
  RefreshCw,
  Archive,
  Upload,
  FileUp,
  CheckCircle2,
  AlertCircle,
  X,
  ChevronDown,
  Layers,
} from "lucide-react";

interface GeneralLedgerModuleProps {
  initialAccountId?: number | null;
  initialFundId?: number | null;
  onViewVoucher?: (voucher: FinanceVoucher) => void;
}

export default function GeneralLedgerModule({
  initialAccountId = null,
  initialFundId = null,
  onViewVoucher,
}: GeneralLedgerModuleProps) {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [funds, setFunds] = useState<FinanceFund[]>([]);
  const [loading, setLoading] = useState(true);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  // Import Modal & Template State
  const [showImportModal, setShowImportModal] = useState(false);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [parsingFile, setParsingFile] = useState(false);
  const [committingImport, setCommittingImport] = useState(false);
  const [validationResult, setValidationResult] = useState<LedgerImportValidationResult | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>("");

  // Filters
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    initialAccountId ? String(initialAccountId) : "all"
  );
  const [selectedFundId, setSelectedFundId] = useState<string>(
    initialFundId ? String(initialFundId) : "all"
  );
  const [dateFrom, setDateFrom] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)
  );
  const [dateTo, setDateTo] = useState(new Date().toISOString().slice(0, 10));
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  // Ledger Output
  const [ledgerData, setLedgerData] = useState<LedgerReportData | null>(null);

  // Sync drilldown props from Funds / Bank Accounts
  useEffect(() => {
    setSelectedAccountId(initialAccountId ? String(initialAccountId) : "all");
  }, [initialAccountId]);

  useEffect(() => {
    setSelectedFundId(initialFundId ? String(initialFundId) : "all");
  }, [initialFundId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [accs, fnds] = await Promise.all([getChartOfAccounts(), getFunds()]);
      setAccounts(accs);
      setFunds(fnds);

      const accId =
        selectedAccountId && selectedAccountId !== "all" ? Number(selectedAccountId) : null;

      const l = await calculateGeneralLedger(
        accId,
        selectedFundId === "all" ? null : Number(selectedFundId),
        dateFrom,
        dateTo
      );
      setLedgerData(l);
    } catch (err: any) {
      addToast("error", "Ledger Error", err?.message || "Failed to calculate General Ledger.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedAccountId, selectedFundId, dateFrom, dateTo]);

  // Generate & Save Immutable PDF Report (Direct snapshot, no storage bucket required)
  const handleGenerateAndSavePDF = async () => {
    if (!ledgerData) return;
    setGeneratingPdf(true);
    try {
      const { doc, blob } = await generateLedgerPDF(ledgerData, user?.name || "Finance Officer");

      // Save immutable snapshot to ledger_prints table
      const saveRes = await saveLedgerReportPrint(
        ledgerData,
        null,
        user?.id || null
      );

      // Open printable preview in browser
      openPDFInNewTab(doc, blob);

      if (saveRes.success) {
        addToast(
          "success",
          "Report Saved & Archived",
          `Report #${ledgerData.report_no} archived to permanent printing history.`
        );
      }
    } catch (err: any) {
      addToast("error", "PDF Generation Error", err?.message || "Could not generate PDF report.");
    } finally {
      setGeneratingPdf(false);
    }
  };

  // Handle File Upload for Ledger Import (.csv or .xlsx)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setParsingFile(true);
    setUploadedFileName(file.name);
    setValidationResult(null);

    try {
      const extension = file.name.split(".").pop()?.toLowerCase();
      let rawRows: RawLedgerImportRow[] = [];

      if (extension === "csv") {
        const text = await file.text();
        const parsed = Papa.parse(text, {
          header: true,
          skipEmptyLines: "greedy",
          transformHeader: (h) =>
            h.trim().toLowerCase().replace(/\s+/g, "_").replace(/#/g, "no"),
        });

        rawRows = (parsed.data as any[]).map((row) => ({
          voucher_group: row.voucher_group || row.group || row.voucher_no || row.ref_no || "V1",
          transaction_date: row.transaction_date || row.date,
          voucher_type: row.voucher_type || row.type || "journal",
          account_code: String(row.account_code || row.code || "").trim(),
          fund_name: row.fund_name || row.fund,
          description: row.description || row.particulars || row.desc || "",
          debit: parseFloat(String(row.debit || 0).replace(/[^0-9.-]+/g, "")) || 0,
          credit: parseFloat(String(row.credit || 0).replace(/[^0-9.-]+/g, "")) || 0,
          reference_no: row.reference_no || row.ref || row.reference || "",
        }));
      } else if (extension === "xlsx" || extension === "xls") {
        const buffer = await file.arrayBuffer();
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(buffer);
        const worksheet = workbook.worksheets[0];

        if (!worksheet) {
          throw new Error("No worksheets found in uploaded Excel file.");
        }

        const headers: string[] = [];
        worksheet.getRow(1).eachCell((cell, colNum) => {
          headers[colNum] = String(cell.value || "")
            .trim()
            .toLowerCase()
            .replace(/\s+/g, "_")
            .replace(/#/g, "no");
        });

        worksheet.eachRow((row, rowNumber) => {
          if (rowNumber === 1) return; // header
          const rowObj: Record<string, any> = {};
          row.eachCell((cell, colNum) => {
            const h = headers[colNum];
            if (h) rowObj[h] = cell.value;
          });

          rawRows.push({
            voucher_group: rowObj.voucher_group || rowObj.group || rowObj.voucher_no || `V${rowNumber - 1}`,
            transaction_date: rowObj.transaction_date || rowObj.date,
            voucher_type: rowObj.voucher_type || rowObj.type || "journal",
            account_code: String(rowObj.account_code || rowObj.code || "").trim(),
            fund_name: rowObj.fund_name || rowObj.fund,
            description: rowObj.description || rowObj.particulars || rowObj.desc || "",
            debit: parseFloat(String(rowObj.debit || 0).replace(/[^0-9.-]+/g, "")) || 0,
            credit: parseFloat(String(rowObj.credit || 0).replace(/[^0-9.-]+/g, "")) || 0,
            reference_no: rowObj.reference_no || rowObj.ref || rowObj.reference || "",
          });
        });
      } else {
        throw new Error("Unsupported format. Please upload a .csv or .xlsx Excel file.");
      }

      if (rawRows.length === 0) {
        throw new Error("No data rows detected in the uploaded file.");
      }

      const validated = await validateLedgerImportRows(rawRows);
      setValidationResult(validated);

      if (validated.valid) {
        addToast(
          "success",
          "File Parsed Successfully",
          `Found ${validated.totalVouchers} balanced vouchers (${formatPKR(validated.totalDebit)} debit/credit).`
        );
      } else {
        addToast(
          "warning",
          "Validation Warnings",
          `Found ${validated.errors.length} issue(s) in the uploaded template. Please review below.`
        );
      }
    } catch (err: any) {
      addToast("error", "File Parse Error", err?.message || "Could not read file.");
    } finally {
      setParsingFile(false);
      e.target.value = "";
    }
  };

  const handleCommitImport = async () => {
    if (!validationResult || !validationResult.valid) return;
    setCommittingImport(true);
    try {
      const res = await commitImportedLedgerVouchers(validationResult, user?.id);
      if (res.success) {
        addToast(
          "success",
          "Ledger Imported & Posted",
          `Successfully posted ${res.createdCount} vouchers to the General Ledger.`
        );
        setShowImportModal(false);
        setValidationResult(null);
        setUploadedFileName("");
        loadData();
      } else {
        addToast("error", "Import Error", res.errors.join("; ") || "Failed to commit vouchers.");
      }
    } catch (err: any) {
      addToast("error", "Import Failed", err?.message || "Error committing ledger transactions.");
    } finally {
      setCommittingImport(false);
    }
  };

  // Export to Excel
  const handleExportExcel = async () => {
    if (!ledgerData) return;
    try {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = "UMEED Welfare Foundation";
      const sheet = workbook.addWorksheet("General Ledger");

      sheet.addRow(["UMEED WELFARE FOUNDATION - GENERAL LEDGER REPORT"]);
      sheet.addRow([`Report No: ${ledgerData.report_no}`]);
      sheet.addRow([`Period: ${ledgerData.date_from} to ${ledgerData.date_to}`]);
      sheet.addRow([
        `Account: ${ledgerData.account ? `${ledgerData.account.account_code} - ${ledgerData.account.account_name}` : "All"}`,
      ]);
      sheet.addRow([`Fund: ${ledgerData.fund ? ledgerData.fund.fund_name : "All"}`]);
      sheet.addRow([`Opening Balance: ${ledgerData.opening_balance}`]);
      sheet.addRow([]);

      sheet.addRow([
        "Date",
        "Voucher #",
        "Type",
        "Account Code",
        "Account Name",
        "Fund",
        "Particulars / Description",
        "Debit (PKR)",
        "Credit (PKR)",
        "Balance (PKR)",
      ]);

      ledgerData.entries.forEach((e) => {
        sheet.addRow([
          e.transaction_date,
          e.voucher_no,
          e.voucher_type.toUpperCase(),
          e.account_code,
          e.account_name,
          e.fund_name || "-",
          e.description,
          e.debit || 0,
          e.credit || 0,
          e.balance_after || 0,
        ]);
      });

      sheet.addRow([]);
      sheet.addRow([
        "TOTALS",
        "",
        "",
        "",
        "",
        "",
        "",
        ledgerData.total_debit,
        ledgerData.total_credit,
        ledgerData.closing_balance,
      ]);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${ledgerData.report_no}_General_Ledger.xlsx`;
      a.click();
      URL.revokeObjectURL(url);

      addToast("success", "Excel Exported", "General Ledger spreadsheet downloaded.");
    } catch (err: any) {
      addToast("error", "Excel Export Failed", err?.message || "Could not export ledger.");
    }
  };

  // Filtered transactions by search query
  const filteredEntries = useMemo(() => {
    if (!ledgerData) return [];
    if (!search.trim()) return ledgerData.entries;
    const q = search.toLowerCase();
    return ledgerData.entries.filter(
      (e) =>
        e.voucher_no.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        (e.reference_no && e.reference_no.toLowerCase().includes(q))
    );
  }, [ledgerData, search]);

  const paginatedEntries = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredEntries.slice(start, start + pageSize);
  }, [filteredEntries, page]);

  useEffect(() => {
    setPage(1);
  }, [search, selectedAccountId, selectedFundId, dateFrom, dateTo]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ─── Filter Bar ─── */}
      <div className="neu-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Account Selector */}
          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">Account:</label>
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="neu-inset px-3 py-2 text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="all">All Accounts Combined (Full Ledger)</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.account_code} - {a.account_name} ({a.account_type.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          {/* Fund Selector */}
          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">Fund:</label>
            <select
              value={selectedFundId}
              onChange={(e) => setSelectedFundId(e.target.value)}
              className="neu-inset px-2.5 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="all">All Funds Combined</option>
              {funds.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.fund_name} {f.is_restricted ? "★" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Date Range */}
          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">From:</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="neu-inset px-2.5 py-1.5 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">To:</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="neu-inset px-2.5 py-1.5 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            />
          </div>

          {(selectedAccountId !== "all" || selectedFundId !== "all" || search !== "") && (
            <button
              type="button"
              onClick={() => {
                setSelectedAccountId("all");
                setSelectedFundId("all");
                setSearch("");
              }}
              className="px-2.5 py-1.5 rounded-xl neu-btn text-[11px] font-semibold text-[#EAAA00] cursor-pointer"
            >
              Show All Ledger
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Template Download Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowTemplateMenu(!showTemplateMenu)}
              className={`${btnGhost} text-xs py-2 px-3 flex items-center gap-1.5`}
              title="Download standard ledger import templates"
            >
              <Download size={14} className="text-[#EAAA00]" />
              <span>Template</span>
              <ChevronDown size={12} className="opacity-70" />
            </button>

            {showTemplateMenu && (
              <div className="absolute right-0 mt-1 w-52 bg-white dark:bg-[#2b102e] rounded-xl shadow-xl border border-slate-200 dark:border-white/10 py-1.5 z-30 animate-in fade-in zoom-in-95 duration-150">
                <button
                  onClick={() => {
                    downloadLedgerTemplateExcel();
                    setShowTemplateMenu(false);
                    addToast("success", "Template Downloaded", "Excel (.xlsx) import template downloaded.");
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 flex items-center gap-2"
                >
                  <FileSpreadsheet size={14} className="text-emerald-500" />
                  <span>Download Excel (.xlsx)</span>
                </button>
                <button
                  onClick={() => {
                    downloadLedgerTemplateCSV();
                    setShowTemplateMenu(false);
                    addToast("success", "Template Downloaded", "CSV import template downloaded.");
                  }}
                  className="w-full px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 flex items-center gap-2"
                >
                  <Download size={14} className="text-sky-500" />
                  <span>Download CSV (.csv)</span>
                </button>
              </div>
            )}
          </div>

          {/* Upload Ledger Button */}
          <button
            onClick={() => setShowImportModal(true)}
            className={`${btnSecondary} text-xs py-2 px-3 flex items-center gap-1.5`}
            title="Upload CSV or Excel ledger vouchers"
          >
            <Upload size={14} className="text-[#EAAA00]" />
            <span>Upload Ledger</span>
          </button>

          <button
            onClick={handleExportExcel}
            className={`${btnGhost} text-xs py-2 px-3 flex items-center gap-1.5`}
          >
            <FileSpreadsheet size={14} className="text-emerald-500" />
            <span>Excel</span>
          </button>

          <button
            onClick={handleGenerateAndSavePDF}
            disabled={generatingPdf}
            className={`${btnCls} text-xs py-2 px-3.5 flex items-center gap-1.5`}
          >
            <Printer size={14} />
            <span>{generatingPdf ? "Archiving..." : "Print & Save PDF"}</span>
          </button>
        </div>
      </div>

      {/* ─── Ledger Header Summary Strip ─── */}
      <div className="neu-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/50 dark:border-[#38163f]/60 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Landmark size={18} className="text-[#EAAA00]" />
              <h3 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                {ledgerData?.title}
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Source of truth: Posted accounting entries between {ledgerData?.date_from} and {ledgerData?.date_to}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search transactions..."
              className="w-56"
            />
          </div>
        </div>

        {/* 4 Balances KPI Boxes */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="neu-inset p-3 rounded-xl">
            <span className="text-[10px] text-slate-500 uppercase block">Opening Balance</span>
            <span className="text-sm font-extrabold text-[#3A0F34] dark:text-[#f6f1f7] font-mono">
              {formatPKR(ledgerData?.opening_balance)}
            </span>
          </div>

          <div className="neu-inset p-3 rounded-xl">
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 uppercase font-semibold block">
              Total Period Debit
            </span>
            <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
              {formatPKR(ledgerData?.total_debit)}
            </span>
          </div>

          <div className="neu-inset p-3 rounded-xl">
            <span className="text-[10px] text-rose-600 dark:text-rose-400 uppercase font-semibold block">
              Total Period Credit
            </span>
            <span className="text-sm font-extrabold text-rose-600 dark:text-rose-400 font-mono">
              {formatPKR(ledgerData?.total_credit)}
            </span>
          </div>

          <div className="neu-inset p-3 rounded-xl border-l-2 border-[#EAAA00]">
            <span className="text-[10px] text-[#EAAA00] uppercase font-bold block">
              Closing Balance
            </span>
            <span className="text-sm font-extrabold text-[#EAAA00] font-mono">
              {formatPKR(ledgerData?.closing_balance)}
            </span>
          </div>
        </div>

        {/* ─── Transactions Table ─── */}
        <div className="overflow-x-auto pt-2">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/50 dark:border-[#38163f]/60 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Voucher #</th>
                <th className="py-2.5 px-3 font-semibold">Type</th>
                <th className="py-2.5 px-3 font-semibold">Account</th>
                <th className="py-2.5 px-3 font-semibold">Description / Particulars</th>
                <th className="py-2.5 px-3 font-semibold">Fund Allocation</th>
                <th className="py-2.5 px-3 font-semibold text-right text-emerald-600">Debit (PKR)</th>
                <th className="py-2.5 px-3 font-semibold text-right text-rose-600">Credit (PKR)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Running Balance</th>
                <th className="py-2.5 px-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/20 dark:divide-white/5">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-500 text-xs">
                    No posted ledger transactions found for this period and filter selection.
                  </td>
                </tr>
              ) : (
                paginatedEntries.map((e) => (
                  <tr key={e.line_id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {e.transaction_date}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-[#EAAA00]">
                      {e.voucher_no}
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-[10px] px-1.5 py-0.5 rounded font-bold uppercase bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                        {e.voucher_type}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {e.account_code ? `${e.account_code} - ${e.account_name}` : e.account_name}
                    </td>
                    <td className="py-3 px-3 text-[#3A0F34] dark:text-[#f6f1f7]">
                      {e.description}
                      {e.reference_no && (
                        <span className="text-[10px] text-slate-400 block font-mono">
                          Ref: {e.reference_no}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {e.fund_name || "-"}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      {e.debit > 0 ? formatPKR(e.debit) : "-"}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-rose-600 dark:text-rose-400">
                      {e.credit > 0 ? formatPKR(e.credit) : "-"}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                      {formatPKR(e.balance_after)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {onViewVoucher && (
                        <button
                          onClick={() => onViewVoucher({ id: e.voucher_id, voucher_no: e.voucher_no } as any)}
                          className="text-[11px] text-[#EAAA00] hover:underline cursor-pointer"
                        >
                          View Voucher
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
          totalItems={filteredEntries.length}
          onPageChange={setPage}
        />
      </div>

      {/* ─── Upload Ledger Vouchers Modal ─── */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="neu-card max-w-3xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-3">
              <div className="flex items-center gap-2">
                <FileUp size={20} className="text-[#EAAA00]" />
                <div>
                  <h3 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                    Import General Ledger Entries
                  </h3>
                  <p className="text-xs text-slate-500">
                    Upload a completed CSV or Excel template to batch-post accounting vouchers
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowImportModal(false);
                  setValidationResult(null);
                  setUploadedFileName("");
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            {/* Upload Zone */}
            <div className="neu-inset p-5 rounded-2xl space-y-3 text-center border-2 border-dashed border-[#EAAA00]/40">
              <Upload size={28} className="mx-auto text-[#EAAA00] opacity-80" />
              <div>
                <label className="cursor-pointer">
                  <span className={`${btnCls} text-xs py-2 px-4 inline-flex items-center gap-1.5`}>
                    <FileUp size={14} />
                    Choose File (.xlsx or .csv)
                  </span>
                  <input
                    type="file"
                    accept=".csv, .xlsx, .xls"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                {uploadedFileName && (
                  <p className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] mt-2">
                    Selected: {uploadedFileName}
                  </p>
                )}
                <p className="text-[11px] text-slate-500 mt-1">
                  Supports CSV and Microsoft Excel (.xlsx) formats with balanced debit/credit rows.
                </p>
              </div>

              {/* Template Download Links */}
              <div className="pt-2 border-t border-white/40 dark:border-white/5 flex items-center justify-center gap-4 text-xs">
                <span className="text-slate-400 text-[11px]">Need a blank template?</span>
                <button
                  type="button"
                  onClick={() => downloadLedgerTemplateExcel()}
                  className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline flex items-center gap-1"
                >
                  <FileSpreadsheet size={12} />
                  Download Excel Template
                </button>
                <button
                  type="button"
                  onClick={() => downloadLedgerTemplateCSV()}
                  className="text-sky-600 dark:text-sky-400 font-semibold hover:underline flex items-center gap-1"
                >
                  <Download size={12} />
                  Download CSV Template
                </button>
              </div>
            </div>

            {/* Parsing Indicator */}
            {parsingFile && (
              <div className="text-center py-4 space-y-2">
                <RefreshCw size={20} className="animate-spin mx-auto text-[#EAAA00]" />
                <p className="text-xs text-slate-500">Parsing and validating accounting rows...</p>
              </div>
            )}

            {/* Validation Results & Preview */}
            {validationResult && (
              <div className="space-y-4">
                {/* Status Alert Banner */}
                {validationResult.valid ? (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0" />
                    <div>
                      <span className="font-bold">Validation Passed!</span> Ready to import{" "}
                      <strong>{validationResult.totalVouchers}</strong> balanced voucher(s). Total
                      Debit: <strong>{formatPKR(validationResult.totalDebit)}</strong> | Total Credit:{" "}
                      <strong>{formatPKR(validationResult.totalCredit)}</strong>.
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-1.5 text-xs text-rose-800 dark:text-rose-300">
                    <div className="flex items-center gap-2 font-bold">
                      <AlertCircle size={16} className="text-rose-600 flex-shrink-0" />
                      <span>Validation Errors Detected ({validationResult.errors.length}):</span>
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 text-[11px] pl-2 max-h-32 overflow-y-auto">
                      {validationResult.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Vouchers Preview List */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7] flex items-center gap-1.5">
                    <Layers size={14} className="text-[#EAAA00]" />
                    Parsed Vouchers Preview ({validationResult.vouchers.length}):
                  </h4>

                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {validationResult.vouchers.map((v, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl neu-inset space-y-2 text-xs border border-white/40 dark:border-white/5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                              Group: {v.group}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded bg-[#EAAA00]/20 text-[#EAAA00] font-bold uppercase">
                              {v.type}
                            </span>
                            <span className="text-[11px] text-slate-500">Date: {v.date}</span>
                            {v.referenceNo && (
                              <span className="text-[11px] text-slate-400 font-mono">
                                Ref: {v.referenceNo}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs">
                              {formatPKR(v.totalDebit)}
                            </span>
                            {v.isBalanced ? (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-600 font-bold">
                                Balanced
                              </span>
                            ) : (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-600 font-bold">
                                Unbalanced
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Line breakdown */}
                        <div className="space-y-1 pt-1 border-t border-slate-200/50 dark:border-white/5 text-[11px]">
                          {v.lines.map((l, lIdx) => (
                            <div key={lIdx} className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                              <span>
                                {l.account_code} - {l.account_name} ({l.description})
                              </span>
                              <div className="font-mono">
                                {l.debit > 0 && (
                                  <span className="text-emerald-600 font-semibold mr-3">
                                    Dr: {formatPKR(l.debit)}
                                  </span>
                                )}
                                {l.credit > 0 && (
                                  <span className="text-rose-600 font-semibold">
                                    Cr: {formatPKR(l.credit)}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/50 dark:border-[#38163f]/60">
              <button
                type="button"
                onClick={() => {
                  setShowImportModal(false);
                  setValidationResult(null);
                  setUploadedFileName("");
                }}
                className={`${btnGhost} text-xs py-2 px-4`}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleCommitImport}
                disabled={!validationResult || !validationResult.valid || committingImport}
                className={`${btnCls} text-xs py-2.5 px-5 flex items-center gap-2 font-bold`}
              >
                {committingImport ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Posting to Ledger...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={14} />
                    <span>
                      Post & Commit {validationResult?.totalVouchers || 0} Voucher(s)
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

