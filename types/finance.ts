// ─── UMEED WELFARE FOUNDATION - FINANCE & ACCOUNTING TYPES ───

export type FundType =
  | "general"
  | "zakat"
  | "sadaqah"
  | "fitrana"
  | "project"
  | "grant"
  | "other";

export interface FinanceFund {
  id: number;
  fund_name: string;
  fund_type: FundType;
  description: string | null;
  is_restricted: boolean;
  is_active: boolean;
  created_at: string;
  // Computed balances
  current_balance?: number;
  total_received?: number;
  total_utilised?: number;
}

export type AccountType =
  | "asset"
  | "liability"
  | "equity"
  | "income"
  | "expense";

export interface ChartOfAccount {
  id: number;
  account_code: string;
  account_name: string;
  account_type: AccountType;
  parent_id: number | null;
  description: string | null;
  is_system: boolean;
  is_header?: boolean;
  is_active: boolean;
  created_at: string;
  // Hierarchical helper
  children?: ChartOfAccount[];
  level?: number;
  // Balances
  balance?: number;
  total_debit?: number;
  total_credit?: number;
}

export type DonorType = "individual" | "company" | "organization" | "anonymous";

export interface FinanceDonor {
  id: number;
  donor_name: string;
  donor_type: DonorType;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  cnic: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  // Aggregated
  total_donated?: number;
  donations_count?: number;
}

export type VoucherType = "receipt" | "payment" | "contra" | "journal";

export type SourceModule =
  | "donation"
  | "petty_cash"
  | "bill"
  | "salary"
  | "beneficiary"
  | "bank_transfer"
  | "manual"
  | "other";

export type PaymentMethod =
  | "cash"
  | "bank_transfer"
  | "cheque"
  | "online"
  | "other";

export type VoucherStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "posted"
  | "rejected"
  | "reversed";

export interface FinanceVoucher {
  id: number;
  voucher_no: string;
  voucher_type: VoucherType;
  source_module: SourceModule;
  source_record_id: string | null;
  transaction_date: string;
  description: string | null;
  payment_method: PaymentMethod | null;
  reference_no: string | null;
  status: VoucherStatus;
  is_locked?: boolean;
  reversal_reason?: string | null;
  created_by: string | null;
  approved_by: string | null;
  posted_by: string | null;
  approved_at: string | null;
  posted_at: string | null;
  reversed_voucher_id: number | null;
  created_at: string;
  updated_at: string;
  // Relations
  lines?: FinanceVoucherLine[];
  total_debit?: number;
  total_credit?: number;
  created_by_name?: string;
  approved_by_name?: string;
  posted_by_name?: string;
}

export interface FinanceVoucherLine {
  id?: number;
  voucher_id?: number;
  account_id: number;
  fund_id: number | null;
  line_no: number;
  description: string | null;
  debit: number;
  credit: number;
  created_at?: string;
  // Hydrated
  account?: ChartOfAccount;
  fund?: FinanceFund;
}

export type DonationType =
  | "general"
  | "zakat"
  | "sadaqah"
  | "fitrana"
  | "sadqah_jariyah"
  | "monthly"
  | "corporate"
  | "project"
  | "grant"
  | "anonymous"
  | "other";

export type DonationStatus = "received" | "pending" | "cancelled" | "refunded";

export interface FinanceDonation {
  id: number;
  receipt_no: string;
  donor_id: number | null;
  fund_id: number;
  donation_type: DonationType;
  amount: number;
  currency: string;
  payment_method: PaymentMethod;
  donation_date: string;
  project_name: string | null;
  reference_no: string | null;
  notes: string | null;
  voucher_id: number | null;
  status: DonationStatus;
  created_by: string | null;
  created_at: string;
  // Hydrated
  donor?: FinanceDonor | null;
  fund?: FinanceFund;
  voucher?: FinanceVoucher;
}

export type BillStatus =
  | "draft"
  | "pending"
  | "approved"
  | "partially_paid"
  | "paid"
  | "overdue"
  | "cancelled";

export interface FinanceBill {
  id: number;
  bill_no: string;
  vendor_name: string;
  vendor_phone: string | null;
  expense_account_id: number;
  fund_id: number | null;
  bill_category: string | null;
  description: string | null;
  bill_date: string;
  due_date: string | null;
  total_amount: number;
  paid_amount: number;
  currency: string;
  status: BillStatus;
  attachment_path: string | null;
  voucher_id: number | null;
  created_by: string | null;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
  // Hydrated
  expense_account?: ChartOfAccount;
  fund?: FinanceFund;
  payments?: FinanceBillPayment[];
}

export interface FinanceBillPayment {
  id: number;
  bill_id: number;
  voucher_id: number | null;
  payment_amount: number;
  payment_date: string;
  payment_method: PaymentMethod;
  reference_no: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  // Hydrated
  voucher?: FinanceVoucher;
}

export interface TrialBalanceItem {
  account_id: number;
  account_code: string;
  account_name: string;
  account_type: string;
  total_debit: number;
  total_credit: number;
  debit_balance: number;
  credit_balance: number;
}

export type ReportType =
  | "general_ledger"
  | "cash_ledger"
  | "bank_ledger"
  | "petty_cash_ledger"
  | "fund_ledger"
  | "income_ledger"
  | "expense_ledger"
  | "trial_balance"
  | "balance_sheet"
  | "income_statement"
  | "donation_report"
  | "zakat_report"
  | "bills_report"
  | "custom";

export interface LedgerPrint {
  id: number;
  report_no: string;
  report_type: ReportType;
  account_id: number | null;
  fund_id: number | null;
  date_from: string;
  date_to: string;
  file_name: string;
  storage_path: string | null;
  report_snapshot: any; // Immutable JSON snapshot
  generated_by: string | null;
  generated_at: string;
  printed_at: string | null;
  status: "generated" | "printed" | "failed";
  // Hydrated
  account?: ChartOfAccount;
  fund?: FinanceFund;
  generated_by_user?: { full_name?: string; email?: string };
}

export interface LedgerEntry {
  line_id: number;
  voucher_id: number;
  voucher_no: string;
  voucher_type: VoucherType;
  transaction_date: string;
  account_code: string;
  account_name: string;
  account_type: AccountType;
  fund_name: string | null;
  description: string;
  reference_no: string | null;
  payment_method: PaymentMethod | null;
  debit: number;
  credit: number;
  balance_after?: number;
}

export interface LedgerReportData {
  title: string;
  report_no: string;
  report_type: ReportType;
  date_from: string;
  date_to: string;
  account?: ChartOfAccount;
  fund?: FinanceFund;
  opening_balance: number;
  entries: LedgerEntry[];
  total_debit: number;
  total_credit: number;
  closing_balance: number;
  generated_at: string;
  generated_by: string;
}

export interface FinanceDashboardMetrics {
  total_income: number;
  total_donations: number;
  total_expense: number;
  net_surplus: number;
  cash_balance: number;
  petty_cash_balance: number;
  bank_balance: number;
  general_funds_available: number;
  zakat_funds_available: number;
  project_funds_available: number;
  pending_bills_count: number;
  pending_bills_amount: number;
  pending_approvals_count: number;
  recent_donations: FinanceDonation[];
  recent_vouchers: FinanceVoucher[];
  monthly_trend: {
    month: string;
    income: number;
    expense: number;
    surplus: number;
  }[];
}
