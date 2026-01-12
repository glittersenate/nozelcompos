# DodoPayments Integration - Migration Guide

## 🎉 Successfully Migrated from Stripe to DodoPayments!

### What Changed:

#### 1. **Package Dependencies**

- ✅ Removed: `stripe` package
- ✅ Added: `dodopayments` package

#### 2. **Database Schema**

- ✅ Replaced `stripe_customer_id` → `dodo_payment_id`
- Run migration: `supabase/migrations/20260112_replace_stripe_with_dodo.sql`

#### 3. **Environment Variables**

Old (Stripe):

```env
STRIPE_SECRET_KEY=sk_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_ID=price_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_...
```

New (DodoPayments):

```env
DODO_PAYMENTS_API_KEY=-l1cdplfhEcIQcq-.v93mdUFWos-XbBRCN2u31QlZt_BwCoDf_hhAY9qkblGBXWANa
DODO_PRODUCT_ID=pdt_0NW6u2LFE2VW2dL9P3pkO
DODO_WEBHOOK_SECRET=your_webhook_secret_from_dodo_dashboard
NEXT_PUBLIC_APP_URL=https://www.nozel.in
```

#### 4. **Files Modified**

- ✅ `lib/dodo.ts` - New DodoPayments client
- ✅ `app/api/checkout/route.ts` - Updated checkout flow
- ✅ `app/api/webhooks/dodo/route.ts` - New webhook handler
- ✅ `types/database.ts` - Updated User interface
- ✅ `app/privacy/page.tsx` - Updated payment provider mention
- ✅ `app/terms/page.tsx` - Updated payment provider mention

#### 5. **Files Removed**

- ❌ `lib/stripe.ts`
- ❌ `app/api/webhooks/stripe/route.ts`

---

## 📋 Setup Steps:

### 1. Run Database Migration

In your Supabase SQL Editor, run:

```sql
-- Add new column
ALTER TABLE users ADD COLUMN IF NOT EXISTS dodo_payment_id TEXT;

-- Drop old column
ALTER TABLE users DROP COLUMN IF EXISTS stripe_customer_id;

-- Add index
CREATE INDEX IF NOT EXISTS idx_users_dodo_payment_id ON users(dodo_payment_id);
```

### 2. Update Environment Variables

**Local (.env.local):**

```env
DODO_PAYMENTS_API_KEY=-l1cdplfhEcIQcq-.v93mdUFWos-XbBRCN2u31QlZt_BwCoDf_hhAY9qkblGBXWANa
DODO_PRODUCT_ID=pdt_0NW6u2LFE2VW2dL9P3pkO
DODO_WEBHOOK_SECRET=your_webhook_secret
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

**Production (Vercel):**
Go to Vercel Project Settings → Environment Variables:

- Remove old Stripe variables
- Add DodoPayments variables (same as above but with production URL)

### 3. Configure DodoPayments Webhook

In your DodoPayments dashboard:

1. Go to Webhooks section
2. Add endpoint: `https://www.nozel.in/api/webhooks/dodo`
3. Subscribe to events:
   - `payment.success`
   - `subscription.created`
   - `subscription.updated`
   - `subscription.canceled`
   - `subscription.expired`
4. Copy the webhook secret and add to your env vars

### 4. Test the Integration

**Local Testing:**

```bash
npm run dev
```

1. Sign in to your app
2. Click "Upgrade to Pro"
3. Complete checkout on DodoPayments
4. Verify subscription status updates in your database

**Production Testing:**

1. Deploy to Vercel
2. Complete a real purchase
3. Check webhook logs in DodoPayments dashboard
4. Verify user subscription status in Supabase

---

## 🔄 How It Works:

### Checkout Flow:

1. User clicks "Upgrade to Pro"
2. `POST /api/checkout` creates DodoPayments session
3. User redirects to DodoPayments checkout page
4. After payment → redirects back to dashboard

### Webhook Flow:

1. DodoPayments sends event to `/api/webhooks/dodo`
2. Webhook verifies signature using HMAC-SHA256
3. Updates user's `subscription_status` and `dodo_payment_id`
4. User gets unlimited compliance checks ✅

### Event Mapping:

- `payment.success` → Set user to "active"
- `subscription.created` → Set user to "active"
- `subscription.updated` → Update status based on event data
- `subscription.canceled` → Set user to "expired"
- `subscription.expired` → Set user to "expired"

---

## 🚀 Deployment Checklist:

- [x] Database migration applied
- [x] DodoPayments package installed
- [x] Environment variables updated (local)
- [ ] Environment variables updated (Vercel)
- [ ] DodoPayments webhook configured
- [ ] Test checkout flow locally
- [ ] Deploy to Vercel
- [ ] Test checkout flow in production
- [ ] Verify webhook delivery

---

## 📝 Notes:

- **No customer ID needed:** DodoPayments handles customer creation automatically
- **Simpler integration:** No separate customer creation step like Stripe
- **Metadata support:** Pass `userId` in metadata for webhook processing
- **Test mode:** SDK automatically uses test/live mode based on `NODE_ENV`

---

## 🆘 Troubleshooting:

**Webhook not firing?**

- Check webhook URL is correct: `https://www.nozel.in/api/webhooks/dodo`
- Verify webhook secret matches environment variable
- Check DodoPayments dashboard for delivery logs

**Checkout not creating session?**

- Verify `DODO_PAYMENTS_API_KEY` is set
- Verify `DODO_PRODUCT_ID` is correct
- Check Vercel logs for errors

**Subscription status not updating?**

- Check webhook signature verification
- Verify `userId` is in metadata
- Check Vercel function logs for webhook endpoint

---

## 🎯 Next Steps:

1. Run the database migration
2. Update environment variables
3. Test locally
4. Deploy to production
5. Set up webhook in DodoPayments dashboard
6. Test end-to-end checkout flow

Done! 🎉
