-- Migration: Replace stripe_customer_id with dodo_payment_id
-- Run this in your Supabase SQL editor

-- Step 1: Add new column
ALTER TABLE users ADD COLUMN IF NOT EXISTS dodo_payment_id TEXT;

-- Step 2: Drop the old column (if you don't need the data)
ALTER TABLE users DROP COLUMN IF EXISTS stripe_customer_id;

-- Step 3: Add index for faster lookups (optional but recommended)
CREATE INDEX IF NOT EXISTS idx_users_dodo_payment_id ON users(dodo_payment_id);

-- Step 4: Update RLS policies if needed (no changes required if policies use user.id)
