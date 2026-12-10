import { createAdminClient } from '@/src/lib/supabase/admin';
import { fromDatabase, toDatabase } from '@/src/lib/supabase/transforms';
import type { Booking, BookingStatus, Invoice, Payment, PaymentStatus } from '@/src/types/domain';

export async function getPaystackPaymentByToken(token: string): Promise<Payment | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('guest_pay_token', token)
    .eq('provider', 'paystack')
    .maybeSingle();

  if (error) throw error;
  return fromDatabase<Payment>(data);
}

export async function getPaystackPaymentByReference(reference: string): Promise<Payment | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('provider_reference', reference)
    .eq('provider', 'paystack')
    .maybeSingle();

  if (error) throw error;
  return fromDatabase<Payment>(data);
}

export async function getPaystackBooking(bookingId: string): Promise<Booking | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .maybeSingle();

  if (error) throw error;
  return fromDatabase<Booking>(data);
}

export async function updatePaystackPaymentStatus(
  paymentId: string,
  status: PaymentStatus
): Promise<void> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('payments')
    .update({ status })
    .eq('id', paymentId)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Paystack payment record was not updated.');
}

export async function updatePaystackBookingStatus(
  bookingId: string,
  status: BookingStatus
): Promise<void> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('bookings')
    .update({ status })
    .eq('id', bookingId)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Booking record was not updated.');
}

export async function createPaystackInvoice(invoice: Omit<Invoice, 'id'>): Promise<Invoice> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('invoices')
    .insert(toDatabase({ ...invoice }))
    .select()
    .single();

  if (error) throw error;
  const createdInvoice = fromDatabase<Invoice>(data);
  if (!createdInvoice) throw new Error('Invoice was created without a returned record.');
  return createdInvoice;
}
