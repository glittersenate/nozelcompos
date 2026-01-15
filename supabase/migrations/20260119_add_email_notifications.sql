-- Add email_notifications_enabled column to users table
ALTER TABLE public.users 
ADD COLUMN email_notifications_enabled boolean NOT NULL DEFAULT true;

-- Add index for efficient querying
CREATE INDEX IF NOT EXISTS idx_users_email_notifications 
ON public.users(email_notifications_enabled) 
WHERE email_notifications_enabled = true;
