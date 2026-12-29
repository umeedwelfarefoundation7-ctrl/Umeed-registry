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
  FinanceDonation,
  FinanceDonor,
  FinanceFund,
  ChartOfAccount,
  DonationType,
  PaymentMethod,
  FinanceVoucher,
} from "@/types/finance";
import {
  getDonations,
  getDonors,
  getFunds,
  getChartOfAccounts,
  createDonation,
  CreateDonationPayload,
  formatPKR,
} from "@/lib/financeService";
import PaginationBar from "./ui/PaginationBar";
import SearchInput from "./ui/SearchInput";
import { generateDonationReceiptPDF, openPDFInNewTab, downloadPDF } from "@/lib/pdfGenerator";
import { useAuth } from "@/context/auth";
import {
  Search,
  Plus,
  Printer,
  Download,
  FileText,
  User,
  Heart,
  Calendar,
  Filter,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

interface DonationModuleProps {
  onViewVoucher?: (voucher: FinanceVoucher) => void;
  isOpenReceiveModal?: boolean;
  onCloseReceiveModal?: () => void;
}

export default function DonationModule({
  onViewVoucher,
  isOpenReceiveModal = false,
  onCloseReceiveModal,
}: DonationModuleProps) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [donations, setDonations] = useState<FinanceDonation[]>([]);
  const [donors, setDonors] = useState<FinanceDonor[]>([]);
  const [funds, setFunds] = useState<FinanceFund[]>([]);
  const [cashBankAccounts, setCashBankAccounts] = useState<ChartOfAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterFund, setFilterFund] = useState<string>("all");
  const [filterMethod, setFilterMethod] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Modal State
  const [showModal, setShowModal] = useState(isOpenReceiveModal);

  // Form State
  const [formDonorId, setFormDonorId] = useState<string>("new");
  const [formDonorName, setFormDonorName] = useState("");
  const [formDonorPhone, setFormDonorPhone] = useState("");
  const [formDonorEmail, setFormDonorEmail] = useState("");
  const [formDonorCnic, setFormDonorCnic] = useState("");
  const [formIsAnonymous, setFormIsAnonymous] = useState(false);
  const [formDonationType, setFormDonationType] = useState<DonationType>("general");
  const [formFundId, setFormFundId] = useState<string>("");
  const [formAmount, setFormAmount] = useState<string>("");
  const [formPaymentMethod, setFormPaymentMethod] = useState<PaymentMethod>("cash");
  const [formReceivingAccountId, setFormReceivingAccountId] = useState<string>("");
  const [formDate, setFormDate] = useState(new Date().toISOString().slice(0, 10));
  const [formReferenceNo, setFormReferenceNo] = useState("");
  const [formProjectName, setFormProjectName] = useState("");
  const [formNotes, setFormNotes] = useState("");

  useEffect(() => {
    if (isOpenReceiveModal) setShowModal(true);
  }, [isOpenReceiveModal]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [dData, donorData, fData, accData] = await Promise.all([
        getDonations(),
        getDonors(),
        getFunds(),
        getChartOfAccounts(),
      ]);
      setDonations(dData);
      setDonors(donorData);
      setFunds(fData);
      const liquidAccs = accData.filter(
        (a) =>
          a.is_active &&
          a.account_type === "asset" &&
          (a.account_code.startsWith("1001") || a.account_code.startsWith("1003"))
      );
      setCashBankAccounts(liquidAccs);
      const cashAcc = liquidAccs.find((a) => a.account_code === "1001") || liquidAccs[0];
      if (cashAcc && !formReceivingAccountId) {
        setFormReceivingAccountId(String(cashAcc.id));
      }
      if (fData.length > 0 && !formFundId) {
        setFormFundId(String(fData[0].id));
      }
    } catch (err: any) {
      addToast("error", "Donations Load Error", err?.message || "Failed to load donations.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Automatically adjust matching fund when donation type changes
  const handleTypeChange = (type: DonationType) => {
    setFormDonationType(type);
    if (type === "zakat") {
      const zFund = funds.find((f) => f.fund_type === "zakat");
      if (zFund) setFormFundId(String(zFund.id));
    } else if (type === "sadaqah") {
      const sFund = funds.find((f) => f.fund_type === "sadaqah");
      if (sFund) setFormFundId(String(sFund.id));
    } else if (type === "fitrana") {
      const fitFund = funds.find((f) => f.fund_type === "fitrana");
      if (fitFund) setFormFundId(String(fitFund.id));
    } else if (type === "project") {
      const pFund = funds.find((f) => f.fund_type === "project");
      if (pFund) setFormFundId(String(pFund.id));
    } else {
      const gFund = funds.find((f) => f.fund_type === "general");
      if (gFund) setFormFundId(String(gFund.id));
    }
  };

  const handleOpenReceive = () => {
    setFormDonorId("new");
    setFormDonorName("");
    setFormDonorPhone("");
    setFormDonorEmail("");
    setFormDonorCnic("");
    setFormIsAnonymous(false);
    setFormDonationType("general");
    const gFund = funds.find((f) => f.fund_type === "general");
    setFormFundId(gFund ? String(gFund.id) : funds[0] ? String(funds[0].id) : "");
    setFormAmount("");
    setFormPaymentMethod("cash");
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormReferenceNo("");
    setFormProjectName("");
    setFormNotes("");
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    if (onCloseReceiveModal) onCloseReceiveModal();
  };

  const handleSubmitDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(formAmount);
    if (isNaN(amt) || amt <= 0) {
      addToast("warning", "Invalid Amount", "Please enter a valid donation amount.");
      return;
    }

    if (!formIsAnonymous && formDonorId === "new" && !formDonorName.trim()) {
      addToast("warning", "Donor Required", "Please provide donor name or select Anonymous.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: CreateDonationPayload = {
        donor_id: formDonorId !== "new" ? Number(formDonorId) : null,
        donor_name: formDonorName.trim(),
        donor_phone: formDonorPhone.trim() || undefined,
        donor_email: formDonorEmail.trim() || undefined,
        donor_cnic: formDonorCnic.trim() || undefined,
        is_anonymous: formIsAnonymous,
        fund_id: Number(formFundId),
        donation_type: formDonationType,
        amount: amt,
        payment_method: formPaymentMethod,
        receiving_account_id: formReceivingAccountId ? Number(formReceivingAccountId) : undefined,
        donation_date: formDate,
        reference_no: formReferenceNo.trim() || undefined,
        project_name: formProjectName.trim() || undefined,
        notes: formNotes.trim() || undefined,
        created_by: user?.id || null,
      };

      const res = await createDonation(payload);
      if (res.success && res.data) {
        addToast("success", "Donation Received", `Receipt #${res.data.receipt_no} generated and voucher posted.`);
        handleCloseModal();
        loadData();

        // Immediately open printable PDF receipt
        const { doc } = await generateDonationReceiptPDF(res.data);
        openPDFInNewTab(doc);
      } else {
        addToast("error", "Donation Error", res.error || "Failed to record donation.");
      }
    } catch (err: any) {
      addToast("error", "Submission Error", err?.message || "Error processing donation.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintReceipt = async (donation: FinanceDonation) => {
    try {
      const { doc } = await generateDonationReceiptPDF(donation);
      openPDFInNewTab(doc);
    } catch (err: any) {
      addToast("error", "Print Failed", err?.message || "Could not generate receipt PDF.");
    }
  };

  const handleDownloadReceipt = async (donation: FinanceDonation) => {
    try {
      const { doc } = await generateDonationReceiptPDF(donation);
      downloadPDF(doc, `Receipt_${donation.receipt_no}.pdf`);
      addToast("success", "Downloaded", `Receipt #${donation.receipt_no} downloaded.`);
    } catch (err: any) {
      addToast("error", "Download Failed", err?.message || "Could not download receipt PDF.");
    }
  };

  // Filtered Donations
  const filteredDonations = useMemo(() => {
    return donations.filter((d) => {
      if (filterType !== "all" && d.donation_type !== filterType) return false;
      if (filterFund !== "all" && String(d.fund_id) !== filterFund) return false;
      if (filterMethod !== "all" && d.payment_method !== filterMethod) return false;

      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const donorName = d.donor?.donor_name?.toLowerCase() || "";
      const receipt = d.receipt_no.toLowerCase();
      const ref = (d.reference_no || "").toLowerCase();
      return donorName.includes(q) || receipt.includes(q) || ref.includes(q);
    });
  }, [donations, filterType, filterFund, filterMethod, search]);

  const totalFilteredAmount = useMemo(() => {
    return filteredDonations.reduce((acc, d) => acc + Number(d.amount || 0), 0);
  }, [filteredDonations]);

  const paginatedDonations = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredDonations.slice(start, start + pageSize);
  }, [filteredDonations, page]);

  useEffect(() => {
    setPage(1);
  }, [search, filterType, filterFund, filterMethod]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ─── Control Bar ─── */}
      <div className="neu-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search receipt, donor, ref..."
            className="w-60"
          />

          {/* Type Filter */}
          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">Type:</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="neu-inset px-2.5 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="all">All Types</option>
              <option value="general">General Donation</option>
              <option value="zakat">Zakat</option>
              <option value="sadaqah">Sadaqah</option>
              <option value="fitrana">Fitrana</option>
              <option value="sadqah_jariyah">Sadqah Jariyah</option>
              <option value="monthly">Monthly Donation</option>
              <option value="project">Project Specific</option>
              <option value="corporate">Corporate / CSR</option>
              <option value="grant">Grant</option>
            </select>
          </div>

          {/* Fund Filter */}
          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">Fund:</label>
            <select
              value={filterFund}
              onChange={(e) => setFilterFund(e.target.value)}
              className="neu-inset px-2.5 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="all">All Funds</option>
              {funds.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.fund_name}
                </option>
              ))}
            </select>
          </div>

          {/* Method Filter */}
          <div className="flex items-center gap-1.5">
            <label className="text-[11px] text-slate-500 font-medium">Method:</label>
            <select
              value={filterMethod}
              onChange={(e) => setFilterMethod(e.target.value)}
              className="neu-inset px-2.5 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
            >
              <option value="all">All Methods</option>
              <option value="cash">Cash in Hand</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cheque">Cheque</option>
              <option value="online">Online Payment</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <span className="text-[10px] text-slate-500 uppercase block">Total Listed</span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {formatPKR(totalFilteredAmount)}
            </span>
          </div>
          <button onClick={handleOpenReceive} className={`${btnCls} text-xs py-2 px-3.5`}>
            <Plus size={14} />
            <span>Receive New Donation</span>
          </button>
        </div>
      </div>

      {/* ─── Donations Table ─── */}
      <div className="neu-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-white/50 dark:border-[#38163f]/60 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
              Official Donation Registry & Receipts
            </h3>
            <p className="text-xs text-slate-500">
              Showing {filteredDonations.length} records. Every donation generates an automated double-entry Receipt Voucher (RV).
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/50 dark:border-[#38163f]/60 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3 font-semibold">Receipt #</th>
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Donor Details</th>
                <th className="py-2.5 px-3 font-semibold">Category</th>
                <th className="py-2.5 px-3 font-semibold">Allocated Fund</th>
                <th className="py-2.5 px-3 font-semibold">Method</th>
                <th className="py-2.5 px-3 font-semibold text-right">Amount (PKR)</th>
                <th className="py-2.5 px-3 font-semibold text-center">Voucher #</th>
                <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/20 dark:divide-white/5">
              {filteredDonations.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500 text-xs">
                    No donations found matching criteria. Click "Receive New Donation" to create one.
                  </td>
                </tr>
              ) : (
                paginatedDonations.map((d) => (
                  <tr key={d.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-[#EAAA00]">
                      {d.receipt_no}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {d.donation_date}
                    </td>
                    <td className="py-3 px-3">
                      <div>
                        <span className="font-semibold text-[#3A0F34] dark:text-[#f6f1f7]">
                          {d.donor?.donor_name || "Anonymous Donor"}
                        </span>
                        {d.donor?.phone && (
                          <span className="text-[10px] text-slate-400 block">{d.donor.phone}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                          d.donation_type === "zakat"
                            ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                            : "bg-[#EAAA00]/20 text-[#EAAA00]"
                        }`}
                      >
                        {d.donation_type}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {d.fund?.fund_name || "General Fund"}
                    </td>
                    <td className="py-3 px-3 uppercase text-slate-500 text-[11px]">
                      {d.payment_method}
                      {d.reference_no && (
                        <span className="text-[10px] text-slate-400 block font-mono">
                          Ref: {d.reference_no}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {formatPKR(d.amount)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {d.voucher ? (
                        <button
                          onClick={() => onViewVoucher && onViewVoucher(d.voucher!)}
                          className="font-mono text-[11px] text-[#EAAA00] hover:underline cursor-pointer"
                        >
                          {d.voucher.voucher_no}
                        </button>
                      ) : (
                        <span className="text-slate-400 font-mono text-[11px]">RV-{d.receipt_no.slice(4)}</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handlePrintReceipt(d)}
                          title="Print Official PDF Receipt"
                          className="p-1.5 rounded-lg neu-btn text-slate-600 dark:text-slate-300 hover:text-[#EAAA00] cursor-pointer"
                        >
                          <Printer size={13} />
                        </button>
                        <button
                          onClick={() => handleDownloadReceipt(d)}
                          title="Download PDF"
                          className="p-1.5 rounded-lg neu-btn text-slate-600 dark:text-slate-300 hover:text-emerald-500 cursor-pointer"
                        >
                          <Download size={13} />
                        </button>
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
          totalItems={filteredDonations.length}
          onPageChange={setPage}
        />
      </div>

      {/* ─── Receive Donation Modal ─── */}
      <Modal isOpen={showModal} onClose={handleCloseModal} title="Receive Charitable Donation">
        <form onSubmit={handleSubmitDonation} className="space-y-4">
          {/* Donor Selection */}
          <div className="neu-inset p-3 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#3A0F34] dark:text-[#f6f1f7]">
                Donor Information
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  id="anonymousCheck"
                  checked={formIsAnonymous}
                  onChange={(e) => setFormIsAnonymous(e.target.checked)}
                  className="rounded text-[#EAAA00] focus:ring-[#EAAA00] cursor-pointer"
                />
                <label
                  htmlFor="anonymousCheck"
                  className="text-xs text-slate-600 dark:text-slate-300 cursor-pointer font-medium"
                >
                  Anonymous Donor
                </label>
              </div>
            </div>

            {!formIsAnonymous && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-slate-500 font-medium block mb-1">
                      Select Existing Donor
                    </label>
                    <select
                      value={formDonorId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormDonorId(val);
                        if (val !== "new") {
                          const matched = donors.find((d) => d.id === Number(val));
                          if (matched) {
                            setFormDonorName(matched.donor_name);
                            setFormDonorPhone(matched.phone || "");
                            setFormDonorEmail(matched.email || "");
                            setFormDonorCnic(matched.cnic || "");
                          }
                        }
                      }}
                      className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-1.5 text-xs text-[#3A0F34] dark:text-[#f6f1f7]"
                    >
                      <option value="new">+ Enter New Donor</option>
                      {donors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.donor_name} {d.phone ? `(${d.phone})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-500 font-medium block mb-1">
                      Donor Full Name *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Tariq Mehmood"
                      value={formDonorName}
                      onChange={(e) => setFormDonorName(e.target.value)}
                      className={`${inputCls} py-1.5 text-xs`}
                      required={!formIsAnonymous}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-500 font-medium block mb-1">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      placeholder="0300 1234567"
                      value={formDonorPhone}
                      onChange={(e) => setFormDonorPhone(e.target.value)}
                      className={`${inputCls} py-1.5 text-xs`}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500 font-medium block mb-1">
                      CNIC (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="35202-XXXXXXX-X"
                      value={formDonorCnic}
                      onChange={(e) => setFormDonorCnic(e.target.value)}
                      className={`${inputCls} py-1.5 text-xs`}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500 font-medium block mb-1">
                      Email (Optional)
                    </label>
                    <input
                      type="email"
                      placeholder="donor@example.com"
                      value={formDonorEmail}
                      onChange={(e) => setFormDonorEmail(e.target.value)}
                      className={`${inputCls} py-1.5 text-xs`}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Donation Details */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Donation Classification *
              </label>
              <select
                value={formDonationType}
                onChange={(e) => handleTypeChange(e.target.value as DonationType)}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
              >
                <option value="general">General Donation (Unrestricted)</option>
                <option value="zakat">Zakat (Strictly Restricted)</option>
                <option value="sadaqah">Sadaqah</option>
                <option value="fitrana">Fitrana</option>
                <option value="sadqah_jariyah">Sadqah Jariyah</option>
                <option value="monthly">Monthly Donation</option>
                <option value="project">Project Specific</option>
                <option value="corporate">Corporate / CSR</option>
                <option value="grant">Grant</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Target Fund Account *
              </label>
              <select
                value={formFundId}
                onChange={(e) => setFormFundId(e.target.value)}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
                required
              >
                {funds.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fund_name} {f.is_restricted ? "(Restricted)" : "(General)"}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Amount (PKR) *
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 10000"
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                className={`${inputCls} py-2 text-xs font-mono font-bold`}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Payment Method *
              </label>
              <select
                value={formPaymentMethod}
                onChange={(e) => {
                  const method = e.target.value as PaymentMethod;
                  setFormPaymentMethod(method);
                  const targetCode = method === "cash" ? "1001" : "1003";
                  const match = cashBankAccounts.find((a) => a.account_code === targetCode);
                  if (match) setFormReceivingAccountId(String(match.id));
                }}
                className="w-full rounded-xl neu-inset bg-[#d8dee3] dark:bg-[#180a1a] px-3 py-2 text-xs text-[#3A0F34] dark:text-[#f6f1f7] focus:outline-none focus:ring-1 focus:ring-[#EAAA00]"
              >
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="online">Online / Raast</option>
                <option value="cheque">Cheque</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Receiving Account *
              </label>
              <select
                value={formReceivingAccountId}
                onChange={(e) => setFormReceivingAccountId(e.target.value)}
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

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Receipt Date *
              </label>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Bank / Cheque Reference #
              </label>
              <input
                type="text"
                placeholder="e.g. CHQ-98124 or FT-8819"
                value={formReferenceNo}
                onChange={(e) => setFormReferenceNo(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
                Project Name (If Applicable)
              </label>
              <input
                type="text"
                placeholder="e.g. Factor IX Infusion Campaign"
                value={formProjectName}
                onChange={(e) => setFormProjectName(e.target.value)}
                className={`${inputCls} py-2 text-xs`}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#3A0F34] dark:text-[#f6f1f7] block mb-1">
              Receipt Notes / Instructions
            </label>
            <textarea
              rows={2}
              placeholder="Any donor instructions or clinical earmarks..."
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              className={`${inputCls} py-2 text-xs`}
            />
          </div>

          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 size={16} className="flex-shrink-0" />
            <span>
              Automated double-entry: This will debit{" "}
              <strong>{formPaymentMethod === "cash" ? "1001 Cash in Hand" : "1003 Bank Account"}</strong>{" "}
              and credit{" "}
              <strong>
                {formDonationType === "zakat"
                  ? "4002 Zakat Income"
                  : formDonationType === "sadaqah"
                    ? "4003 Sadaqah Income"
                    : "4001 General Donation Income"}
              </strong>
              .
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/50 dark:border-[#38163f]/60">
            <button type="button" onClick={handleCloseModal} className={btnSecondary} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className={btnCls} disabled={submitting}>
              {submitting ? "Processing..." : "Receive & Print Official Receipt"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

