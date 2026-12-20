export async function seed(knex) {
  const existing = await knex('payment_sessions').where({ id: 'pay_demo_pending_001' }).first();
  if (existing) {
    return;
  }

  await knex('payment_sessions').insert([
    {
      id: 'pay_demo_pending_001',
      booking_id: '1',
      booking_code: 'CNM-2026A1',
      amount: 190000,
      currency: 'VND',
      customer_email: 'customer@cinema.local',
      return_url: 'http://localhost:5173/tickets/CNM-2026A1',
      status: 'PENDING',
      webhook_status: 'NOT_SENT'
    }
  ]);
}
