import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  FinanceFund,
  ChartOfAccount,
  FinanceDonor,
  FinanceVoucher,
  FinanceVoucherLine,
  FinanceDonation,
  FinanceBill,
  FinanceBillPayment,
  LedgerPrint,
  LedgerEntry,
  LedgerReportData,
  FinanceDashboardMetrics,
  PaymentMethod,
  DonationType,
  VoucherStatus,
  VoucherType,
  TrialBalanceItem,
} from "@/types/finance";

// ─── LocalStorage Fallback Keys (Safe fallback if Supabase DDL is pending) ───
const LS_FUNDS_KEY = "befal_finance_funds";
const LS_COA_KEY = "befal_chart_of_accounts";
const LS_DONORS_KEY = "befal_finance_donors";
const LS_VOUCHERS_KEY = "befal_finance_vouchers";
const LS_LINES_KEY = "befal_finance_voucher_lines";
const LS_DONATIONS_KEY = "befal_finance_donations";
const LS_BILLS_KEY = "befal_finance_bills";
const LS_BILL_PAYMENTS_KEY = "befal_finance_bill_payments";
const LS_SAVED_REPORTS_KEY = "befal_ledger_prints";

// ─── Initial System Defaults ──────────────────────────────────────────────────
export const DEFAULT_FUNDS: Partial<FinanceFund>[] = [
  { id: 1, fund_name: "General Fund", fund_type: "general", is_restricted: false, is_active: true, description: "Unrestricted general charity fund" },
  { id: 2, fund_name: "Zakat Fund", fund_type: "zakat", is_restricted: true, is_active: true, description: "Restricted Zakat funds strictly for eligible beneficiaries" },
  { id: 3, fund_name: "Sadaqah Fund", fund_type: "sadaqah", is_restricted: false, is_active: true, description: "General and specified voluntary Sadaqah" },
  { id: 4, fund_name: "Fitrana Fund", fund_type: "fitrana", is_restricted: true, is_active: true, description: "Fitrana collection and targeted distribution" },
  { id: 5, fund_name: "Medical Assistance Fund", fund_type: "project", is_restricted: true, is_active: true, description: "Factor VIII & IX medicine and infusion assistance" },
  { id: 6, fund_name: "Education Assistance Fund", fund_type: "project", is_restricted: true, is_active: true, description: "Educational stipends and school supplies" },
];

export const DEFAULT_COA: Partial<ChartOfAccount>[] = [
  // Assets (1000)
  { id: 1, account_code: "1000", account_name: "Assets", account_type: "asset", is_system: true, is_active: true, parent_id: null },
  { id: 2, account_code: "1001", account_name: "Cash in Hand", account_type: "asset", is_system: true, is_active: true, parent_id: 1 },
  { id: 3, account_code: "1002", account_name: "Petty Cash", account_type: "asset", is_system: true, is_active: true, parent_id: 1 },
  { id: 4, account_code: "1003", account_name: "Bank Account", account_type: "asset", is_system: true, is_active: true, parent_id: 1 },
  { id: 5, account_code: "1100", account_name: "Accounts Receivable", account_type: "asset", is_system: true, is_active: true, parent_id: 1 },

  // Liabilities (2000)
  { id: 6, account_code: "2000", account_name: "Liabilities", account_type: "liability", is_system: true, is_active: true, parent_id: null },
  { id: 7, account_code: "2001", account_name: "Accounts Payable", account_type: "liability", is_system: true, is_active: true, parent_id: 6 },

  // Equity / Net Assets (3000)
  { id: 8, account_code: "3000", account_name: "Net Assets / Accumulated Funds", account_type: "equity", is_system: true, is_active: true, parent_id: null },

  // Income (4000)
  { id: 9, account_code: "4000", account_name: "Income", account_type: "income", is_system: true, is_active: true, parent_id: null },
  { id: 10, account_code: "4001", account_name: "General Donation Income", account_type: "income", is_system: true, is_active: true, parent_id: 9 },
  { id: 11, account_code: "4002", account_name: "Zakat Income", account_type: "income", is_system: true, is_active: true, parent_id: 9 },
  { id: 12, account_code: "4003", account_name: "Sadaqah Income", account_type: "income", is_system: true, is_active: true, parent_id: 9 },
  { id: 13, account_code: "4004", account_name: "Fitrana Income", account_type: "income", is_system: true, is_active: true, parent_id: 9 },
  { id: 14, account_code: "4005", account_name: "Grant Income", account_type: "income", is_system: true, is_active: true, parent_id: 9 },
  { id: 15, account_code: "4006", account_name: "Project Donation Income", account_type: "income", is_system: true, is_active: true, parent_id: 9 },

  // Expenses (5000)
  { id: 16, account_code: "5000", account_name: "Expenses", account_type: "expense", is_system: true, is_active: true, parent_id: null },
  { id: 17, account_code: "5001", account_name: "Electricity Expense", account_type: "expense", is_system: true, is_active: true, parent_id: 16 },
  { id: 18, account_code: "5002", account_name: "Water Expense", account_type: "expense", is_system: true, is_active: true, parent_id: 16 },
  { id: 19, account_code: "5003", account_name: "Internet Expense", account_type: "expense", is_system: true, is_active: true, parent_id: 16 },
  { id: 20, account_code: "5004", account_name: "Stationery Expense", account_type: "expense", is_system: true, is_active: true, parent_id: 16 },
  { id: 21, account_code: "5005", account_name: "Rent Expense", account_type: "expense", is_system: true, is_active: true, parent_id: 16 },
  { id: 22, account_code: "5006", account_name: "Salary Expense", account_type: "expense", is_system: true, is_active: true, parent_id: 16 },
  { id: 23, account_code: "5007", account_name: "Medical Assistance Expense", account_type: "expense", is_system: true, is_active: true, parent_id: 16 },
  { id: 24, account_code: "5008", account_name: "Education Assistance Expense", account_type: "expense", is_system: true, is_active: true, parent_id: 16 },
  { id: 25, account_code: "5009", account_name: "Food Distribution Expense", account_type: "expense", is_system: true, is_active: true, parent_id: 16 },
  { id: 26, account_code: "5010", account_name: "Transportation Expense", account_type: "expense", is_system: true, is_active: true, parent_id: 16 },
  { id: 27, account_code: "5011", account_name: "Maintenance Expense", account_type: "expense", is_system: true, is_active: true, parent_id: 16 },
  { id: 28, account_code: "5012", account_name: "Bank Charges", account_type: "expense", is_system: true, is_active: true, parent_id: 16 },
];

// Helper: safe local storage reader & writer
function getLS<T>(key: string, defaultValue: T): T {
  if (typeof window === "undefined") return defaultValue;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : defaultValue;
  } catch {
    return defaultValue;
  }
}

function setLS<T>(key: string, val: T): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore
  }
}

