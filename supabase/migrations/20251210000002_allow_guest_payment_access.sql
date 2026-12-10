-- Allow guest users to view payments via guest_pay_token
-- This enables the payment page to work for unauthenticated users

CREATE POLICY "Anyone can view payment with valid guest_pay_token" ON payments
FOR SELECT
USING (
  guest_pay_token IS NOT NULL 
  AND guest_pay_token != ''
);

-- Note: This policy allows viewing payments by token, but doesn't allow updates
-- Only admins can update payments via the existing "Admins can manage payments" policy
