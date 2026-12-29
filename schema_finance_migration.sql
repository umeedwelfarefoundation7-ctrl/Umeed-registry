-- =====================================================
-- UMEED WELFARE FOUNDATION - FINANCE & ACCOUNTING SCHEMA
-- High-Reliability, Atomic Double-Entry Accounting
-- Idempotent & Safe to run in Supabase SQL Editor
-- =====================================================

BEGIN;

-- 1. FINANCE FUNDS
CREATE TABLE IF NOT EXISTS public.finance_funds (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fund_name text NOT NULL UNIQUE,
    fund_type text NOT NULL CHECK (
        fund_type IN (
            'general', 'zakat', 'sadaqah',
            'fitrana', 'project', 'grant', 'other'
        )
    ),
    description text,
    is_restricted boolean NOT NULL DEFAULT false,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. CHART OF ACCOUNTS
CREATE TABLE IF NOT EXISTS public.chart_of_accounts (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_code text NOT NULL UNIQUE,
    account_name text NOT NULL,
    account_type text NOT NULL CHECK (
        account_type IN (
            'asset', 'liability', 'equity',
            'income', 'expense'
        )
    ),
    parent_id bigint REFERENCES public.chart_of_accounts(id),
    description text,
    is_system boolean NOT NULL DEFAULT false,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Add any missing columns to chart_of_accounts if already created
ALTER TABLE public.chart_of_accounts ADD COLUMN IF NOT EXISTS is_system boolean NOT NULL DEFAULT false;
ALTER TABLE public.chart_of_accounts ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.chart_of_accounts ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.chart_of_accounts ADD COLUMN IF NOT EXISTS parent_id bigint REFERENCES public.chart_of_accounts(id);

-- 3. DONORS
CREATE TABLE IF NOT EXISTS public.finance_donors (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    donor_name text NOT NULL,
    donor_type text NOT NULL DEFAULT 'individual'
        CHECK (donor_type IN (
            'individual', 'company', 'organization', 'anonymous'
        )),
    phone text,
    email text,
    address text,
    city text,
    cnic text,
    notes text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. FINANCE VOUCHERS
CREATE TABLE IF NOT EXISTS public.finance_vouchers (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    voucher_no text NOT NULL UNIQUE,
    voucher_type text NOT NULL CHECK (
        voucher_type IN ('receipt', 'payment', 'contra', 'journal')
    ),
    source_module text NOT NULL DEFAULT 'manual' CHECK (
        source_module IN (
            'donation', 'petty_cash', 'bill',
            'salary', 'beneficiary', 'bank_transfer',
            'manual', 'other'
        )
    ),
    source_record_id text,
    transaction_date date NOT NULL DEFAULT CURRENT_DATE,
    description text,
    payment_method text CHECK (
        payment_method IS NULL OR payment_method IN (
            'cash', 'bank_transfer', 'cheque', 'online', 'other'
        )
    ),
    reference_no text,
    status text NOT NULL DEFAULT 'draft' CHECK (
        status IN (
            'draft', 'pending_approval', 'approved',
            'posted', 'rejected', 'reversed'
        )
    ),
    created_by uuid REFERENCES public.users(id),
    approved_by uuid REFERENCES public.users(id),
    posted_by uuid REFERENCES public.users(id),
    approved_at timestamptz,
    posted_at timestamptz,
    reversed_voucher_id bigint REFERENCES public.finance_vouchers(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Add any missing columns to finance_vouchers if already created
ALTER TABLE public.finance_vouchers ADD COLUMN IF NOT EXISTS reference_no text;
ALTER TABLE public.finance_vouchers ADD COLUMN IF NOT EXISTS posted_by uuid REFERENCES public.users(id);
ALTER TABLE public.finance_vouchers ADD COLUMN IF NOT EXISTS reversed_voucher_id bigint REFERENCES public.finance_vouchers(id);
ALTER TABLE public.finance_vouchers ADD COLUMN IF NOT EXISTS source_record_id text;
ALTER TABLE public.finance_vouchers ADD COLUMN IF NOT EXISTS approved_at timestamptz;
ALTER TABLE public.finance_vouchers ADD COLUMN IF NOT EXISTS posted_at timestamptz;

-- 5. VOUCHER LINES / DOUBLE ENTRY LEDGER
CREATE TABLE IF NOT EXISTS public.finance_voucher_lines (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    voucher_id bigint NOT NULL REFERENCES public.finance_vouchers(id) ON DELETE CASCADE,
    account_id bigint NOT NULL REFERENCES public.chart_of_accounts(id),
    fund_id bigint REFERENCES public.finance_funds(id),
    line_no integer NOT NULL,
    description text,
    debit numeric(14,2) NOT NULL DEFAULT 0 CHECK (debit >= 0),
    credit numeric(14,2) NOT NULL DEFAULT 0 CHECK (credit >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (voucher_id, line_no),
    CHECK (
        (debit > 0 AND credit = 0)
        OR
        (credit > 0 AND debit = 0)
    )
);

-- 6. DONATIONS
CREATE TABLE IF NOT EXISTS public.finance_donations (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    receipt_no text NOT NULL UNIQUE,
    donor_id bigint REFERENCES public.finance_donors(id),
    fund_id bigint NOT NULL REFERENCES public.finance_funds(id),
    donation_type text NOT NULL CHECK (
        donation_type IN (
            'general', 'zakat', 'sadaqah',
            'fitrana', 'sadqah_jariyah',
            'monthly', 'corporate', 'project',
            'grant', 'anonymous', 'other'
        )
    ),
    amount numeric(14,2) NOT NULL CHECK (amount > 0),
    currency text NOT NULL DEFAULT 'PKR',
    payment_method text NOT NULL CHECK (
        payment_method IN ('cash', 'bank_transfer', 'cheque', 'online', 'other')
    ),
    donation_date date NOT NULL DEFAULT CURRENT_DATE,
    project_name text,
    reference_no text,
    notes text,
    voucher_id bigint UNIQUE REFERENCES public.finance_vouchers(id),
    status text NOT NULL DEFAULT 'received' CHECK (
        status IN ('received', 'pending', 'cancelled', 'refunded')
    ),
    created_by uuid REFERENCES public.users(id),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. BILLS / EXPENSE INVOICES
CREATE TABLE IF NOT EXISTS public.finance_bills (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    bill_no text NOT NULL UNIQUE,
    vendor_name text NOT NULL,
    vendor_phone text,
    expense_account_id bigint NOT NULL REFERENCES public.chart_of_accounts(id),
    fund_id bigint REFERENCES public.finance_funds(id),
    bill_category text,
    description text,
    bill_date date NOT NULL DEFAULT CURRENT_DATE,
    due_date date,
    total_amount numeric(14,2) NOT NULL CHECK (total_amount > 0),
    paid_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0 AND paid_amount <= total_amount),
    currency text NOT NULL DEFAULT 'PKR',
    status text NOT NULL DEFAULT 'pending' CHECK (
        status IN (
            'draft', 'pending', 'approved',
            'partially_paid', 'paid',
            'overdue', 'cancelled'
        )
    ),
    attachment_path text,
    voucher_id bigint REFERENCES public.finance_vouchers(id),
    created_by uuid REFERENCES public.users(id),
    approved_by uuid REFERENCES public.users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.finance_bills ADD COLUMN IF NOT EXISTS voucher_id bigint REFERENCES public.finance_vouchers(id);

-- 8. BILL PAYMENTS
CREATE TABLE IF NOT EXISTS public.finance_bill_payments (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    bill_id bigint NOT NULL REFERENCES public.finance_bills(id) ON DELETE CASCADE,
    voucher_id bigint UNIQUE REFERENCES public.finance_vouchers(id),
    payment_amount numeric(14,2) NOT NULL CHECK (payment_amount > 0),
    payment_date date NOT NULL DEFAULT CURRENT_DATE,
    payment_method text NOT NULL CHECK (
        payment_method IN ('cash', 'bank_transfer', 'cheque', 'online', 'other')
    ),
    reference_no text,
    notes text,
    created_by uuid REFERENCES public.users(id),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. SAVED LEDGER PRINTS / REPORT HISTORY
CREATE TABLE IF NOT EXISTS public.ledger_prints (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    report_no text NOT NULL UNIQUE,
    report_type text NOT NULL CHECK (
        report_type IN (
            'general_ledger', 'cash_ledger', 'bank_ledger',
            'petty_cash_ledger', 'fund_ledger', 'income_ledger',
            'expense_ledger', 'trial_balance', 'donation_report',
            'balance_sheet', 'income_statement', 'custom'
        )
    ),
    account_id bigint REFERENCES public.chart_of_accounts(id),
    fund_id bigint REFERENCES public.finance_funds(id),
    date_from date NOT NULL,
    date_to date NOT NULL,
    file_name text NOT NULL,
    storage_path text,
    report_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
    generated_by uuid REFERENCES public.users(id),
    generated_at timestamptz NOT NULL DEFAULT now(),
    printed_at timestamptz,
    status text NOT NULL DEFAULT 'generated' CHECK (
        status IN ('generated', 'printed', 'failed')
    ),
    CHECK (date_to >= date_from)
);

-- 10. FINANCIAL ATTACHMENTS
CREATE TABLE IF NOT EXISTS public.finance_attachments (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    module_type text NOT NULL CHECK (
        module_type IN ('donation', 'bill', 'voucher', 'ledger', 'other')
    ),
    record_id text NOT NULL,
    file_name text NOT NULL,
    storage_path text NOT NULL,
    file_type text,
    file_size bigint,
    uploaded_by uuid REFERENCES public.users(id),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 11. INDEXES FOR PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_finance_vouchers_date ON public.finance_vouchers(transaction_date);
CREATE INDEX IF NOT EXISTS idx_finance_vouchers_status ON public.finance_vouchers(status);
CREATE INDEX IF NOT EXISTS idx_finance_vouchers_source ON public.finance_vouchers(source_module, source_record_id);
CREATE INDEX IF NOT EXISTS idx_voucher_lines_voucher ON public.finance_voucher_lines(voucher_id);
CREATE INDEX IF NOT EXISTS idx_voucher_lines_account ON public.finance_voucher_lines(account_id);
CREATE INDEX IF NOT EXISTS idx_voucher_lines_fund ON public.finance_voucher_lines(fund_id);
CREATE INDEX IF NOT EXISTS idx_donations_date ON public.finance_donations(donation_date);
CREATE INDEX IF NOT EXISTS idx_donations_fund ON public.finance_donations(fund_id);
CREATE INDEX IF NOT EXISTS idx_bills_status ON public.finance_bills(status);
CREATE INDEX IF NOT EXISTS idx_bills_due_date ON public.finance_bills(due_date);
CREATE INDEX IF NOT EXISTS idx_bill_payments_bill ON public.finance_bill_payments(bill_id);
CREATE INDEX IF NOT EXISTS idx_ledger_prints_date ON public.ledger_prints(date_from, date_to);
CREATE INDEX IF NOT EXISTS idx_finance_attachments_record ON public.finance_attachments(module_type, record_id);

-- 12. DEFAULT FUNDS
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

-- 13. DEFAULT CHART OF ACCOUNTS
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

-- 14. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.finance_funds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chart_of_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_donors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_voucher_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_bill_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_prints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow all public" ON public.finance_funds;
DROP POLICY IF EXISTS "allow all public" ON public.chart_of_accounts;
DROP POLICY IF EXISTS "allow all public" ON public.finance_donors;
DROP POLICY IF EXISTS "allow all public" ON public.finance_vouchers;
DROP POLICY IF EXISTS "allow all public" ON public.finance_voucher_lines;
DROP POLICY IF EXISTS "allow all public" ON public.finance_donations;
DROP POLICY IF EXISTS "allow all public" ON public.finance_bills;
DROP POLICY IF EXISTS "allow all public" ON public.finance_bill_payments;
DROP POLICY IF EXISTS "allow all public" ON public.ledger_prints;
DROP POLICY IF EXISTS "allow all public" ON public.finance_attachments;

CREATE POLICY "allow all public" ON public.finance_funds FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "allow all public" ON public.chart_of_accounts FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "allow all public" ON public.finance_donors FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "allow all public" ON public.finance_vouchers FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "allow all public" ON public.finance_voucher_lines FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "allow all public" ON public.finance_donations FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "allow all public" ON public.finance_bills FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "allow all public" ON public.finance_bill_payments FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "allow all public" ON public.ledger_prints FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "allow all public" ON public.finance_attachments FOR ALL TO public USING (true) WITH CHECK (true);

-- 15. GRANTS
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

-- 16. SUPABASE STORAGE BUCKET FOR SAVED LEDGERS
INSERT INTO storage.buckets (id, name, public) 
VALUES ('finance-ledgers', 'finance-ledgers', true) 
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "allow all finance-ledgers" ON storage.objects;
CREATE POLICY "allow all finance-ledgers" ON storage.objects 
FOR ALL TO public USING (bucket_id = 'finance-ledgers') WITH CHECK (bucket_id = 'finance-ledgers');

-- 17. ATOMIC VOUCHER POSTING RPC FUNCTION
CREATE OR REPLACE FUNCTION public.post_finance_voucher(
    p_voucher_id bigint,
    p_user_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_voucher record;
    v_total_debit numeric(14,2);
    v_total_credit numeric(14,2);
    v_line_count int;
BEGIN
    SELECT * INTO v_voucher FROM public.finance_vouchers WHERE id = p_voucher_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Voucher not found.');
    END IF;

    IF v_voucher.status = 'posted' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Voucher is already posted.');
    END IF;

    IF v_voucher.status = 'reversed' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Cannot post a reversed voucher.');
    END IF;

    SELECT 
        COALESCE(SUM(debit), 0),
        COALESCE(SUM(credit), 0),
        COUNT(*)
    INTO v_total_debit, v_total_credit, v_line_count
    FROM public.finance_voucher_lines
    WHERE voucher_id = p_voucher_id;

    IF v_line_count < 2 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Voucher must have at least 2 lines (Debit and Credit).');
    END IF;

    IF v_total_debit <= 0 OR v_total_credit <= 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Voucher debit and credit must be greater than zero.');
    END IF;

    IF v_total_debit <> v_total_credit THEN
        RETURN jsonb_build_object(
            'success', false, 
            'error', format('Unbalanced voucher: Total Debit (Rs. %s) must equal Total Credit (Rs. %s)', v_total_debit, v_total_credit)
        );
    END IF;

    UPDATE public.finance_vouchers
    SET 
        status = 'posted',
        posted_by = COALESCE(p_user_id, created_by),
        posted_at = now(),
        updated_at = now()
    WHERE id = p_voucher_id;

    RETURN jsonb_build_object(
        'success', true, 
        'voucher_id', p_voucher_id,
        'voucher_no', v_voucher.voucher_no,
        'amount', v_total_debit,
        'posted_at', now()
    );
END;
$$;

-- 18. ATOMIC VOUCHER REVERSAL RPC FUNCTION
CREATE OR REPLACE FUNCTION public.reverse_finance_voucher(
    p_voucher_id bigint,
    p_user_id uuid DEFAULT NULL,
    p_reason text DEFAULT 'Correction reversal'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_orig record;
    v_new_voucher_id bigint;
    v_new_voucher_no text;
    v_line record;
    v_line_no int := 1;
BEGIN
    SELECT * INTO v_orig FROM public.finance_vouchers WHERE id = p_voucher_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Original voucher not found.');
    END IF;

    IF v_orig.status <> 'posted' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only posted vouchers can be reversed.');
    END IF;

    IF v_orig.status = 'reversed' OR v_orig.reversed_voucher_id IS NOT NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'This voucher has already been reversed.');
    END IF;

    v_new_voucher_no := 'REV-' || v_orig.voucher_no;

    INSERT INTO public.finance_vouchers (
        voucher_no,
        voucher_type,
        source_module,
        source_record_id,
        transaction_date,
        description,
        payment_method,
        reference_no,
        status,
        created_by,
        approved_by,
        posted_by,
        approved_at,
        posted_at
    ) VALUES (
        v_new_voucher_no,
        'journal',
        v_orig.source_module,
        v_orig.source_record_id,
        CURRENT_DATE,
        'Reversal of ' || v_orig.voucher_no || ': ' || COALESCE(p_reason, 'Correction'),
        v_orig.payment_method,
        'REV-' || COALESCE(v_orig.reference_no, v_orig.voucher_no),
        'posted',
        COALESCE(p_user_id, v_orig.created_by),
        COALESCE(p_user_id, v_orig.created_by),
        COALESCE(p_user_id, v_orig.created_by),
        now(),
        now()
    ) RETURNING id INTO v_new_voucher_id;

    FOR v_line IN 
        SELECT * FROM public.finance_voucher_lines 
        WHERE voucher_id = p_voucher_id 
        ORDER BY line_no ASC 
    LOOP
        INSERT INTO public.finance_voucher_lines (
            voucher_id,
            account_id,
            fund_id,
            line_no,
            description,
            debit,
            credit
        ) VALUES (
            v_new_voucher_id,
            v_line.account_id,
            v_line.fund_id,
            v_line_no,
            'Reversal: ' || COALESCE(v_line.description, ''),
            v_line.credit, -- Inverted
            v_line.debit   -- Inverted
        );
        v_line_no := v_line_no + 1;
    END LOOP;

    UPDATE public.finance_vouchers
    SET 
        status = 'reversed',
        reversed_voucher_id = v_new_voucher_id,
        updated_at = now()
    WHERE id = p_voucher_id;

    RETURN jsonb_build_object(
        'success', true,
        'original_voucher_id', p_voucher_id,
        'reversal_voucher_id', v_new_voucher_id,
        'reversal_voucher_no', v_new_voucher_no
    );
END;
$$;

COMMIT;