// ─── Format Currency Helper ───────────────────────────────────────────────────
export function formatPKR(val: number | null | undefined): string {
  const num = Number(val || 0);
  return `Rs. ${num.toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPKRCompact(val: number | null | undefined): string {
  const num = Number(val || 0);
  if (Math.abs(num) >= 1_000_000) {
    return `Rs. ${(num / 1_000_000).toFixed(2)}M`;
  }
  if (Math.abs(num) >= 1_000) {
    return `Rs. ${(num / 1_000).toFixed(1)}k`;
  }
  return `Rs. ${num.toLocaleString("en-PK")}`;
}

// ─── UUID & Identifier Sanitizers ─────────────────────────────────────────────
export function sanitizeUuid(val: any): string | null {
  if (!val || typeof val !== "string") return null;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(val.trim()) ? val.trim() : null;
}

// ─── Sequential Number Generators ─────────────────────────────────────────────
/**
 * Generates strictly sequential codes for accounting entities.
 * Format: {PREFIX}-{YYYY}-{0001} (e.g. RV-2026-0001, REC-2026-0001, BILL-2026-0001)
 */
export function getNextSequenceNo(
  prefix: string,
  existingCodes: (string | undefined | null)[],
  year?: string
): string {
  const currentYear = year || new Date().getFullYear().toString();
  const searchPattern = new RegExp(`^${prefix}-${currentYear}-(\\d+)$`, "i");
  const fallbackPattern = new RegExp(`^${prefix}-.*?(\\d+)$`, "i");

  let maxSeq = 0;

  for (const rawCode of existingCodes) {
    if (!rawCode || typeof rawCode !== "string") continue;
    const code = rawCode.trim();
    const match = code.match(searchPattern);
    if (match && match[1]) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    } else {
      const fbMatch = code.match(fallbackPattern);
      if (fbMatch && fbMatch[1]) {
        const num = parseInt(fbMatch[1], 10);
        if (!isNaN(num) && num < 100000 && num > maxSeq) {
          maxSeq = num;
        }
      }
    }
  }

  const nextSeq = maxSeq + 1;
  const padded = String(nextSeq).padStart(4, "0");
  return `${prefix}-${currentYear}-${padded}`;
}

export async function getNextVoucherNo(type: VoucherType, year?: string): Promise<string> {
  const prefix =
    type === "receipt" ? "RV" : type === "payment" ? "PV" : type === "contra" ? "CV" : "JV";
  const vouchers = await getVouchers();
  return getNextSequenceNo(prefix, vouchers.map((v) => v.voucher_no), year);
}

export async function getNextReceiptNo(year?: string): Promise<string> {
  const donations = await getDonations();
  return getNextSequenceNo("REC", donations.map((d) => d.receipt_no), year);
}

export async function getNextBillNo(year?: string): Promise<string> {
  const bills = await getBills();
  return getNextSequenceNo("BILL", bills.map((b) => b.bill_no), year);
}

// ─── HIGH-EFFICIENCY IN-MEMORY CACHE & REQUEST DEDUPLICATION LAYER ────────────
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const memoryCache = new Map<string, CacheEntry<any>>();
const inFlightRequests = new Map<string, Promise<any>>();
const missingTableCircuitBreaker = new Map<string, number>();

export const CACHE_TTL = {
  MASTER_DATA: 5 * 60 * 1000,     // 5 minutes for Chart of Accounts, Funds
  TRANSACTIONS: 30 * 1000,        // 30 seconds for Vouchers, Lines, Donations, Bills, Donors
  CIRCUIT_BREAKER: 5 * 60 * 1000, // 5 minutes before retrying an endpoint that returned 404
};

/**
 * Checks if an endpoint/table is currently blocked by circuit breaker (404 missing in DB)
 */
function isTableMissing(tableName: string): boolean {
  const failedAt = missingTableCircuitBreaker.get(tableName);
  if (!failedAt) return false;
  if (Date.now() - failedAt < CACHE_TTL.CIRCUIT_BREAKER) {
    return true;
  }
  missingTableCircuitBreaker.delete(tableName);
  return false;
}

/**
 * Mark a table as missing in PostgREST schema so we do not spam Supabase with 404s
 */
function markTableMissing(tableName: string) {
  missingTableCircuitBreaker.set(tableName, Date.now());
  console.warn(
    `[FinanceService] Endpoint '${tableName}' returned 404 (table does not exist in Supabase). Using local fallback without repeated requests for 5 minutes.`
  );
}

/**
 * Reset all circuit breakers and cache (e.g. after running database migrations)
 */
export function resetTableCircuitBreakers() {
  missingTableCircuitBreaker.clear();
  memoryCache.clear();
}

/**
 * Invalidate cached datasets after any mutation
 */
export function invalidateFinanceCache(
  keys?: ("funds" | "coa" | "vouchers" | "lines" | "donations" | "bills" | "donors" | "saved_reports")[]
) {
  if (!keys || keys.length === 0) {
    memoryCache.clear();
  } else {
    keys.forEach((k) => memoryCache.delete(k));
  }
}

/**
 * Generic fetcher with in-memory TTL caching and concurrent promise deduplication
 */
async function fetchWithDeduplication<T>(
  cacheKey: string,
  ttlMs: number,
  fetchFn: () => Promise<T>,
  forceRefresh = false
): Promise<T> {
  if (!forceRefresh) {
    const cached = memoryCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < ttlMs) {
      return cached.data as T;
    }
  }

  // Deduplicate concurrent in-flight calls
  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey)! as Promise<T>;
  }

  const promise = (async () => {
    try {
      const data = await fetchFn();
      memoryCache.set(cacheKey, { data, timestamp: Date.now() });
      return data;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, promise);
  return promise;
}

// ─── 1. FUNDS MANAGEMENT ──────────────────────────────────────────────────────
export async function getFunds(options?: { forceRefresh?: boolean }): Promise<FinanceFund[]> {
  return fetchWithDeduplication<FinanceFund[]>(
    "funds",
    CACHE_TTL.MASTER_DATA,
    async () => {
      if (isSupabaseConfigured && !isTableMissing("finance_funds")) {
        try {
          const { data, error } = await supabase
            .from("finance_funds")
            .select("*")
            .order("id", { ascending: true });
          if (!error && data && data.length > 0) {
            setLS(LS_FUNDS_KEY, data);
            return data as FinanceFund[];
          }
          // If table exists but is empty, auto-seed DEFAULT_FUNDS
          if (!error && data && data.length === 0) {
            const seedFunds = DEFAULT_FUNDS.map((f) => ({
              fund_name: f.fund_name,
              fund_type: f.fund_type,
              is_restricted: f.is_restricted ?? false,
              is_active: f.is_active ?? true,
              description: f.description || null,
            }));
            const { data: inserted, error: seedErr } = await supabase
              .from("finance_funds")
              .insert(seedFunds)
              .select();
            if (!seedErr && inserted && inserted.length > 0) {
              setLS(LS_FUNDS_KEY, inserted);
              return inserted as FinanceFund[];
            }
          }
          if (error && (error.code === "42P01" || (error as any).status === 404)) {
            markTableMissing("finance_funds");
          }
        } catch {
          // fallback
        }
      }
      return getLS<FinanceFund[]>(LS_FUNDS_KEY, DEFAULT_FUNDS as FinanceFund[]);
    },
    options?.forceRefresh
  );
}

export async function createFund(
  fund: Omit<FinanceFund, "id" | "created_at">
): Promise<{ success: boolean; data?: FinanceFund; error?: string }> {
  invalidateFinanceCache(["funds"]);
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from("finance_funds")
        .insert({
          fund_name: fund.fund_name,
          fund_type: fund.fund_type,
          description: fund.description || null,
          is_restricted: fund.is_restricted ?? false,
          is_active: fund.is_active ?? true,
        })
        .select()
        .single();
      if (!error && data) {
        const current = getLS<FinanceFund[]>(LS_FUNDS_KEY, []);
        setLS(LS_FUNDS_KEY, [...current, data]);
        invalidateFinanceCache(["funds"]);
        return { success: true, data };
      }
      if (error) return { success: false, error: error.message };
    } catch (err: any) {
      // fallback
    }
  }

  // Local fallback
  const list = getLS<FinanceFund[]>(LS_FUNDS_KEY, DEFAULT_FUNDS as FinanceFund[]);
  const newFund: FinanceFund = {
    id: Date.now(),
    fund_name: fund.fund_name,
    fund_type: fund.fund_type,
    description: fund.description || null,
    is_restricted: fund.is_restricted ?? false,
    is_active: fund.is_active ?? true,
    created_at: new Date().toISOString(),
  };
  setLS(LS_FUNDS_KEY, [...list, newFund]);
  invalidateFinanceCache(["funds"]);
  return { success: true, data: newFund };
}

export async function updateFund(
  id: number,
  updates: Partial<FinanceFund>
): Promise<{ success: boolean; error?: string }> {
  invalidateFinanceCache(["funds"]);
  if (isSupabaseConfigured) {
    try {
      const { error } = await supabase
        .from("finance_funds")
        .update(updates)
        .eq("id", id);
      if (!error) {
        const list = getLS<FinanceFund[]>(LS_FUNDS_KEY, []);
        setLS(
          LS_FUNDS_KEY,
          list.map((f) => (f.id === id ? { ...f, ...updates } : f))
        );
        invalidateFinanceCache(["funds"]);
        return { success: true };
      }
      return { success: false, error: error.message };
    } catch (err: any) {
      // fallback
    }
  }

  const list = getLS<FinanceFund[]>(LS_FUNDS_KEY, []);
  setLS(
    LS_FUNDS_KEY,
    list.map((f) => (f.id === id ? { ...f, ...updates } : f))
  );
  invalidateFinanceCache(["funds"]);
  return { success: true };
}

// ─── 2. CHART OF ACCOUNTS MANAGEMENT ──────────────────────────────────────────
export async function getChartOfAccounts(options?: { forceRefresh?: boolean }): Promise<ChartOfAccount[]> {
  return fetchWithDeduplication<ChartOfAccount[]>(
    "coa",
    CACHE_TTL.MASTER_DATA,
    async () => {
      if (isSupabaseConfigured && !isTableMissing("chart_of_accounts")) {
        try {
          const { data, error } = await supabase
            .from("chart_of_accounts")
            .select("*")
            .order("account_code", { ascending: true });
          if (!error && data && data.length > 0) {
            setLS(LS_COA_KEY, data);
            return data as ChartOfAccount[];
          }
          // If table exists but is empty, auto-seed DEFAULT_COA
          if (!error && data && data.length === 0) {
            const seedPayloads = DEFAULT_COA.map((a) => ({
              account_code: a.account_code,
              account_name: a.account_name,
              account_type: a.account_type,
              is_system: a.is_system ?? true,
              is_active: a.is_active ?? true,
              description: a.description || null,
            }));
            const { data: inserted, error: seedErr } = await supabase
              .from("chart_of_accounts")
              .insert(seedPayloads)
              .select();
            if (!seedErr && inserted && inserted.length > 0) {
              setLS(LS_COA_KEY, inserted);
              return inserted as ChartOfAccount[];
            }
          }
          if (error && (error.code === "42P01" || (error as any).status === 404)) {
            markTableMissing("chart_of_accounts");
          }
        } catch {
          // fallback
        }
      }
      return getLS<ChartOfAccount[]>(LS_COA_KEY, DEFAULT_COA as ChartOfAccount[]);
    },
    options?.forceRefresh
  );
}

export async function createChartOfAccount(
  acc: Omit<ChartOfAccount, "id" | "created_at">
): Promise<{ success: boolean; data?: ChartOfAccount; error?: string }> {
  invalidateFinanceCache(["coa"]);
  if (isSupabaseConfigured) {
    try {
      const payload: any = {
        account_code: acc.account_code,
        account_name: acc.account_name,
        account_type: acc.account_type,
        parent_id: acc.parent_id || null,
        description: acc.description || null,
        is_active: acc.is_active ?? true,
      };
      if (acc.is_system !== undefined) payload.is_system = acc.is_system;

      const { data, error } = await supabase
        .from("chart_of_accounts")
        .insert(payload)
        .select()
        .single();
      if (!error && data) {
        const current = getLS<ChartOfAccount[]>(LS_COA_KEY, []);
        setLS(LS_COA_KEY, [...current, data]);
        invalidateFinanceCache(["coa"]);
        return { success: true, data };
      }
      if (error) return { success: false, error: error.message };
    } catch (err: any) {
      // fallback
    }
  }

  const list = getLS<ChartOfAccount[]>(LS_COA_KEY, DEFAULT_COA as ChartOfAccount[]);
  if (list.some((a) => a.account_code === acc.account_code)) {
    return { success: false, error: `Account code ${acc.account_code} already exists.` };
  }

  const newAcc: ChartOfAccount = {
    id: Date.now(),
    account_code: acc.account_code,
    account_name: acc.account_name,
    account_type: acc.account_type,
    parent_id: acc.parent_id || null,
    description: acc.description || null,
    is_system: false,
    is_active: acc.is_active ?? true,
    created_at: new Date().toISOString(),
  };
  setLS(LS_COA_KEY, [...list, newAcc]);
  invalidateFinanceCache(["coa"]);
  return { success: true, data: newAcc };
}

export async function updateChartOfAccount(
  id: number,
  updates: Partial<ChartOfAccount>
): Promise<{ success: boolean; error?: string }> {
  invalidateFinanceCache(["coa"]);
  if (isSupabaseConfigured) {
    try {
      const { error } = await supabase
        .from("chart_of_accounts")
        .update(updates)
        .eq("id", id);
      if (!error) {
        const list = getLS<ChartOfAccount[]>(LS_COA_KEY, []);
        setLS(
          LS_COA_KEY,
          list.map((a) => (a.id === id ? { ...a, ...updates } : a))
        );
        invalidateFinanceCache(["coa"]);
        return { success: true };
      }
      return { success: false, error: error.message };
    } catch {
      // fallback
    }
  }

  const list = getLS<ChartOfAccount[]>(LS_COA_KEY, []);
  setLS(
    LS_COA_KEY,
    list.map((a) => (a.id === id ? { ...a, ...updates } : a))
  );
  invalidateFinanceCache(["coa"]);
  return { success: true };
}

export async function deleteChartOfAccount(
  id: number
): Promise<{ success: boolean; error?: string }> {
  // Check if account has posted transactions
  const lines = await getVoucherLines();
  const hasTx = lines.some((l) => l.account_id === id);
  if (hasTx) {
    return {
      success: false,
      error: "Cannot delete account with existing transactions in the ledger.",
    };
  }

  const accounts = await getChartOfAccounts();
  const acc = accounts.find((a) => a.id === id);
  if (acc?.is_system) {
    return {
      success: false,
      error: "System core accounts cannot be deleted.",
    };
  }

  invalidateFinanceCache(["coa"]);
  if (isSupabaseConfigured) {
    try {
      const { error } = await supabase
        .from("chart_of_accounts")
        .delete()
        .eq("id", id);
      if (!error) {
        const list = getLS<ChartOfAccount[]>(LS_COA_KEY, []);
        setLS(LS_COA_KEY, list.filter((a) => a.id !== id));
        invalidateFinanceCache(["coa"]);
        return { success: true };
      }
      return { success: false, error: error.message };
    } catch {
      // fallback
    }
  }

  const list = getLS<ChartOfAccount[]>(LS_COA_KEY, []);
  setLS(LS_COA_KEY, list.filter((a) => a.id !== id));
  invalidateFinanceCache(["coa"]);
  return { success: true };
}

// ─── 3. DONORS MANAGEMENT ─────────────────────────────────────────────────────
export async function getDonors(options?: { forceRefresh?: boolean }): Promise<FinanceDonor[]> {
  return fetchWithDeduplication<FinanceDonor[]>(
    "donors",
    CACHE_TTL.TRANSACTIONS,
    async () => {
      if (isSupabaseConfigured && !isTableMissing("finance_donors")) {
        try {
          const { data, error } = await supabase
            .from("finance_donors")
            .select("*")
            .order("donor_name", { ascending: true });
          if (!error && data) {
            setLS(LS_DONORS_KEY, data);
            return data as FinanceDonor[];
          }
          if (error && (error.code === "42P01" || (error as any).status === 404)) {
            markTableMissing("finance_donors");
          }
        } catch {
          // fallback
        }
      }
      return getLS<FinanceDonor[]>(LS_DONORS_KEY, []);
    },
    options?.forceRefresh
  );
}

export async function createDonor(
  donor: Omit<FinanceDonor, "id" | "created_at">
): Promise<{ success: boolean; data?: FinanceDonor; error?: string }> {
  invalidateFinanceCache(["donors"]);
  if (isSupabaseConfigured && !isTableMissing("finance_donors")) {
    try {
      const { data, error } = await supabase
        .from("finance_donors")
        .insert(donor)
        .select()
        .single();
      if (!error && data) {
        const current = getLS<FinanceDonor[]>(LS_DONORS_KEY, []);
        setLS(LS_DONORS_KEY, [...current, data]);
        invalidateFinanceCache(["donors"]);
        return { success: true, data };
      }
      if (error && (error.code === "42P01" || (error as any).status === 404)) {
        markTableMissing("finance_donors");
      } else if (error) {
        return { success: false, error: error.message };
      }
    } catch (err: any) {
      // fallback
    }
  }

  const list = getLS<FinanceDonor[]>(LS_DONORS_KEY, []);
  const newDonor: FinanceDonor = {
    ...donor,
    id: Date.now(),
    created_at: new Date().toISOString(),
  };
  setLS(LS_DONORS_KEY, [...list, newDonor]);
  invalidateFinanceCache(["donors"]);
  return { success: true, data: newDonor };
}
// ─── Active Ledger Status Helper ─────────────────────────────────────────────
// Include BOTH 'posted' and 'reversed' vouchers so reversal entries net to 0.00
export function isActiveLedgerStatus(status?: string | null): boolean {
  return status === "posted" || status === "reversed";
}

// ─── 4. VOUCHERS & DOUBLE ENTRY LEDGER ────────────────────────────────────────
export async function getVouchers(options?: { forceRefresh?: boolean }): Promise<FinanceVoucher[]> {
  return fetchWithDeduplication<FinanceVoucher[]>(
    "vouchers",
    CACHE_TTL.TRANSACTIONS,
    async () => {
      if (isSupabaseConfigured && !isTableMissing("finance_vouchers")) {
        try {
          const { data, error } = await supabase
            .from("finance_vouchers")
            .select(`
              *,
              finance_voucher_lines (
                id, voucher_id, account_id, fund_id, line_no, description, debit, credit
              )
            `)
            .order("transaction_date", { ascending: false })
            .order("id", { ascending: false });

          if (!error && data) {
            const mapped = data.map((v: any) => ({
              ...v,
              lines: v.finance_voucher_lines || [],
              total_debit: (v.finance_voucher_lines || []).reduce(
                (acc: number, l: any) => acc + Number(l.debit || 0),
                0
              ),
              total_credit: (v.finance_voucher_lines || []).reduce(
                (acc: number, l: any) => acc + Number(l.credit || 0),
                0
              ),
            }));
            setLS(LS_VOUCHERS_KEY, mapped);
            return mapped as FinanceVoucher[];
          }
          if (error && (error.code === "42P01" || (error as any).status === 404)) {
            markTableMissing("finance_vouchers");
          }
        } catch {
          // fallback
        }
      }
      return getLS<FinanceVoucher[]>(LS_VOUCHERS_KEY, []);
    },
    options?.forceRefresh
  );
}

export async function getVoucherLines(options?: { forceRefresh?: boolean }): Promise<FinanceVoucherLine[]> {
  return fetchWithDeduplication<FinanceVoucherLine[]>(
    "lines",
    CACHE_TTL.TRANSACTIONS,
    async () => {
      if (isSupabaseConfigured && !isTableMissing("finance_voucher_lines")) {
        try {
          const { data, error } = await supabase
            .from("finance_voucher_lines")
            .select(`
              id, voucher_id, account_id, fund_id, line_no, description, debit, credit, created_at,
              finance_vouchers (
                id, voucher_no, voucher_type, transaction_date, status, reference_no, payment_method, description
              ),
              chart_of_accounts (
                id, account_code, account_name, account_type
              ),
              finance_funds (
                id, fund_name, fund_type
              )
            `)
            .order("id", { ascending: true });

          if (!error && data) {
            setLS(LS_LINES_KEY, data);
            return data as any[];
          }
          if (error && (error.code === "42P01" || (error as any).status === 404)) {
            markTableMissing("finance_voucher_lines");
          }
        } catch {
          // fallback
        }
      }
      return getLS<FinanceVoucherLine[]>(LS_LINES_KEY, []);
    },
    options?.forceRefresh
  );
}

/**
 * Atomic Voucher Creator with balanced lines
 */
export async function createVoucherWithLines(
  voucher: Omit<FinanceVoucher, "id" | "created_at" | "updated_at">,
  lines: Omit<FinanceVoucherLine, "id" | "voucher_id" | "created_at">[]
): Promise<{ success: boolean; data?: FinanceVoucher; error?: string }> {
  // 1. Balance validation
  const totalDebit = lines.reduce((acc, l) => acc + Number(l.debit || 0), 0);
  const totalCredit = lines.reduce((acc, l) => acc + Number(l.credit || 0), 0);

  if (Math.abs(totalDebit - totalCredit) > 0.01 || totalDebit <= 0) {
    return {
      success: false,
      error: `Voucher is unbalanced! Total Debit: Rs. ${totalDebit.toFixed(2)}, Total Credit: Rs. ${totalCredit.toFixed(2)}. Debits must equal credits.`,
    };
  }

  if (lines.length < 2) {
    return {
      success: false,
      error: "A valid accounting voucher requires at least one Debit and one Credit line.",
    };
  }

  // Auto-generate sequential voucher_no if missing
  let voucherNo = voucher.voucher_no;
  if (!voucherNo || voucherNo.trim() === "") {
    voucherNo = await getNextVoucherNo(voucher.voucher_type);
  }

  // 2. Atomic RPC on Supabase (single transaction; satisfies deferred balance trigger)
  if (isSupabaseConfigured) {
    try {
      const rpcVoucher: Record<string, any> = {
        voucher_no: voucher.voucher_no?.trim() || "",
        voucher_type: voucher.voucher_type,
        source_module: voucher.source_module || "manual",
        source_record_id: voucher.source_record_id || null,
        transaction_date: voucher.transaction_date || new Date().toISOString().slice(0, 10),
        description: voucher.description || null,
        payment_method: voucher.payment_method || null,
        reference_no: voucher.reference_no || null,
        status: voucher.status || "draft",
        created_by: sanitizeUuid(voucher.created_by),
        approved_by: sanitizeUuid(voucher.approved_by),
        posted_by: sanitizeUuid(voucher.posted_by),
        approved_at: voucher.approved_at || null,
        posted_at: voucher.posted_at || null,
        reversed_voucher_id: voucher.reversed_voucher_id || null,
      };

      const rpcLines = lines.map((l, idx) => ({
        account_id: Number(l.account_id),
        fund_id: l.fund_id || null,
        line_no: idx + 1,
        description: l.description || voucher.description || "",
        debit: Number(l.debit || 0),
        credit: Number(l.credit || 0),
      }));

      const { data: rpcData, error: rpcErr } = await supabase.rpc("create_finance_voucher", {
        p_voucher: rpcVoucher,
        p_lines: rpcLines,
      });

      if (rpcErr) {
        return { success: false, error: rpcErr.message };
      }
      if (rpcData && !rpcData.success) {
        return { success: false, error: rpcData.error || "Failed to create voucher." };
      }
      if (rpcData?.success) {
        invalidateFinanceCache(["vouchers", "lines"]);
        const completeVoucher: FinanceVoucher = {
          id: rpcData.voucher_id,
          voucher_no: rpcData.voucher_no,
          voucher_type: voucher.voucher_type,
          source_module: voucher.source_module || "manual",
          source_record_id: voucher.source_record_id || null,
          transaction_date: rpcVoucher.transaction_date,
          description: rpcVoucher.description,
          payment_method: rpcVoucher.payment_method,
          reference_no: rpcVoucher.reference_no,
          status: rpcVoucher.status,
          created_by: rpcVoucher.created_by,
          approved_by: rpcVoucher.approved_by,
          posted_by: rpcVoucher.posted_by,
          approved_at: rpcVoucher.approved_at,
          posted_at: rpcVoucher.posted_at,
          reversed_voucher_id: rpcVoucher.reversed_voucher_id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          lines: rpcLines.map((l) => ({ ...l, voucher_id: rpcData.voucher_id })),
          total_debit: totalDebit,
          total_credit: totalCredit,
        };
        const curV = getLS<FinanceVoucher[]>(LS_VOUCHERS_KEY, []);
        setLS(LS_VOUCHERS_KEY, [completeVoucher, ...curV]);
        return { success: true, data: completeVoucher };
      }
    } catch (err: any) {
      return { success: false, error: err?.message || "Supabase voucher transaction error." };
    }
  }

  // 3. Fallback Local Storage
  const voucherId = Date.now();
  const lineItems: FinanceVoucherLine[] = lines.map((l, idx) => ({
    id: voucherId + idx + 1,
    voucher_id: voucherId,
    account_id: l.account_id,
    fund_id: l.fund_id || null,
    line_no: idx + 1,
    description: l.description || voucher.description || "",
    debit: Number(l.debit || 0),
    credit: Number(l.credit || 0),
    created_at: new Date().toISOString(),
  }));

  const completeVoucher: FinanceVoucher = {
    id: voucherId,
    voucher_no: voucherNo,
    voucher_type: voucher.voucher_type,
    source_module: voucher.source_module || "manual",
    source_record_id: voucher.source_record_id || null,
    transaction_date: voucher.transaction_date || new Date().toISOString().slice(0, 10),
    description: voucher.description || null,
    payment_method: voucher.payment_method || null,
    reference_no: voucher.reference_no || null,
    status: voucher.status || "draft",
    created_by: voucher.created_by || null,
    approved_by: voucher.approved_by || null,
    posted_by: voucher.posted_by || null,
    approved_at: voucher.approved_at || null,
    posted_at: voucher.posted_at || null,
    reversed_voucher_id: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    lines: lineItems,
    total_debit: totalDebit,
    total_credit: totalCredit,
  };

  const curV = getLS<FinanceVoucher[]>(LS_VOUCHERS_KEY, []);
  setLS(LS_VOUCHERS_KEY, [completeVoucher, ...curV]);

  const curL = getLS<FinanceVoucherLine[]>(LS_LINES_KEY, []);
  setLS(LS_LINES_KEY, [...curL, ...lineItems]);
  invalidateFinanceCache(["vouchers", "lines"]);

  return { success: true, data: completeVoucher };
}

/**
 * Post Voucher (Workflow: Draft/Approved -> Posted)
 */
export async function postVoucher(
  voucherId: number,
  userId: string | null
): Promise<{ success: boolean; error?: string }> {
  const userUuid = sanitizeUuid(userId);
  // Try RPC first
  if (isSupabaseConfigured) {
    try {
      if (userUuid) {
        const { data: rpcData, error: rpcErr } = await supabase.rpc(
          "post_finance_voucher",
          {
            p_voucher_id: voucherId,
            p_user_id: userUuid,
          }
        );
        if (!rpcErr && rpcData?.success) {
          return { success: true };
        }
      }

      // If RPC is not installed yet or failed, direct atomic update
      const updatePayload: Record<string, any> = {
        status: "posted",
        posted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (userUuid) updatePayload.posted_by = userUuid;

      let updErr: any = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await supabase
          .from("finance_vouchers")
          .update(updatePayload)
          .eq("id", voucherId);
        updErr = res.error;
        if (!updErr) break;
        if (updErr.message?.includes("posted_by")) {
          delete updatePayload.posted_by;
          continue;
        }
        break;
      }

      if (!updErr) {
        invalidateFinanceCache(["vouchers", "lines"]);
        return { success: true };
      }
    } catch {
      // fallback
    }
  }

  // Fallback Local
  const vouchers = getLS<FinanceVoucher[]>(LS_VOUCHERS_KEY, []);
  const target = vouchers.find((v) => v.id === voucherId);
  if (!target) return { success: false, error: "Voucher not found." };
  if (target.status === "posted") return { success: false, error: "Voucher is already posted." };

  setLS(
    LS_VOUCHERS_KEY,
    vouchers.map((v) =>
      v.id === voucherId
        ? {
            ...v,
            status: "posted" as VoucherStatus,
            posted_by: userId,
            posted_at: new Date().toISOString(),
          }
        : v
    )
  );
  invalidateFinanceCache(["vouchers", "lines"]);
  return { success: true };
}

/**
 * Reverse Voucher (Full Audit Preserving Reversal)
 */
export async function reverseVoucher(
  voucherId: number,
  userId: string | null,
  reason: string
): Promise<{ success: boolean; reversalVoucherNo?: string; error?: string }> {
  const userUuid = sanitizeUuid(userId);
  if (isSupabaseConfigured) {
    try {
      if (userUuid) {
        const { data: rpcData, error: rpcErr } = await supabase.rpc(
          "reverse_finance_voucher",
          {
            p_voucher_id: voucherId,
            p_user_id: userUuid,
            p_reason: reason || "Correction reversal",
          }
        );
        if (!rpcErr && rpcData?.success) {
          return { success: true, reversalVoucherNo: rpcData.reversal_voucher_no };
        }
      }
    } catch {
      // fallback
    }
  }

  // Local/Direct Reversal Logic
  const vouchers = await getVouchers();
  const orig = vouchers.find((v) => v.id === voucherId);
  if (!orig) return { success: false, error: "Original voucher not found." };
  if (orig.status !== "posted") {
    return { success: false, error: "Only posted vouchers can be reversed." };
  }
  if (orig.reversed_voucher_id) {
    return { success: false, error: "This voucher has already been reversed." };
  }

  const lines = orig.lines || [];
  const reversalVoucherNo = `REV-${orig.voucher_no}`;
  const invertedLines = lines.map((l, idx) => ({
    account_id: l.account_id,
    fund_id: l.fund_id,
    line_no: idx + 1,
    description: `Reversal of ${orig.voucher_no}: ${l.description || ""}`,
    debit: l.credit, // Invert
    credit: l.debit, // Invert
  }));

  const res = await createVoucherWithLines(
    {
      voucher_no: reversalVoucherNo,
      voucher_type: "journal",
      source_module: orig.source_module,
      source_record_id: orig.source_record_id,
      transaction_date: new Date().toISOString().slice(0, 10),
      description: `Reversal of ${orig.voucher_no}: ${reason}`,
      payment_method: orig.payment_method,
      reference_no: `REV-${orig.reference_no || orig.voucher_no}`,
      status: "posted",
      created_by: userId,
      approved_by: userId,
      posted_by: userId,
      approved_at: new Date().toISOString(),
      posted_at: new Date().toISOString(),
      reversed_voucher_id: null,
    },
    invertedLines
  );

  if (!res.success || !res.data) {
    return { success: false, error: res.error || "Failed to create reversal voucher." };
  }

  // Mark original as reversed
  if (isSupabaseConfigured) {
    await supabase
      .from("finance_vouchers")
      .update({
        status: "reversed",
        reversed_voucher_id: res.data.id,
      })
      .eq("id", voucherId);
  }

  const curV = getLS<FinanceVoucher[]>(LS_VOUCHERS_KEY, []);
  setLS(
    LS_VOUCHERS_KEY,
    curV.map((v) =>
      v.id === voucherId
        ? { ...v, status: "reversed" as VoucherStatus, reversed_voucher_id: res.data!.id }
        : v
    )
  );
  invalidateFinanceCache(["vouchers", "lines"]);

  return { success: true, reversalVoucherNo };
}

// ─── 5. DONATIONS WORKFLOW ───────────────────────────────────────────────────
export async function getDonations(options?: { forceRefresh?: boolean }): Promise<FinanceDonation[]> {
  return fetchWithDeduplication<FinanceDonation[]>(
    "donations",
    CACHE_TTL.TRANSACTIONS,
    async () => {
      if (isSupabaseConfigured && !isTableMissing("finance_donations")) {
        try {
          const { data, error } = await supabase
            .from("finance_donations")
            .select(`
              *,
              finance_donors ( id, donor_name, donor_type, phone, email, cnic ),
              finance_funds ( id, fund_name, fund_type ),
              finance_vouchers ( id, voucher_no, status, transaction_date )
            `)
            .order("donation_date", { ascending: false })
            .order("id", { ascending: false });

          if (!error && data) {
            const mapped = data.map((d: any) => ({
              ...d,
              donor: d.finance_donors,
              fund: d.finance_funds,
              voucher: d.finance_vouchers,
            }));
            setLS(LS_DONATIONS_KEY, mapped);
            return mapped as FinanceDonation[];
          }
          if (error && (error.code === "42P01" || (error as any).status === 404)) {
            markTableMissing("finance_donations");
          }
        } catch {
          // fallback
        }
      }
      return getLS<FinanceDonation[]>(LS_DONATIONS_KEY, []);
    },
    options?.forceRefresh
  );
}

export interface CreateDonationPayload {
  donor_id?: number | null;
  donor_name?: string;
  donor_phone?: string;
  donor_email?: string;
  donor_cnic?: string;
  is_anonymous?: boolean;
  fund_id: number;
  donation_type: DonationType;
  amount: number;
  payment_method: PaymentMethod;
  donation_date?: string;
  receiving_account_id?: number;
  reference_no?: string;
  project_name?: string;
  notes?: string;
  created_by?: string | null;
}

export async function createDonation(
  payload: CreateDonationPayload
): Promise<{ success: boolean; data?: FinanceDonation; error?: string }> {
  const accounts = await getChartOfAccounts();
  const funds = await getFunds();

  // Find target fund
  const targetFund = funds.find((f) => f.id === payload.fund_id);
  if (!targetFund) {
    return { success: false, error: "Selected fund does not exist." };
  }

  // 1. Resolve / Create Donor
  let donorId = payload.donor_id || null;
  if (!donorId && !payload.is_anonymous && payload.donor_name) {
    const dRes = await createDonor({
      donor_name: payload.donor_name,
      donor_type: "individual",
      phone: payload.donor_phone || null,
      email: payload.donor_email || null,
      cnic: payload.donor_cnic || null,
      address: null,
      city: null,
      notes: null,
      is_active: true,
    });
    if (dRes.success && dRes.data) {
      donorId = dRes.data.id;
    }
  }

  // 2. Atomic RPC on Supabase (single transaction: voucher + double-entry lines + donation)
  if (isSupabaseConfigured && !isTableMissing("finance_donations")) {
    const { data: rpcData, error: rpcErr } = await supabase.rpc("record_donation_with_voucher", {
      p_donor_id: donorId,
      p_fund_id: payload.fund_id,
      p_donation_type: payload.donation_type,
      p_amount: payload.amount,
      p_payment_method: payload.payment_method,
      p_donation_date: payload.donation_date || new Date().toISOString().slice(0, 10),
      p_receiving_account_id: payload.receiving_account_id || null,
      p_project_name: payload.project_name || null,
      p_reference_no: payload.reference_no || null,
      p_notes: payload.notes || null,
      p_user_id: sanitizeUuid(payload.created_by),
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }
    if (rpcData && !rpcData.success) {
      return { success: false, error: rpcData.error || "Failed to record donation." };
    }
    if (rpcData?.success) {
      invalidateFinanceCache(["donations", "vouchers", "lines", "funds"]);
      const fullDonation: FinanceDonation = {
        id: rpcData.donation_id,
        receipt_no: rpcData.receipt_no,
        donor_id: donorId,
        fund_id: payload.fund_id,
        donation_type: payload.donation_type,
        amount: payload.amount,
        currency: "PKR",
        payment_method: payload.payment_method,
        donation_date: payload.donation_date || new Date().toISOString().slice(0, 10),
        project_name: payload.project_name || null,
        reference_no: payload.reference_no || null,
        notes: payload.notes || null,
        voucher_id: rpcData.voucher_id,
        status: "received",
        created_by: sanitizeUuid(payload.created_by),
        created_at: new Date().toISOString(),
        fund: targetFund,
      };
      return { success: true, data: fullDonation };
    }
  }

  // Fallback Local Storage (offline / unconfigured)
  const debitAccCode = payload.payment_method === "cash" ? "1001" : "1003";
  const debitAcc =
    (payload.receiving_account_id
      ? accounts.find((a) => a.id === payload.receiving_account_id)
      : undefined) || accounts.find((a) => a.account_code === debitAccCode);
  if (!debitAcc) {
    return { success: false, error: `Account ${debitAccCode} not found in Chart of Accounts.` };
  }

  // 3. Select Credit Income Account
  let creditAccCode = "4001"; // General
  if (payload.donation_type === "zakat") creditAccCode = "4002";
  else if (payload.donation_type === "sadaqah") creditAccCode = "4003";
  else if (payload.donation_type === "fitrana") creditAccCode = "4004";
  else if (payload.donation_type === "grant") creditAccCode = "4005";
  else if (payload.donation_type === "project") creditAccCode = "4006";

  const creditAcc = accounts.find((a) => a.account_code === creditAccCode) || accounts.find((a) => a.account_code === "4001");
  if (!creditAcc) {
    return { success: false, error: "Income account not found in Chart of Accounts." };
  }

  // 4. Generate strictly sequential receipt and voucher numbers
  const receiptNo = await getNextReceiptNo();
  const voucherNo = await getNextVoucherNo("receipt");

  // 5. Create Receipt Voucher (Auto-posted)
  const vLines: Omit<FinanceVoucherLine, "id" | "voucher_id" | "created_at">[] = [
    {
      account_id: debitAcc.id,
      fund_id: payload.fund_id,
      line_no: 1,
      description: `Donation received via ${payload.payment_method} (${receiptNo})`,
      debit: payload.amount,
      credit: 0,
    },
    {
      account_id: creditAcc.id,
      fund_id: payload.fund_id,
      line_no: 2,
      description: `${payload.donation_type.toUpperCase()} Donation credited to ${targetFund.fund_name}`,
      debit: 0,
      credit: payload.amount,
    },
  ];

  const vRes = await createVoucherWithLines(
    {
      voucher_no: voucherNo,
      voucher_type: "receipt",
      source_module: "donation",
      source_record_id: receiptNo,
      transaction_date: payload.donation_date || new Date().toISOString().slice(0, 10),
      description: `${payload.donation_type.toUpperCase()} Donation from ${payload.is_anonymous ? "Anonymous" : payload.donor_name || "Supporter"} (${receiptNo})`,
      payment_method: payload.payment_method,
      reference_no: payload.reference_no || receiptNo,
      status: "posted",
      created_by: payload.created_by || null,
      approved_by: payload.created_by || null,
      posted_by: payload.created_by || null,
      approved_at: new Date().toISOString(),
      posted_at: new Date().toISOString(),
      reversed_voucher_id: null,
    },
    vLines
  );

  if (!vRes.success || !vRes.data) {
    return { success: false, error: vRes.error || "Failed to create accounting voucher for donation." };
  }

  // 6. Save Donation Record
  const donationPayload: any = {
    receipt_no: receiptNo,
    donor_id: donorId,
    fund_id: payload.fund_id,
    donation_type: payload.donation_type,
    amount: payload.amount,
    currency: "PKR",
    payment_method: payload.payment_method,
    donation_date: payload.donation_date || new Date().toISOString().slice(0, 10),
    project_name: payload.project_name || null,
    reference_no: payload.reference_no || null,
    notes: payload.notes || null,
    voucher_id: vRes.data.id,
    status: "received",
  };

  const donorUserUuid = sanitizeUuid(payload.created_by);
  if (donorUserUuid) donationPayload.created_by = donorUserUuid;

  if (isSupabaseConfigured) {
    try {
      let dData: any = null;
      let dError: any = null;

      for (let attempt = 0; attempt < 5; attempt++) {
        const res = await supabase
          .from("finance_donations")
          .insert(donationPayload)
          .select()
          .single();

        dData = res.data;
        dError = res.error;

        if (!dError) break;

        const colMatch = dError.message?.match(/Could not find the '([^']+)' column of 'finance_donations'/i);
        if (colMatch && colMatch[1] && colMatch[1] in donationPayload) {
          console.warn(`Stripping unknown column '${colMatch[1]}' from finance_donations insert.`);
          delete donationPayload[colMatch[1]];
          continue;
        }

        if (dError.code === "23503" || dError.message?.toLowerCase().includes("foreign key") || dError.message?.includes("fkey")) {
          donationPayload.created_by = null;
          continue;
        }

        break;
      }

      if (!dError && dData) {
        const fullDonation: FinanceDonation = {
          ...dData,
          receipt_no: receiptNo,
          fund: targetFund,
          voucher: vRes.data,
        };
        const curD = getLS<FinanceDonation[]>(LS_DONATIONS_KEY, []);
        setLS(LS_DONATIONS_KEY, [fullDonation, ...curD]);
        invalidateFinanceCache(["donations", "vouchers", "lines", "funds"]);
        return { success: true, data: fullDonation };
      }
    } catch {
      // fallback
    }
  }

  const localDonation: FinanceDonation = {
    ...donationPayload,
    id: Date.now(),
    receipt_no: receiptNo,
    created_at: new Date().toISOString(),
    fund: targetFund,
    voucher: vRes.data,
  };
  const curD = getLS<FinanceDonation[]>(LS_DONATIONS_KEY, []);
  setLS(LS_DONATIONS_KEY, [localDonation, ...curD]);
  invalidateFinanceCache(["donations", "vouchers", "lines", "funds"]);

  return { success: true, data: localDonation };
}

// ─── 6. PETTY CASH MODULE ─────────────────────────────────────────────────────
export async function getPettyCashMetrics(): Promise<{
  balance: number;
  totalCashIn: number;
  totalExpenses: number;
  custodianAccounts: ChartOfAccount[];
}> {
  const accounts = await getChartOfAccounts();
  const pettyAcc = accounts.find((a) => a.account_code === "1002");
  const lines = await getVoucherLines();

  if (!pettyAcc) {
    return { balance: 0, totalCashIn: 0, totalExpenses: 0, custodianAccounts: [] };
  }

  // Filter active ledger lines for 1002
  const postedPettyLines = lines.filter(
    (l) => l.account_id === pettyAcc.id && isActiveLedgerStatus((l as any).finance_vouchers?.status)
  );

  const totalCashIn = postedPettyLines.reduce((acc, l) => acc + Number(l.debit || 0), 0);
  const totalExpenses = postedPettyLines.reduce((acc, l) => acc + Number(l.credit || 0), 0);
  const balance = totalCashIn - totalExpenses;

  return {
    balance,
    totalCashIn,
    totalExpenses,
    custodianAccounts: accounts.filter((a) => a.parent_id === pettyAcc.id || a.id === pettyAcc.id),
  };
}

/**
 * Transfer from Bank to Petty Cash (CONTRA Voucher - Not an Expense)
 */
export async function transferBankToPettyCash(
  amount: number,
  referenceNo: string,
  userId: string | null,
  description?: string,
  transactionDate?: string
): Promise<{ success: boolean; data?: FinanceVoucher; error?: string }> {
  if (amount <= 0) return { success: false, error: "Transfer amount must be greater than zero." };

  const accounts = await getChartOfAccounts();
  const pettyAcc = accounts.find((a) => a.account_code === "1002");
  const bankAcc = accounts.find((a) => a.account_code === "1003");

  if (!pettyAcc || !bankAcc) {
    return { success: false, error: "Petty Cash (1002) or Bank (1003) account missing in Chart of Accounts." };
  }

  const voucherNo = await getNextVoucherNo("contra");

  const lines: Omit<FinanceVoucherLine, "id" | "voucher_id" | "created_at">[] = [
    {
      account_id: pettyAcc.id,
      fund_id: null,
      line_no: 1,
      description: description || "Replenishment: Bank transfer to Petty Cash",
      debit: amount,
      credit: 0,
    },
    {
      account_id: bankAcc.id,
      fund_id: null,
      line_no: 2,
      description: description || "Withdrawal: Bank transfer to Petty Cash",
      debit: 0,
      credit: amount,
    },
  ];

  return createVoucherWithLines(
    {
      voucher_no: voucherNo,
      voucher_type: "contra",
      source_module: "petty_cash",
      source_record_id: referenceNo || voucherNo,
      transaction_date: transactionDate || new Date().toISOString().slice(0, 10),
      description: description || `Contra Transfer: Bank to Petty Cash (${formatPKR(amount)})`,
      payment_method: "bank_transfer",
      reference_no: referenceNo || voucherNo,
      status: "posted",
      created_by: userId,
      approved_by: userId,
      posted_by: userId,
      approved_at: new Date().toISOString(),
      posted_at: new Date().toISOString(),
      reversed_voucher_id: null,
    },
    lines
  );
}

/**
 * Record Petty Cash Expense (Payment Voucher: Debit Expense, Credit Petty Cash)
 */
export async function recordPettyCashExpense(
  expenseAccountId: number,
  fundId: number | null,
  amount: number,
  description: string,
  referenceNo: string,
  userId: string | null,
  transactionDate?: string
): Promise<{ success: boolean; data?: FinanceVoucher; error?: string }> {
  if (amount <= 0) return { success: false, error: "Expense amount must be greater than zero." };

  const accounts = await getChartOfAccounts();
  const pettyAcc = accounts.find((a) => a.account_code === "1002");
  const expenseAcc = accounts.find((a) => a.id === expenseAccountId);

  if (!pettyAcc) return { success: false, error: "Petty Cash account (1002) not found." };
  if (!expenseAcc) return { success: false, error: "Selected expense account not found." };

  // 1. Atomic RPC on Supabase (single transaction: PV + double-entry lines)
  if (isSupabaseConfigured && !isTableMissing("finance_vouchers")) {
    const { data: rpcData, error: rpcErr } = await supabase.rpc("record_petty_cash_expense", {
      p_expense_account_id: expenseAccountId,
      p_fund_id: fundId || null,
      p_amount: amount,
      p_description: description || `${expenseAcc.account_name} paid via Petty Cash`,
      p_reference_no: referenceNo?.trim() || null,
      p_transaction_date: transactionDate || new Date().toISOString().slice(0, 10),
      p_user_id: sanitizeUuid(userId),
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }
    if (rpcData && !rpcData.success) {
      return { success: false, error: rpcData.error || "Failed to record petty cash expense." };
    }
    if (rpcData?.success) {
      invalidateFinanceCache(["vouchers", "lines"]);
      return {
        success: true,
        data: {
          id: rpcData.voucher_id,
          voucher_no: rpcData.voucher_no,
          voucher_type: "payment",
          source_module: "petty_cash",
          source_record_id: referenceNo || rpcData.voucher_no,
          transaction_date: transactionDate || new Date().toISOString().slice(0, 10),
          description: `Petty Cash Expense: ${description}`,
          payment_method: "cash",
          reference_no: referenceNo || rpcData.voucher_no,
          status: "posted",
          created_by: sanitizeUuid(userId),
          approved_by: sanitizeUuid(userId),
          posted_by: sanitizeUuid(userId),
          approved_at: new Date().toISOString(),
          posted_at: new Date().toISOString(),
          reversed_voucher_id: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      };
    }
  }

  const voucherNo = await getNextVoucherNo("payment");

  const lines: Omit<FinanceVoucherLine, "id" | "voucher_id" | "created_at">[] = [
    {
      account_id: expenseAcc.id,
      fund_id: fundId,
      line_no: 1,
      description: description || `${expenseAcc.account_name} paid via Petty Cash`,
      debit: amount,
      credit: 0,
    },
    {
      account_id: pettyAcc.id,
      fund_id: fundId,
      line_no: 2,
      description: `Disbursement from Petty Cash: ${description}`,
      debit: 0,
      credit: amount,
    },
  ];

  return createVoucherWithLines(
    {
      voucher_no: voucherNo,
      voucher_type: "payment",
      source_module: "petty_cash",
      source_record_id: referenceNo || voucherNo,
      transaction_date: transactionDate || new Date().toISOString().slice(0, 10),
      description: `Petty Cash Expense: ${description}`,
      payment_method: "cash",
      reference_no: referenceNo || voucherNo,
      status: "posted",
      created_by: userId,
      approved_by: userId,
      posted_by: userId,
      approved_at: new Date().toISOString(),
      posted_at: new Date().toISOString(),
      reversed_voucher_id: null,
    },
    lines
  );
}

// ─── 7. BILLS & EXPENSE INVOICES MANAGEMENT ───────────────────────────────────
export async function getBills(options?: { forceRefresh?: boolean }): Promise<FinanceBill[]> {
  return fetchWithDeduplication<FinanceBill[]>(
    "bills",
    CACHE_TTL.TRANSACTIONS,
    async () => {
      if (isSupabaseConfigured && !isTableMissing("finance_bills")) {
        try {
          const { data, error } = await supabase
            .from("finance_bills")
            .select(`
              *,
              chart_of_accounts ( id, account_code, account_name ),
              finance_funds ( id, fund_name, fund_type ),
              finance_bill_payments ( id, bill_id, payment_amount, payment_date, payment_method, reference_no, voucher_id )
            `)
            .order("bill_date", { ascending: false })
            .order("id", { ascending: false });

          if (!error && data) {
            const mapped = data.map((b: any) => ({
              ...b,
              expense_account: b.chart_of_accounts,
              fund: b.finance_funds,
              payments: b.finance_bill_payments || [],
            }));
            setLS(LS_BILLS_KEY, mapped);
            return mapped as FinanceBill[];
          }
          if (error && (error.code === "42P01" || (error as any).status === 404)) {
            markTableMissing("finance_bills");
          }
        } catch {
          // fallback
        }
      }
      return getLS<FinanceBill[]>(LS_BILLS_KEY, []);
    },
    options?.forceRefresh
  );
}

export interface CreateBillPayload {
  vendor_name: string;
  vendor_phone?: string;
  expense_account_id: number;
  fund_id?: number | null;
  bill_category?: string;
  description?: string;
  bill_date?: string;
  due_date?: string;
  total_amount: number;
  reference_no?: string;
  attachment_path?: string;
  created_by?: string | null;
}

/**
 * Create Bill: Recognises expense immediately via JV (Debit Expense, Credit Accounts Payable 2001)
 */
export async function createBill(
  payload: CreateBillPayload
): Promise<{ success: boolean; data?: FinanceBill; error?: string }> {
  if (payload.total_amount <= 0) {
    return { success: false, error: "Total bill amount must be greater than zero." };
  }

  const accounts = await getChartOfAccounts();
  const apAcc = accounts.find((a) => a.account_code === "2001");
  const expenseAcc = accounts.find((a) => a.id === payload.expense_account_id);

  if (!apAcc) return { success: false, error: "Accounts Payable (2001) not found in Chart of Accounts." };
  if (!expenseAcc) return { success: false, error: "Selected expense account not found." };

  // 1. Atomic RPC on Supabase (single transaction: JV + bill)
  if (isSupabaseConfigured && !isTableMissing("finance_bills")) {
    const { data: rpcData, error: rpcErr } = await supabase.rpc("create_bill_with_voucher", {
      p_vendor_name: payload.vendor_name,
      p_expense_account_id: payload.expense_account_id,
      p_total_amount: payload.total_amount,
      p_fund_id: payload.fund_id || null,
      p_vendor_phone: payload.vendor_phone || null,
      p_bill_category: payload.bill_category || "General Expense",
      p_description: payload.description || null,
      p_bill_date: payload.bill_date || new Date().toISOString().slice(0, 10),
      p_due_date: payload.due_date || null,
      p_reference_no: payload.reference_no || null,
      p_attachment_path: payload.attachment_path || null,
      p_user_id: sanitizeUuid(payload.created_by),
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }
    if (rpcData && !rpcData.success) {
      return { success: false, error: rpcData.error || "Failed to create bill." };
    }
    if (rpcData?.success) {
      invalidateFinanceCache(["bills", "vouchers", "lines"]);
      const fullBill: FinanceBill = {
        id: rpcData.bill_id,
        bill_no: rpcData.bill_no,
        vendor_name: payload.vendor_name,
        vendor_phone: payload.vendor_phone || null,
        expense_account_id: payload.expense_account_id,
        fund_id: payload.fund_id || null,
        bill_category: payload.bill_category || "General Expense",
        description: payload.description || null,
        bill_date: payload.bill_date || new Date().toISOString().slice(0, 10),
        due_date: payload.due_date || null,
        total_amount: payload.total_amount,
        paid_amount: 0,
        currency: "PKR",
        status: "approved",
        attachment_path: payload.attachment_path || null,
        voucher_id: rpcData.voucher_id,
        created_by: sanitizeUuid(payload.created_by),
        approved_by: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        expense_account: expenseAcc,
        payments: [],
      };
      return { success: true, data: fullBill };
    }
  }

  const billNo = await getNextBillNo();
  const voucherNo = await getNextVoucherNo("journal");
  const resolvedRef = payload.reference_no?.trim() || billNo;

  // 1. Journal Voucher recognising Expense and Accounts Payable liability
  const lines: Omit<FinanceVoucherLine, "id" | "voucher_id" | "created_at">[] = [
    {
      account_id: expenseAcc.id,
      fund_id: payload.fund_id || null,
      line_no: 1,
      description: `Bill recognition: ${payload.vendor_name} - ${payload.description || expenseAcc.account_name}`,
      debit: payload.total_amount,
      credit: 0,
    },
    {
      account_id: apAcc.id,
      fund_id: payload.fund_id || null,
      line_no: 2,
      description: `Payable to vendor: ${payload.vendor_name} (${billNo})`,
      debit: 0,
      credit: payload.total_amount,
    },
  ];

  const vRes = await createVoucherWithLines(
    {
      voucher_no: voucherNo,
      voucher_type: "journal",
      source_module: "bill",
      source_record_id: billNo,
      transaction_date: payload.bill_date || new Date().toISOString().slice(0, 10),
      description: `Bill Recognised: ${payload.vendor_name} (${billNo})`,
      payment_method: null,
      reference_no: resolvedRef,
      status: "posted",
      created_by: payload.created_by || null,
      approved_by: payload.created_by || null,
      posted_by: payload.created_by || null,
      approved_at: new Date().toISOString(),
      posted_at: new Date().toISOString(),
      reversed_voucher_id: null,
    },
    lines
  );

  if (!vRes.success || !vRes.data) {
    return { success: false, error: vRes.error || "Failed to create accounting journal voucher for bill." };
  }

  // 2. Insert Bill Record
  const billPayload: any = {
    bill_no: billNo,
    vendor_name: payload.vendor_name,
    vendor_phone: payload.vendor_phone || null,
    expense_account_id: payload.expense_account_id,
    fund_id: payload.fund_id || null,
    bill_category: payload.bill_category || "General Expense",
    description: payload.description || null,
    bill_date: payload.bill_date || new Date().toISOString().slice(0, 10),
    due_date: payload.due_date || null,
    total_amount: payload.total_amount,
    paid_amount: 0,
    currency: "PKR",
    status: "approved",
    attachment_path: payload.attachment_path || null,
    voucher_id: vRes.data.id,
  };

  const billUserUuid = sanitizeUuid(payload.created_by);
  if (billUserUuid) billPayload.created_by = billUserUuid;

  if (isSupabaseConfigured) {
    try {
      let bData: any = null;
      let bErr: any = null;

      for (let attempt = 0; attempt < 5; attempt++) {
        const res = await supabase
          .from("finance_bills")
          .insert(billPayload)
          .select()
          .single();

        bData = res.data;
        bErr = res.error;

        if (!bErr) break;

        const colMatch = bErr.message?.match(/Could not find the '([^']+)' column of 'finance_bills'/i);
        if (colMatch && colMatch[1] && colMatch[1] in billPayload) {
          console.warn(`Stripping unknown column '${colMatch[1]}' from finance_bills insert.`);
          delete billPayload[colMatch[1]];
          continue;
        }

        if (bErr.code === "23503" || bErr.message?.toLowerCase().includes("foreign key") || bErr.message?.includes("fkey")) {
          billPayload.created_by = null;
          continue;
        }

        break;
      }

      if (!bErr && bData) {
        const fullBill: FinanceBill = {
          ...bData,
          bill_no: billNo,
          expense_account: expenseAcc,
          payments: [],
        };
        const curB = getLS<FinanceBill[]>(LS_BILLS_KEY, []);
        setLS(LS_BILLS_KEY, [fullBill, ...curB]);
        invalidateFinanceCache(["bills", "vouchers", "lines"]);
        return { success: true, data: fullBill };
      }
    } catch {
      // fallback
    }
  }

  const localBill: FinanceBill = {
    ...billPayload,
    id: Date.now(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    expense_account: expenseAcc,
    payments: [],
  };
  const curB = getLS<FinanceBill[]>(LS_BILLS_KEY, []);
  setLS(LS_BILLS_KEY, [localBill, ...curB]);
  invalidateFinanceCache(["bills", "vouchers", "lines"]);

  return { success: true, data: localBill };
}

/**
 * Record Payment against an existing bill (Debit Accounts Payable 2001, Credit Cash 1001/Bank 1003)
 * Note: Does NOT record a duplicate expense!
 */
export async function payBill(
  billId: number,
  paymentAmount: number,
  paymentMethod: PaymentMethod,
  referenceNo: string,
  notes: string,
  userId: string | null,
  paymentDate?: string,
  paymentAccountId?: number
): Promise<{ success: boolean; error?: string }> {
  if (paymentAmount <= 0) {
    return { success: false, error: "Payment amount must be greater than zero." };
  }

  const bills = await getBills();
  const bill = bills.find((b) => b.id === billId);
  if (!bill) return { success: false, error: "Bill not found." };

  const outstanding = bill.total_amount - (bill.paid_amount || 0);
  if (paymentAmount > outstanding + 0.01) {
    return {
      success: false,
      error: `Payment amount (${formatPKR(paymentAmount)}) exceeds outstanding balance (${formatPKR(outstanding)}).`,
    };
  }

  const accounts = await getChartOfAccounts();
  const apAcc = accounts.find((a) => a.account_code === "2001");
  const creditAccCode = paymentMethod === "cash" ? "1001" : "1003";
  const creditAcc =
    (paymentAccountId ? accounts.find((a) => a.id === paymentAccountId) : undefined) ||
    accounts.find((a) => a.account_code === creditAccCode);

  if (!apAcc || !creditAcc) {
    return { success: false, error: "Accounts Payable or Cash/Bank account missing in Chart of Accounts." };
  }

  // 1. Atomic RPC on Supabase (single transaction: PV + bill payment + trigger sync)
  if (isSupabaseConfigured && !isTableMissing("finance_bill_payments")) {
    const { data: rpcData, error: rpcErr } = await supabase.rpc("pay_bill_with_voucher", {
      p_bill_id: billId,
      p_payment_amount: paymentAmount,
      p_payment_method: paymentMethod,
      p_payment_date: paymentDate || new Date().toISOString().slice(0, 10),
      p_payment_account_id: paymentAccountId || null,
      p_reference_no: referenceNo?.trim() || null,
      p_notes: notes?.trim() || null,
      p_user_id: sanitizeUuid(userId),
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }
    if (rpcData && !rpcData.success) {
      return { success: false, error: rpcData.error || "Failed to record bill payment." };
    }
    if (rpcData?.success) {
      invalidateFinanceCache(["bills", "vouchers", "lines"]);
      return { success: true };
    }
  }

  const voucherNo = await getNextVoucherNo("payment");

  // 1. Payment Voucher: Debit Accounts Payable, Credit Cash/Bank
  const lines: Omit<FinanceVoucherLine, "id" | "voucher_id" | "created_at">[] = [
    {
      account_id: apAcc.id,
      fund_id: bill.fund_id || null,
      line_no: 1,
      description: `Payment against Bill ${bill.bill_no} (${bill.vendor_name})`,
      debit: paymentAmount,
      credit: 0,
    },
    {
      account_id: creditAcc.id,
      fund_id: bill.fund_id || null,
      line_no: 2,
      description: `Settlement via ${paymentMethod} for Bill ${bill.bill_no}`,
      debit: 0,
      credit: paymentAmount,
    },
  ];

  const vRes = await createVoucherWithLines(
    {
      voucher_no: voucherNo,
      voucher_type: "payment",
      source_module: "bill",
      source_record_id: bill.bill_no,
      transaction_date: paymentDate || new Date().toISOString().slice(0, 10),
      description: `Payment to ${bill.vendor_name} for Bill ${bill.bill_no}`,
      payment_method: paymentMethod,
      reference_no: referenceNo || voucherNo,
      status: "posted",
      created_by: userId,
      approved_by: userId,
      posted_by: userId,
      approved_at: new Date().toISOString(),
      posted_at: new Date().toISOString(),
      reversed_voucher_id: null,
    },
    lines
  );

  if (!vRes.success || !vRes.data) {
    return { success: false, error: vRes.error || "Failed to create payment voucher." };
  }

  // 2. Update Bill paid_amount & status
  const newPaid = Number(bill.paid_amount || 0) + paymentAmount;
  const newStatus = newPaid >= bill.total_amount - 0.01 ? "paid" : "partially_paid";
  const paymentDateStr = paymentDate || new Date().toISOString().slice(0, 10);
  const paymentUserUuid = sanitizeUuid(userId);
  let savedPayment: FinanceBillPayment | null = null;

  if (isSupabaseConfigured) {
    try {
      await supabase
        .from("finance_bills")
        .update({
          paid_amount: newPaid,
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", billId);

      const bpPayload: Record<string, any> = {
        bill_id: billId,
        voucher_id: vRes.data.id,
        payment_amount: paymentAmount,
        payment_date: paymentDateStr,
        payment_method: paymentMethod,
        reference_no: referenceNo?.trim() || null,
        notes: notes?.trim() || null,
      };
      if (paymentUserUuid) bpPayload.created_by = paymentUserUuid;

      for (let attempt = 0; attempt < 3; attempt++) {
        const bpRes = await supabase
          .from("finance_bill_payments")
          .insert(bpPayload)
          .select()
          .single();

        if (!bpRes.error && bpRes.data) {
          savedPayment = bpRes.data as FinanceBillPayment;
          break;
        }
        if (bpRes.error && (bpRes.error.code === "23503" || bpRes.error.message?.toLowerCase().includes("foreign key"))) {
          bpPayload.created_by = null;
          continue;
        }
        break;
      }
    } catch {
      // fallback
    }
  }

  const localPayment: FinanceBillPayment = savedPayment || {
    id: Date.now(),
    bill_id: billId,
    voucher_id: vRes.data.id,
    payment_amount: paymentAmount,
    payment_date: paymentDateStr,
    payment_method: paymentMethod,
    reference_no: referenceNo?.trim() || null,
    notes: notes?.trim() || null,
    created_by: paymentUserUuid,
    created_at: new Date().toISOString(),
  };

  // Update local
  const curB = getLS<FinanceBill[]>(LS_BILLS_KEY, []);
  setLS(
    LS_BILLS_KEY,
    curB.map((b) =>
      b.id === billId
        ? {
            ...b,
            paid_amount: newPaid,
            status: newStatus as any,
            payments: [...(b.payments || []), localPayment],
          }
        : b
    )
  );
  const curBP = getLS<FinanceBillPayment[]>(LS_BILL_PAYMENTS_KEY, []);
  setLS(LS_BILL_PAYMENTS_KEY, [localPayment, ...curBP]);
  invalidateFinanceCache(["bills", "vouchers", "lines"]);

  return { success: true };
}

// ─── 8. ACCOUNT BALANCES & GENERAL LEDGER (Server-Side Optimized) ────────────
export async function getAccountBalances(asOfDate?: string): Promise<
  {
    account_id: number;
    account_code: string;
    account_name: string;
    account_type: string;
    parent_id: number | null;
    is_header: boolean;
    total_debit: number;
    total_credit: number;
    balance: number;
  }[]
> {
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase.rpc("get_account_balances", {
        p_as_of: asOfDate || new Date().toISOString().slice(0, 10),
      });
      if (!error && Array.isArray(data)) {
        return data.map((row: any) => ({
          ...row,
          total_debit: Number(row.total_debit || 0),
          total_credit: Number(row.total_credit || 0),
          balance: Number(row.balance || 0),
        }));
      }
    } catch {
      // fallback below
    }
  }

  const [accounts, lines] = await Promise.all([getChartOfAccounts(), getVoucherLines()]);
  const targetDate = asOfDate || new Date().toISOString().slice(0, 10);
  const totals = new Map<number, { d: number; c: number }>();

  lines.forEach((l: any) => {
    const st = l.finance_vouchers?.status;
    const txDate = l.finance_vouchers?.transaction_date || l.created_at?.slice(0, 10);
    if (!isActiveLedgerStatus(st) || (txDate && txDate > targetDate)) return;
    const cur = totals.get(l.account_id) || { d: 0, c: 0 };
    cur.d += Number(l.debit || 0);
    cur.c += Number(l.credit || 0);
    totals.set(l.account_id, cur);
  });

  return accounts.map((a) => {
    const { d, c } = totals.get(a.id) || { d: 0, c: 0 };
    const isDebitNormal = a.account_type === "asset" || a.account_type === "expense";
    return {
      account_id: a.id,
      account_code: a.account_code,
      account_name: a.account_name,
      account_type: a.account_type,
      parent_id: a.parent_id,
      is_header: Boolean(a.is_header),
      total_debit: d,
      total_credit: c,
      balance: isDebitNormal ? d - c : c - d,
    };
  });
}

export async function calculateGeneralLedger(
  accountId: number | null,
  fundId: number | null,
  dateFrom: string,
  dateTo: string
): Promise<LedgerReportData> {
  const [accounts, funds] = await Promise.all([getChartOfAccounts(), getFunds()]);
  const targetAccount = accounts.find((a) => a.id === accountId);
  const targetFund = funds.find((f) => f.id === fundId);

  if (isSupabaseConfigured) {
    try {
      const { data: rpcData, error: rpcErr } = await supabase.rpc("get_general_ledger", {
        p_account_id: accountId || null,
        p_fund_id: fundId || null,
        p_date_from: dateFrom,
        p_date_to: dateTo,
      });

      if (!rpcErr && rpcData) {
        const entries: LedgerEntry[] = (rpcData.entries || []).map((r: any) => ({
          line_id: Number(r.line_id || 0),
          voucher_id: Number(r.voucher_id || 0),
          voucher_no: r.voucher_no || "",
          voucher_type: r.voucher_type || "journal",
          transaction_date: r.transaction_date || "",
          account_code: r.account_code || "",
          account_name: r.account_name || "",
          account_type: r.account_type || "asset",
          fund_name: r.fund_name || null,
          description: r.description || "",
          reference_no: r.reference_no || null,
          payment_method: r.payment_method || null,
          debit: Number(r.debit || 0),
          credit: Number(r.credit || 0),
          balance_after: Number(r.balance_after || 0),
        }));

        const reportNo = `LED-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
        return {
          title: targetAccount ? `${targetAccount.account_code} - ${targetAccount.account_name} Ledger` : "General Ledger",
          report_no: reportNo,
          report_type: "general_ledger",
          date_from: dateFrom,
          date_to: dateTo,
          account: targetAccount,
          fund: targetFund,
          opening_balance: Number(rpcData.opening_balance || 0),
          entries,
          total_debit: Number(rpcData.total_debit || 0),
          total_credit: Number(rpcData.total_credit || 0),
          closing_balance: Number(rpcData.closing_balance || 0),
          generated_at: new Date().toISOString(),
          generated_by: "Finance System",
        };
      }
    } catch {
      // fallback to client aggregation
    }
  }

  const lines = await getVoucherLines();
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const fundMap = new Map(funds.map((f) => [f.id, f]));

  // Include child accounts if a parent header account (e.g. 1000 - Assets) is selected
  let matchingAccountIds: Set<number> | null = null;
  if (accountId && targetAccount) {
    matchingAccountIds = new Set<number>([accountId]);
    let added = true;
    while (added) {
      added = false;
      accounts.forEach((a) => {
        if (a.parent_id && matchingAccountIds!.has(a.parent_id) && !matchingAccountIds!.has(a.id)) {
          matchingAccountIds!.add(a.id);
          added = true;
        }
      });
    }
  }

  // Normal balance:
  // Asset & Expense -> Normal Balance is Debit (Debit - Credit)
  // Liability, Equity, Income -> Normal Balance is Credit (Credit - Debit)
  const isDebitNormal = targetAccount
    ? targetAccount.account_type === "asset" || targetAccount.account_type === "expense"
    : true;

  // Filter active ledger lines (posted + reversed so reversals net to 0)
  const postedLines = lines.filter((l: any) => {
    const vStatus = l.finance_vouchers?.status;
    return isActiveLedgerStatus(vStatus);
  });

  // 1. Calculate Opening Balance (before dateFrom)
  let openingBalance = 0;
  postedLines.forEach((l: any) => {
    const txDate = l.finance_vouchers?.transaction_date || l.created_at?.slice(0, 10);
    if (!txDate || txDate >= dateFrom) return;

    if (matchingAccountIds && !matchingAccountIds.has(l.account_id)) return;
    if (fundId && l.fund_id !== fundId) return;

    const d = Number(l.debit || 0);
    const c = Number(l.credit || 0);
    openingBalance += isDebitNormal ? d - c : c - d;
  });

  // 2. Entries within [dateFrom, dateTo]
  const periodLines = postedLines.filter((l: any) => {
    const txDate = l.finance_vouchers?.transaction_date || l.created_at?.slice(0, 10);
    if (!txDate) return false;
    if (txDate < dateFrom || txDate > dateTo) return false;
    if (matchingAccountIds && !matchingAccountIds.has(l.account_id)) return false;
    if (fundId && l.fund_id !== fundId) return false;
    return true;
  });

  // Sort chronological
  periodLines.sort((a: any, b: any) => {
    const da = a.finance_vouchers?.transaction_date || "";
    const db = b.finance_vouchers?.transaction_date || "";
    return da.localeCompare(db) || (a.id || 0) - (b.id || 0);
  });

  let runningBalance = openingBalance;
  let totalDebit = 0;
  let totalCredit = 0;

  const entries: LedgerEntry[] = periodLines.map((l: any) => {
    const d = Number(l.debit || 0);
    const c = Number(l.credit || 0);
    totalDebit += d;
    totalCredit += c;

    runningBalance += isDebitNormal ? d - c : c - d;

    const acc = accMap.get(l.account_id);
    const fnd = l.fund_id ? fundMap.get(l.fund_id) : undefined;

    return {
      line_id: l.id || 0,
      voucher_id: l.voucher_id || l.finance_vouchers?.id || 0,
      voucher_no: l.finance_vouchers?.voucher_no || `V-${l.voucher_id}`,
      voucher_type: l.finance_vouchers?.voucher_type || "journal",
      transaction_date: l.finance_vouchers?.transaction_date || l.created_at?.slice(0, 10) || "",
      account_code: acc?.account_code || "",
      account_name: acc?.account_name || "Unknown Account",
      account_type: acc?.account_type || "asset",
      fund_name: fnd?.fund_name || null,
      description: l.description || l.finance_vouchers?.description || "",
      reference_no: l.finance_vouchers?.reference_no || null,
      payment_method: l.finance_vouchers?.payment_method || null,
      debit: d,
      credit: c,
      balance_after: runningBalance,
    };
  });

  const reportNo = `LED-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;

  return {
    title: targetAccount ? `${targetAccount.account_code} - ${targetAccount.account_name} Ledger` : "General Ledger",
    report_no: reportNo,
    report_type: "general_ledger",
    date_from: dateFrom,
    date_to: dateTo,
    account: targetAccount,
    fund: targetFund,
    opening_balance: openingBalance,
    entries,
    total_debit: totalDebit,
    total_credit: totalCredit,
    closing_balance: runningBalance,
    generated_at: new Date().toISOString(),
    generated_by: "Finance System",
  };
}

// ─── 9. TRIAL BALANCE & STATEMENTS ───────────────────────────────────────────
export async function calculateTrialBalance(asOfDate: string): Promise<{
  items: TrialBalanceItem[];
  totalDebitBalance: number;
  totalCreditBalance: number;
  isBalanced: boolean;
}> {
  if (isSupabaseConfigured) {
    try {
      const { data: rpcData, error: rpcErr } = await supabase.rpc("get_trial_balance", {
        p_as_of: asOfDate,
      });
      if (!rpcErr && rpcData) {
        return {
          items: (rpcData.items || []).map((r: any) => ({
            ...r,
            total_debit: Number(r.total_debit || 0),
            total_credit: Number(r.total_credit || 0),
            debit_balance: Number(r.debit_balance || 0),
            credit_balance: Number(r.credit_balance || 0),
          })),
          totalDebitBalance: Number(rpcData.total_debit_balance || 0),
          totalCreditBalance: Number(rpcData.total_credit_balance || 0),
          isBalanced: Boolean(rpcData.is_balanced),
        };
      }
    } catch {
      // fallback below
    }
  }

  const accounts = await getChartOfAccounts();
  const lines = await getVoucherLines();

  const posted = lines.filter((l: any) => {
    const vStatus = l.finance_vouchers?.status;
    const txDate = l.finance_vouchers?.transaction_date || l.created_at?.slice(0, 10);
    return isActiveLedgerStatus(vStatus) && txDate <= asOfDate;
  });

  const accMap = new Map<number, { debit: number; credit: number }>();

  posted.forEach((l) => {
    const cur = accMap.get(l.account_id) || { debit: 0, credit: 0 };
    cur.debit += Number(l.debit || 0);
    cur.credit += Number(l.credit || 0);
    accMap.set(l.account_id, cur);
  });

  let totalDebitBalance = 0;
  let totalCreditBalance = 0;

  const items: TrialBalanceItem[] = accounts.map((acc) => {
    const { debit, credit } = accMap.get(acc.id) || { debit: 0, credit: 0 };
    const net = debit - credit;

    let debit_balance = 0;
    let credit_balance = 0;

    if (acc.account_type === "asset" || acc.account_type === "expense") {
      if (net >= 0) debit_balance = net;
      else credit_balance = Math.abs(net);
    } else {
      if (net <= 0) credit_balance = Math.abs(net);
      else debit_balance = net;
    }

    totalDebitBalance += debit_balance;
    totalCreditBalance += credit_balance;

    return {
      account_id: acc.id,
      account_code: acc.account_code,
      account_name: acc.account_name,
      account_type: acc.account_type,
      total_debit: debit,
      total_credit: credit,
      debit_balance,
      credit_balance,
    };
  });

  return {
    items,
    totalDebitBalance,
    totalCreditBalance,
    isBalanced: Math.abs(totalDebitBalance - totalCreditBalance) < 0.01,
  };
}

// ─── 10. FINANCE DASHBOARD METRICS ────────────────────────────────────────────
export async function getFinanceDashboardMetrics(
  dateFrom?: string,
  dateTo?: string,
  filterFundId?: number | null,
  filterAccountId?: number | null
): Promise<FinanceDashboardMetrics> {
  const [accounts, funds, vouchers, lines, donations, bills] = await Promise.all([
    getChartOfAccounts(),
    getFunds(),
    getVouchers(),
    getVoucherLines(),
    getDonations(),
    getBills(),
  ]);

  // Active ledger lines (include reversed so reversals net to 0)
  const postedLines = lines.filter((l: any) => {
    const vStatus = l.finance_vouchers?.status;
    const txDate = l.finance_vouchers?.transaction_date || l.created_at?.slice(0, 10);

    if (!isActiveLedgerStatus(vStatus)) return false;
    if (dateFrom && txDate < dateFrom) return false;
    if (dateTo && txDate > dateTo) return false;
    if (filterFundId && l.fund_id !== filterFundId) return false;
    if (filterAccountId && l.account_id !== filterAccountId) return false;
    return true;
  });

  let totalIncome = 0;
  let totalExpense = 0;

  postedLines.forEach((l: any) => {
    const acc = accounts.find((a) => a.id === l.account_id);
    if (!acc) return;
    if (acc.account_type === "income") {
      totalIncome += Number(l.credit || 0) - Number(l.debit || 0);
    } else if (acc.account_type === "expense") {
      totalExpense += Number(l.debit || 0) - Number(l.credit || 0);
    }
  });

  // Balances across all time (for cash, bank, funds)
  const allPostedLines = lines.filter(
    (l: any) => isActiveLedgerStatus(l.finance_vouchers?.status)
  );

  const getAccountBalance = (code: string) => {
    const parentAcc = accounts.find((a) => a.account_code === code);
    if (!parentAcc) return 0;
    const matchingIds = new Set(
      accounts
        .filter((a) => a.id === parentAcc.id || a.parent_id === parentAcc.id)
        .map((a) => a.id)
    );
    const accLines = allPostedLines.filter((l) => matchingIds.has(l.account_id));
    const d = accLines.reduce((sum, l) => sum + Number(l.debit || 0), 0);
    const c = accLines.reduce((sum, l) => sum + Number(l.credit || 0), 0);
    return d - c;
  };

  const cashBalance = getAccountBalance("1001");
  const pettyCashBalance = getAccountBalance("1002");
  const bankBalance = getAccountBalance("1003");

  // Fund Balances
  const getFundBalance = (type: string) => {
    const targetFunds = funds.filter((f) => f.fund_type === type);
    if (targetFunds.length === 0) return 0;
    const fundIds = new Set(targetFunds.map((f) => f.id));

    let fIncome = 0;
    let fExpense = 0;

    allPostedLines.forEach((l: any) => {
      if (!l.fund_id || !fundIds.has(l.fund_id)) return;
      const acc = accounts.find((a) => a.id === l.account_id);
      if (acc?.account_type === "income") {
        fIncome += Number(l.credit || 0) - Number(l.debit || 0);
      } else if (acc?.account_type === "expense") {
        fExpense += Number(l.debit || 0) - Number(l.credit || 0);
      }
    });

    return fIncome - fExpense;
  };

  const generalFundsAvailable = getFundBalance("general");
  const zakatFundsAvailable = getFundBalance("zakat");
  const projectFundsAvailable = getFundBalance("project");

  // Pending Bills
  const pendingBills = bills.filter(
    (b) => b.status === "pending" || b.status === "approved" || b.status === "partially_paid" || b.status === "overdue"
  );
  const pendingBillsCount = pendingBills.length;
  const pendingBillsAmount = pendingBills.reduce(
    (sum, b) => sum + (b.total_amount - (b.paid_amount || 0)),
    0
  );

  // Total Donations in period
  const totalDonations = donations
    .filter((d) => {
      if (d.status !== "received") return false;
      if (dateFrom && d.donation_date < dateFrom) return false;
      if (dateTo && d.donation_date > dateTo) return false;
      if (filterFundId && d.fund_id !== filterFundId) return false;
      return true;
    })
    .reduce((sum, d) => sum + Number(d.amount || 0), 0);

  // Pending Voucher Approvals
  const pendingApprovalsCount = vouchers.filter(
    (v) => v.status === "draft" || v.status === "pending_approval"
  ).length;

  // Monthly Income vs Expense Trend (last 6 months, anchored to day 1 to avoid JS setMonth overflow)
  const monthMap = new Map<string, { income: number; expense: number }>();
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthMap.set(key, { income: 0, expense: 0 });
  }

  allPostedLines.forEach((l: any) => {
    const txDate = l.finance_vouchers?.transaction_date || l.created_at?.slice(0, 10);
    if (!txDate) return;
    const mKey = txDate.slice(0, 7);
    if (monthMap.has(mKey)) {
      const cur = monthMap.get(mKey)!;
      const acc = accounts.find((a) => a.id === l.account_id);
      if (acc?.account_type === "income") cur.income += Number(l.credit || 0) - Number(l.debit || 0);
      if (acc?.account_type === "expense") cur.expense += Number(l.debit || 0) - Number(l.credit || 0);
    }
  });

  const monthly_trend = Array.from(monthMap.entries()).map(([month, val]) => ({
    month,
    income: val.income,
    expense: val.expense,
    surplus: val.income - val.expense,
  }));

  return {
    total_income: Math.max(0, totalIncome),
    total_donations: totalDonations,
    total_expense: Math.max(0, totalExpense),
    net_surplus: totalIncome - totalExpense,
    cash_balance: cashBalance,
    petty_cash_balance: pettyCashBalance,
    bank_balance: bankBalance,
    general_funds_available: Math.max(0, generalFundsAvailable),
    zakat_funds_available: Math.max(0, zakatFundsAvailable),
    project_funds_available: Math.max(0, projectFundsAvailable),
    pending_bills_count: pendingBillsCount,
    pending_bills_amount: pendingBillsAmount,
    pending_approvals_count: pendingApprovalsCount,
    recent_donations: donations.slice(0, 5),
    recent_vouchers: vouchers.slice(0, 8),
    monthly_trend,
  };
}

// ─── 11. SAVED LEDGER PRINTS (History & Permanent Snapshot) ───────────────────
export async function getSavedLedgerPrints(options?: { forceRefresh?: boolean }): Promise<LedgerPrint[]> {
  return fetchWithDeduplication<LedgerPrint[]>(
    "saved_reports",
    CACHE_TTL.TRANSACTIONS,
    async () => {
      if (isSupabaseConfigured && !isTableMissing("ledger_prints")) {
        try {
          const { data, error } = await supabase
            .from("ledger_prints")
            .select(`
              *,
              chart_of_accounts ( id, account_code, account_name ),
              finance_funds ( id, fund_name, fund_type )
            `)
            .order("generated_at", { ascending: false });

          if (!error && data) {
            const mapped = data.map((p: any) => ({
              ...p,
              account: p.chart_of_accounts,
              fund: p.finance_funds,
            }));
            setLS(LS_SAVED_REPORTS_KEY, mapped);
            return mapped as LedgerPrint[];
          }
          if (error && (error.code === "42P01" || (error as any).status === 404)) {
            markTableMissing("ledger_prints");
          }
        } catch {
          // fallback
        }
      }
      return getLS<LedgerPrint[]>(LS_SAVED_REPORTS_KEY, []);
    },
    options?.forceRefresh
  );
}

const VALID_LEDGER_PRINT_TYPES = new Set([
  "general_ledger",
  "cash_ledger",
  "bank_ledger",
  "petty_cash_ledger",
  "fund_ledger",
  "income_ledger",
  "expense_ledger",
  "trial_balance",
  "balance_sheet",
  "income_statement",
  "donation_report",
  "zakat_report",
  "bills_report",
  "custom",
]);

export async function saveLedgerReportPrint(
  reportData: LedgerReportData,
  pdfStoragePath: string | null,
  userId: string | null
): Promise<{ success: boolean; data?: LedgerPrint; error?: string }> {
  invalidateFinanceCache(["saved_reports"]);
  const fileName = `${reportData.report_no}_${reportData.report_type}.pdf`;
  const dbReportType = VALID_LEDGER_PRINT_TYPES.has(reportData.report_type)
    ? reportData.report_type
    : "custom";
  const safeUserUuid = sanitizeUuid(userId);

  const recordPayload: any = {
    report_no: reportData.report_no,
    report_type: dbReportType,
    account_id: reportData.account?.id || null,
    fund_id: reportData.fund?.id || null,
    date_from: reportData.date_from,
    date_to: reportData.date_to,
    file_name: fileName,
    storage_path: pdfStoragePath || null,
    report_snapshot: reportData, // Immutable JSON snapshot
    generated_by: safeUserUuid,
    status: "generated",
    printed_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured && !isTableMissing("ledger_prints")) {
    try {
      let data: any = null;
      let error: any = null;

      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await supabase
          .from("ledger_prints")
          .insert(recordPayload)
          .select()
          .single();

        data = res.data;
        error = res.error;

        if (!error) break;

        if (error.code === "23503" || error.message?.toLowerCase().includes("foreign key")) {
          recordPayload.generated_by = null;
          continue;
        }

        break;
      }

      if (!error && data) {
        const full: LedgerPrint = {
          ...data,
          account: reportData.account,
          fund: reportData.fund,
        };
        const cur = getLS<LedgerPrint[]>(LS_SAVED_REPORTS_KEY, []);
        setLS(LS_SAVED_REPORTS_KEY, [full, ...cur]);
        invalidateFinanceCache(["saved_reports"]);
        return { success: true, data: full };
      }
      if (error && (error.code === "42P01" || (error as any).status === 404)) {
        markTableMissing("ledger_prints");
      }
    } catch {
      // fallback
    }
  }

  const localRecord: LedgerPrint = {
    ...recordPayload,
    id: Date.now(),
    generated_at: new Date().toISOString(),
    account: reportData.account,
    fund: reportData.fund,
  };
  const cur = getLS<LedgerPrint[]>(LS_SAVED_REPORTS_KEY, []);
  setLS(LS_SAVED_REPORTS_KEY, [localRecord, ...cur]);
  invalidateFinanceCache(["saved_reports"]);
  return { success: true, data: localRecord };
}

// ─── 12. LEDGER IMPORT / EXPORT TEMPLATE SYSTEM ──────────────────────────────
export interface RawLedgerImportRow {
  voucher_group: string;
  transaction_date?: string;
  voucher_type?: string;
  account_code: string;
  fund_name?: string;
  description?: string;
  debit?: number | string;
  credit?: number | string;
  reference_no?: string;
}

export interface LedgerImportValidationResult {
  valid: boolean;
  totalVouchers: number;
  totalDebit: number;
  totalCredit: number;
  vouchers: {
    group: string;
    type: VoucherType;
    date: string;
    referenceNo?: string;
    totalDebit: number;
    totalCredit: number;
    isBalanced: boolean;
    lines: {
      account_code: string;
      account_name: string;
      fund_name?: string;
      description: string;
      debit: number;
      credit: number;
    }[];
  }[];
  errors: string[];
}

/**
 * Downloads a ready-to-fill CSV template for double-entry ledger imports
 */
export function downloadLedgerTemplateCSV() {
  const headers = [
    "Voucher Group",
    "Transaction Date",
    "Voucher Type",
    "Account Code",
    "Fund Name",
    "Description",
    "Debit",
    "Credit",
    "Reference No",
  ];

  const sampleRows = [
    'V1,2026-11-15,receipt,1001,General Fund,"Charitable Donation received via Cash",10000,0,REC-2026-0001',
    'V1,2026-11-15,receipt,4001,General Fund,"General Donation income credited",0,10000,REC-2026-0001',
    'V2,2026-11-15,payment,5004,General Fund,"Office Stationery expense",3500,0,CHQ-4401',
    'V2,2026-11-15,payment,1001,General Fund,"Cash paid for office stationery",0,3500,CHQ-4401',
    'V3,2026-11-15,contra,1002,,,"Petty cash replenishment from Bank",12000,0,TRF-901',
    'V3,2026-11-15,contra,1003,,,"Bank withdrawal for petty cash",0,12000,TRF-901',
    'V4,2026-11-15,journal,5001,General Fund,"Monthly electricity utility recognized",8500,0,BILL-NOV-01',
    'V4,2026-11-15,journal,2001,General Fund,"Accounts Payable to WAPDA",0,8500,BILL-NOV-01',
  ];

  const csvContent = [headers.join(","), ...sampleRows].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Umeed_Ledger_Import_Template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Downloads a styled Excel (.xlsx) template with instruction & Chart of Accounts reference
 */
export async function downloadLedgerTemplateExcel() {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "UMEED Welfare Foundation";

  // Sheet 1: Template Data
  const sheet = workbook.addWorksheet("Ledger_Import");
  sheet.columns = [
    { header: "Voucher Group", key: "group", width: 16 },
    { header: "Transaction Date", key: "date", width: 16 },
    { header: "Voucher Type", key: "type", width: 15 },
    { header: "Account Code", key: "code", width: 15 },
    { header: "Fund Name", key: "fund", width: 22 },
    { header: "Description", key: "desc", width: 34 },
    { header: "Debit", key: "debit", width: 16 },
    { header: "Credit", key: "credit", width: 16 },
    { header: "Reference No", key: "ref", width: 18 },
  ];

  // Header styling
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF3A0F34" },
  };
  headerRow.height = 24;

  // Sample data rows
  const samples = [
    ["V1", "2026-11-15", "receipt", "1001", "General Fund", "Charitable Donation received via Cash", 10000, 0, "REC-2026-0001"],
    ["V1", "2026-11-15", "receipt", "4001", "General Fund", "General Donation income credited", 0, 10000, "REC-2026-0001"],
    ["V2", "2026-11-15", "payment", "5004", "General Fund", "Office Stationery supplies", 3500, 0, "CHQ-4401"],
    ["V2", "2026-11-15", "payment", "1001", "General Fund", "Cash paid for office stationery", 0, 3500, "CHQ-4401"],
    ["V3", "2026-11-15", "contra", "1002", "", "Petty cash replenishment from Bank", 12000, 0, "TRF-901"],
    ["V3", "2026-11-15", "contra", "1003", "", "Bank withdrawal for petty cash", 0, 12000, "TRF-901"],
    ["V4", "2026-11-15", "journal", "5001", "General Fund", "Monthly electricity utility recognized", 8500, 0, "BILL-NOV-01"],
    ["V4", "2026-11-15", "journal", "2001", "General Fund", "Accounts Payable to WAPDA", 0, 8500, "BILL-NOV-01"],
  ];

  samples.forEach((row) => sheet.addRow(row));

  // Sheet 2: Chart of Accounts Guide
  const coaSheet = workbook.addWorksheet("Chart_of_Accounts_Reference");
  coaSheet.columns = [
    { header: "Account Code", key: "code", width: 15 },
    { header: "Account Name", key: "name", width: 30 },
    { header: "Account Type", key: "type", width: 15 },
    { header: "Normal Balance", key: "normal", width: 16 },
  ];

  const coaHeader = coaSheet.getRow(1);
  coaHeader.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
  coaHeader.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF3A0F34" },
  };

  DEFAULT_COA.forEach((a) => {
    const isDebit = a.account_type === "asset" || a.account_type === "expense";
    coaSheet.addRow([
      a.account_code,
      a.account_name,
      a.account_type?.toUpperCase(),
      isDebit ? "Debit" : "Credit",
    ]);
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Umeed_Ledger_Import_Template.xlsx";
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Validates and groups raw parsed rows into balanced double-entry vouchers
 */
export async function validateLedgerImportRows(
  rows: RawLedgerImportRow[]
): Promise<LedgerImportValidationResult> {
  const [accounts, funds] = await Promise.all([getChartOfAccounts(), getFunds()]);
  const accMap = new Map<string, ChartOfAccount>(accounts.map((a) => [String(a.account_code).trim(), a]));
  const fundMap = new Map<string, FinanceFund>(
    funds.map((f) => [f.fund_name.toLowerCase().trim(), f])
  );

  const errors: string[] = [];
  const groupMap = new Map<string, RawLedgerImportRow[]>();

  // Filter out blank rows and group
  rows.forEach((r, idx) => {
    const lineNum = idx + 2;
    const code = String(r.account_code || "").trim();
    const group = String(r.voucher_group || `V${idx + 1}`).trim();
    const debit = Number(r.debit || 0);
    const credit = Number(r.credit || 0);

    if (!code && debit === 0 && credit === 0) return; // skip empty

    if (!code) {
      errors.push(`Row ${lineNum}: Missing Account Code.`);
      return;
    }

    if (!accMap.has(code)) {
      errors.push(`Row ${lineNum}: Account Code '${code}' not found in Chart of Accounts.`);
      return;
    }

    if (debit <= 0 && credit <= 0) {
      errors.push(`Row ${lineNum}: Either Debit or Credit must be greater than zero.`);
      return;
    }

    if (debit > 0 && credit > 0) {
      errors.push(`Row ${lineNum}: Row cannot have both Debit and Credit amounts.`);
      return;
    }

    const cur = groupMap.get(group) || [];
    cur.push(r);
    groupMap.set(group, cur);
  });

  let grandDebit = 0;
  let grandCredit = 0;

  const voucherGroups: LedgerImportValidationResult["vouchers"] = [];

  groupMap.forEach((groupRows, grpKey) => {
    let grpDebit = 0;
    let grpCredit = 0;
    let vType: VoucherType = "journal";
    let date = new Date().toISOString().slice(0, 10);
    let refNo: string | undefined = undefined;

    const mappedLines = groupRows.map((r) => {
      const code = String(r.account_code).trim();
      const acc = accMap.get(code)!;
      const d = Number(r.debit || 0);
      const c = Number(r.credit || 0);
      grpDebit += d;
      grpCredit += c;

      if (r.transaction_date && !isNaN(Date.parse(r.transaction_date))) {
        date = r.transaction_date.slice(0, 10);
      }
      if (r.voucher_type) {
        const vt = r.voucher_type.toLowerCase().trim();
        if (vt === "receipt" || vt === "payment" || vt === "contra" || vt === "journal") {
          vType = vt as VoucherType;
        }
      }
      if (r.reference_no) refNo = r.reference_no;

      return {
        account_code: code,
        account_name: acc.account_name,
        fund_name: r.fund_name,
        description: r.description || `Transaction for ${acc.account_name}`,
        debit: d,
        credit: c,
      };
    });

    const isBalanced = Math.abs(grpDebit - grpCredit) <= 0.01 && grpDebit > 0;
    if (!isBalanced) {
      errors.push(
        `Voucher Group '${grpKey}' is unbalanced! Debit: Rs. ${grpDebit.toFixed(2)} vs Credit: Rs. ${grpCredit.toFixed(2)}.`
      );
    }
    if (mappedLines.length < 2) {
      errors.push(`Voucher Group '${grpKey}' must have at least 2 lines (at least 1 Debit and 1 Credit).`);
    }

    grandDebit += grpDebit;
    grandCredit += grpCredit;

    voucherGroups.push({
      group: grpKey,
      type: vType,
      date,
      referenceNo: refNo,
      totalDebit: grpDebit,
      totalCredit: grpCredit,
      isBalanced,
      lines: mappedLines,
    });
  });

  return {
    valid: errors.length === 0 && voucherGroups.length > 0,
    totalVouchers: voucherGroups.length,
    totalDebit: grandDebit,
    totalCredit: grandCredit,
    vouchers: voucherGroups,
    errors,
  };
}

/**
 * Commits validated voucher groups into double-entry accounting ledger
 */
export async function commitImportedLedgerVouchers(
  validated: LedgerImportValidationResult,
  userId?: string | null
): Promise<{ success: boolean; createdCount: number; errors: string[] }> {
  if (!validated.valid || validated.vouchers.length === 0) {
    return { success: false, createdCount: 0, errors: validated.errors };
  }

  const [accounts, funds] = await Promise.all([getChartOfAccounts(), getFunds()]);
  const accMap = new Map<string, ChartOfAccount>(accounts.map((a) => [String(a.account_code).trim(), a]));
  const fundMap = new Map<string, FinanceFund>(
    funds.map((f) => [f.fund_name.toLowerCase().trim(), f])
  );

  let createdCount = 0;
  const commitErrors: string[] = [];

  for (const v of validated.vouchers) {
    if (!v.isBalanced) continue;

    const voucherNo = await getNextVoucherNo(v.type);
    const voucherLines: Omit<FinanceVoucherLine, "id" | "voucher_id" | "created_at">[] = v.lines.map(
      (l, idx) => {
        const acc = accMap.get(l.account_code)!;
        const targetFund = l.fund_name ? fundMap.get(l.fund_name.toLowerCase().trim()) : null;

        return {
          account_id: acc.id,
          fund_id: targetFund?.id || null,
          line_no: idx + 1,
          description: l.description,
          debit: l.debit,
          credit: l.credit,
        };
      }
    );

    const res = await createVoucherWithLines(
      {
        voucher_no: voucherNo,
        voucher_type: v.type,
        source_module: "manual",
        source_record_id: v.referenceNo || voucherNo,
        transaction_date: v.date,
        description: `Imported Ledger Voucher (${v.group})`,
        payment_method: v.type === "receipt" ? "cash" : v.type === "payment" ? "cash" : null,
        reference_no: v.referenceNo || v.group,
        status: "posted",
        created_by: userId || null,
        approved_by: userId || null,
        posted_by: userId || null,
        approved_at: new Date().toISOString(),
        posted_at: new Date().toISOString(),
        reversed_voucher_id: null,
      },
      voucherLines
    );

    if (res.success) {
      createdCount++;
    } else {
      commitErrors.push(`Failed to import voucher ${v.group}: ${res.error}`);
    }
  }

  invalidateFinanceCache(["vouchers", "lines", "funds"]);
  return {
    success: createdCount > 0,
    createdCount,
    errors: commitErrors,
  };
}
