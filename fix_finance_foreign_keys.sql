-- ====================================================================
-- UMEED WELFARE FOUNDATION - FIX FINANCE FOREIGN KEYS & SEED DATA
-- Resolves:
--   1. "insert or update on table finance_vouchers violates foreign key constraint finance_vouchers_created_by_fkey"
--   2. "insert or update on table finance_voucher_lines violates foreign key constraint finance_voucher_lines_account_id_fkey"
-- Safe, Idempotent, and Instant: Run in Supabase SQL Editor
-- ====================================================================

BEGIN;

-- 1. DROP RESTRICTIVE AUDIT FOREIGN KEYS TO public.users
-- This allows Supabase Auth users (auth.users) to be recorded in audit fields without blocking transactions
ALTER TABLE IF EXISTS public.finance_vouchers 
    DROP CONSTRAINT IF EXISTS finance_vouchers_created_by_fkey,
    DROP CONSTRAINT IF EXISTS finance_vouchers_approved_by_fkey,
    DROP CONSTRAINT IF EXISTS finance_vouchers_posted_by_fkey;

ALTER TABLE IF EXISTS public.finance_donations 
    DROP CONSTRAINT IF EXISTS finance_donations_created_by_fkey;

ALTER TABLE IF EXISTS public.finance_bills 
    DROP CONSTRAINT IF EXISTS finance_bills_created_by_fkey,
    DROP CONSTRAINT IF EXISTS finance_bills_approved_by_fkey;

ALTER TABLE IF EXISTS public.finance_bill_payments 
    DROP CONSTRAINT IF EXISTS finance_bill_payments_created_by_fkey;

ALTER TABLE IF EXISTS public.ledger_prints 
    DROP CONSTRAINT IF EXISTS ledger_prints_generated_by_fkey;

ALTER TABLE IF EXISTS public.finance_attachments 
    DROP CONSTRAINT IF EXISTS finance_attachments_uploaded_by_fkey;

-- 2. ENSURE AUDIT & COMMON COLUMNS EXIST
ALTER TABLE IF EXISTS public.finance_vouchers ADD COLUMN IF NOT EXISTS created_by uuid;
ALTER TABLE IF EXISTS public.finance_vouchers ADD COLUMN IF NOT EXISTS approved_by uuid;
ALTER TABLE IF EXISTS public.finance_vouchers ADD COLUMN IF NOT EXISTS posted_by uuid;
ALTER TABLE IF EXISTS public.finance_vouchers ADD COLUMN IF NOT EXISTS reference_no text;
ALTER TABLE IF EXISTS public.finance_vouchers ADD COLUMN IF NOT EXISTS source_record_id text;
ALTER TABLE IF EXISTS public.finance_vouchers ADD COLUMN IF NOT EXISTS approved_at timestamptz;
ALTER TABLE IF EXISTS public.finance_vouchers ADD COLUMN IF NOT EXISTS posted_at timestamptz;
ALTER TABLE IF EXISTS public.finance_vouchers ADD COLUMN IF NOT EXISTS reversed_voucher_id bigint REFERENCES public.finance_vouchers(id);

ALTER TABLE IF EXISTS public.finance_donations ADD COLUMN IF NOT EXISTS created_by uuid;
ALTER TABLE IF EXISTS public.finance_bills ADD COLUMN IF NOT EXISTS created_by uuid;
ALTER TABLE IF EXISTS public.finance_bills ADD COLUMN IF NOT EXISTS approved_by uuid;
ALTER TABLE IF EXISTS public.finance_bill_payments ADD COLUMN IF NOT EXISTS created_by uuid;

-- 3. SEED DEFAULT CHARITABLE FUNDS IF MISSING
INSERT INTO public.finance_funds
    (fund_name, fund_type, is_restricted)
VALUES
    ('General Fund', 'general', false),
    ('Zakat Fund', 'zakat', true),
    ('Sadaqah Fund', 'sadaqah', false),
    ('Fitrana Fund', 'fitrana', true),
    ('Medical Assistance Fund', 'project', true),
    ('Education Assistance Fund', 'project', true)
ON CONFLICT (fund_name) DO NOTHING;

-- 4. SEED STANDARD CHART OF ACCOUNTS IF MISSING
-- Resolves "finance_voucher_lines_account_id_fkey" violation
INSERT INTO public.chart_of_accounts
    (account_code, account_name, account_type, is_system)
VALUES
    ('1000', 'Assets', 'asset', true),
    ('1001', 'Cash in Hand', 'asset', true),
    ('1002', 'Petty Cash', 'asset', true),
    ('1003', 'Bank Account', 'asset', true),
    ('1100', 'Accounts Receivable', 'asset', true),

    ('2000', 'Liabilities', 'liability', true),
    ('2001', 'Accounts Payable', 'liability', true),

    ('3000', 'Net Assets / Accumulated Funds', 'equity', true),

    ('4000', 'Income', 'income', true),
    ('4001', 'General Donation Income', 'income', true),
    ('4002', 'Zakat Income', 'income', true),
    ('4003', 'Sadaqah Income', 'income', true),
    ('4004', 'Fitrana Income', 'income', true),
    ('4005', 'Grant Income', 'income', true),
    ('4006', 'Project Donation Income', 'income', true),

    ('5000', 'Expenses', 'expense', true),
    ('5001', 'Electricity Expense', 'expense', true),
    ('5002', 'Water Expense', 'expense', true),
    ('5003', 'Internet Expense', 'expense', true),
    ('5004', 'Stationery Expense', 'expense', true),
    ('5005', 'Rent Expense', 'expense', true),
    ('5006', 'Salary Expense', 'expense', true),
    ('5007', 'Medical Assistance Expense', 'expense', true),
    ('5008', 'Education Assistance Expense', 'expense', true),
    ('5009', 'Food Distribution Expense', 'expense', true),
    ('5010', 'Transportation Expense', 'expense', true),
    ('5011', 'Maintenance Expense', 'expense', true),
    ('5012', 'Bank Charges', 'expense', true)
ON CONFLICT (account_code) DO NOTHING;

-- 5. GRANT PERMISSIONS TO POSTGREST API
GRANT ALL ON TABLE public.finance_funds TO authenticated, anon;
GRANT ALL ON TABLE public.chart_of_accounts TO authenticated, anon;
GRANT ALL ON TABLE public.finance_donors TO authenticated, anon;
GRANT ALL ON TABLE public.finance_vouchers TO authenticated, anon;
GRANT ALL ON TABLE public.finance_voucher_lines TO authenticated, anon;
GRANT ALL ON TABLE public.finance_donations TO authenticated, anon;
GRANT ALL ON TABLE public.finance_bills TO authenticated, anon;
GRANT ALL ON TABLE public.finance_bill_payments TO authenticated, anon;
GRANT ALL ON TABLE public.ledger_prints TO authenticated, anon;

-- 6. RELOAD SCHEMA CACHE IMMEDIATELY
NOTIFY pgrst, 'reload schema';

COMMIT;
