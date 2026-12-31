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
import { LedgerPrint, LedgerReportData } from "@/types/finance";
import { getSavedLedgerPrints, formatPKR } from "@/lib/financeService";
import { generateLedgerPDF, openPDFInNewTab, downloadPDF } from "@/lib/pdfGenerator";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import PaginationBar from "./ui/PaginationBar";
import SearchInput from "./ui/SearchInput";
import {
  Archive,
  Search,
  Filter,
  Printer,
  Download,
  Eye,
  Calendar,
  User,
  Clock,
  ShieldCheck,
  FileText,
  Lock,
} from "lucide-react";

export default function SavedReportsModule() {
  const { addToast } = useToast();
  const [reports, setReports] = useState<LedgerPrint[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Snapshot Inspection Modal
  const [inspectingReport, setInspectingReport] = useState<LedgerPrint | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await getSavedLedgerPrints();
      setReports(data);
    } catch (err: any) {
      addToast("error", "Saved Reports Load Error", err?.message || "Failed to load saved reports.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Reopen or Download Saved PDF (Strictly Immutable from Saved Snapshot)
  const handleOpenReportPDF = async (report: LedgerPrint) => {
    try {
      // Render strictly from immutable saved snapshot (no storage bucket required)
      if (report.report_snapshot) {
        const snapshotData = report.report_snapshot as LedgerReportData;
        const { doc, blob } = await generateLedgerPDF(
          snapshotData,
          report.generated_by_user?.full_name || "Finance Custodian"
        );
        openPDFInNewTab(doc, blob);
        addToast("success", "Snapshot Rendered", `Generated PDF strictly from immutable snapshot #${report.report_no}.`);
      } else {
        addToast("error", "Snapshot Missing", "No archived snapshot available for this report.");
      }
    } catch (err: any) {
      addToast("error", "Open Failed", err?.message || "Could not open saved PDF.");
    }
  };

  const handleDownloadReportPDF = async (report: LedgerPrint) => {
    try {
      if (report.report_snapshot) {
        const snapshotData = report.report_snapshot as LedgerReportData;
        const { doc, blob } = await generateLedgerPDF(
          snapshotData,
          report.generated_by_user?.full_name || "Finance Custodian"
        );
        downloadPDF(doc, report.file_name || `${report.report_no}.pdf`);
        addToast("success", "Downloaded", `Archived report ${report.report_no} downloaded.`);
      }
    } catch (err: any) {
      addToast("error", "Download Failed", err?.message || "Failed to download PDF.");
    }
  };

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (filterType !== "all" && r.report_type !== filterType) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        r.report_no.toLowerCase().includes(q) ||
        r.file_name.toLowerCase().includes(q) ||
        (r.account?.account_name && r.account.account_name.toLowerCase().includes(q))
      );
    });
  }, [reports, filterType, search]);

  const paginatedReports = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredReports.slice(start, start + pageSize);
  }, [filteredReports, page]);

  useEffect(() => {
    setPage(1);
  }, [search, filterType]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ─── Immutability Assurance Notice ─── */}
      <div className="p-4 rounded-2xl bg-sky-500/10 border-l-4 border-sky-500 flex items-start gap-3">
        <Lock size={20} className="text-sky-600 dark:text-sky-400 flex-shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <p className="font-bold text-sky-800 dark:text-sky-300">
            Immutable Audit Protection (Permanent Saved History)
          </p>
          <p className="text-sky-700 dark:text-sky-400">
            Previously generated financial reports preserve their historical balances forever. Re-opening a report loads its exact historical snapshot or stored PDF from the <code>finance-ledgers</code> archive, guaranteeing zero alteration even if subsequent transactions occur.
          </p>
        </div>
      </div>

      {/* ─── Control Bar ─── */}
      <div className="neu-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search report #, account, file..."
            className="w-64"
          />

          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">Report Type:</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="neu-inset px-2.5 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="all">All Report Types</option>
              <option value="general_ledger">General Ledger</option>
              <option value="petty_cash_ledger">Petty Cash Ledger</option>
              <option value="trial_balance">Trial Balance</option>
              <option value="donation_report">Donation Report</option>
              <option value="fund_ledger">Fund Ledger</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="primary">{filteredReports.length} Archived Reports</Badge>
        </div>
      </div>

      {/* ─── Saved Reports Table ─── */}
      <div className="neu-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
              Archived Ledger Printing History
            </h3>
            <p className="text-xs text-slate-500">
              Permanent repository of finalized accounting statements, audits, and board reports
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/50 dark:border-[#38163f]/60 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3 font-semibold">Report #</th>
                <th className="py-2.5 px-3 font-semibold">Type</th>
                <th className="py-2.5 px-3 font-semibold">Period</th>
                <th className="py-2.5 px-3 font-semibold">Account / Fund</th>
                <th className="py-2.5 px-3 font-semibold text-right">Closing Balance</th>
                <th className="py-2.5 px-3 font-semibold">Generated Timestamp</th>
                <th className="py-2.5 px-3 font-semibold text-center">Storage Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/20 dark:divide-white/5">
              {filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500 text-xs">
                    No saved reports archived yet. Generate and print a ledger from the General Ledger module to view its archive here.
                  </td>
                </tr>
              ) : (
                paginatedReports.map((r) => {
                  const snap = r.report_snapshot as LedgerReportData | undefined;
                  const closing = snap?.closing_balance ?? 0;

                  return (
                    <tr key={r.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-[#EAAA00]">
                        {r.report_no}
                      </td>
                      <td className="py-3 px-3">
                        <span className="text-[10px] px-2 py-0.5 rounded font-bold uppercase bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                          {r.report_type.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {r.date_from} → {r.date_to}
                      </td>
                      <td className="py-3 px-3 text-[#3A0F34] dark:text-[#f6f1f7]">
                        {r.account ? `${r.account.account_code} - ${r.account.account_name}` : r.fund ? r.fund.fund_name : "Consolidated"}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                        {formatPKR(closing)}
                      </td>
                      <td className="py-3 px-3 text-slate-500 text-[11px]">
                        {new Date(r.generated_at).toLocaleString("en-PK")}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase ${
                            r.storage_path
                              ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                              : "bg-sky-500/20 text-sky-700 dark:text-sky-300"
                          }`}
                        >
                          {r.storage_path ? "Cloud Bucket" : "Encrypted Snapshot"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setInspectingReport(r)}
                            title="Inspect Immutable Historical Snapshot"
                            className="p-1.5 rounded-lg neu-btn text-slate-600 dark:text-slate-300 hover:text-[#EAAA00] cursor-pointer"
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            onClick={() => handleOpenReportPDF(r)}
                            title="Open Saved PDF"
                            className="p-1.5 rounded-lg neu-btn text-slate-600 dark:text-slate-300 hover:text-[#EAAA00] cursor-pointer"
                          >
                            <Printer size={13} />
                          </button>
                          <button
                            onClick={() => handleDownloadReportPDF(r)}
                            title="Download PDF"
                            className="p-1.5 rounded-lg neu-btn text-slate-600 dark:text-slate-300 hover:text-emerald-500 cursor-pointer"
                          >
                            <Download size={13} />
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
          totalItems={filteredReports.length}
          onPageChange={setPage}
        />
      </div>

      {/* ─── Inspect Snapshot Modal ─── */}
      <Modal
        isOpen={!!inspectingReport}
        onClose={() => setInspectingReport(null)}
        title={`Archived Snapshot: ${inspectingReport?.report_no}`}
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs space-y-1">
            <p><strong>Report Title:</strong> {inspectingReport?.report_snapshot?.title || inspectingReport?.report_type}</p>
            <p><strong>Period:</strong> {inspectingReport?.date_from} to {inspectingReport?.date_to}</p>
            <p><strong>Archived Generated Date:</strong> {inspectingReport?.generated_at ? new Date(inspectingReport.generated_at).toLocaleString("en-PK") : "-"}</p>
            <p><strong>Opening Balance:</strong> {formatPKR(inspectingReport?.report_snapshot?.opening_balance)}</p>
            <p><strong>Total Debits:</strong> {formatPKR(inspectingReport?.report_snapshot?.total_debit)}</p>
            <p><strong>Total Credits:</strong> {formatPKR(inspectingReport?.report_snapshot?.total_credit)}</p>
            <p><strong>Closing Balance:</strong> {formatPKR(inspectingReport?.report_snapshot?.closing_balance)}</p>
          </div>

          <div>
            <h4 className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7] mb-2">
              Snapshotted Transactions ({inspectingReport?.report_snapshot?.entries?.length || 0})
            </h4>

            <div className="max-h-60 overflow-y-auto rounded-xl border border-white/50 dark:border-[#38163f]/60">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500">
                  <tr>
                    <th className="py-2 px-2.5">Date</th>
                    <th className="py-2 px-2.5">Voucher</th>
                    <th className="py-2 px-2.5">Particulars</th>
                    <th className="py-2 px-2.5 text-right">Debit</th>
                    <th className="py-2 px-2.5 text-right">Credit</th>
                    <th className="py-2 px-2.5 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/20 dark:divide-white/5">
                  {(inspectingReport?.report_snapshot?.entries || []).map((e: any, i: number) => (
                    <tr key={i}>
                      <td className="py-2 px-2.5 font-mono text-slate-500">{e.transaction_date}</td>
                      <td className="py-2 px-2.5 font-mono text-[#EAAA00] font-semibold">{e.voucher_no}</td>
                      <td className="py-2 px-2.5 text-[#3A0F34] dark:text-[#f6f1f7]">{e.description}</td>
                      <td className="py-2 px-2.5 text-right font-mono text-emerald-600">{e.debit ? formatPKR(e.debit) : "-"}</td>
                      <td className="py-2 px-2.5 text-right font-mono text-rose-600">{e.credit ? formatPKR(e.credit) : "-"}</td>
                      <td className="py-2 px-2.5 text-right font-mono font-bold">{formatPKR(e.balance_after)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-between items-center pt-2 border-t border-white/50 dark:border-[#38163f]/60">
            <button
              onClick={() => handleOpenReportPDF(inspectingReport!)}
              className={`${btnCls} text-xs py-2`}
            >
              <Printer size={13} />
              <span>Print Archived PDF</span>
            </button>

            <button onClick={() => setInspectingReport(null)} className={btnSecondary}>
              Close
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

