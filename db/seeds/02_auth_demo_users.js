import bcrypt from 'bcrypt';

const BCRYPT_ROUNDS = 10;

export async function seed(knex) {
  const existing = await knex('users').count('id as cnt').first();
  if (Number(existing?.cnt ?? 0) > 0) return;

  const firstCinema = await knex('cinemas').orderBy('id', 'asc').first();
  const cinemaId = firstCinema?.id ?? null;

  const [adminHash, managerHash, staffHash, customerHash] = await Promise.all([
    bcrypt.hash('Admin@123', BCRYPT_ROUNDS),
    bcrypt.hash('Manager@123', BCRYPT_ROUNDS),
    bcrypt.hash('Staff@123', BCRYPT_ROUNDS),
    bcrypt.hash('Customer@123', BCRYPT_ROUNDS),
  ]);

  await knex('users').insert([
    {
      email: 'admin@cinema.vn',
      password_hash: adminHash,
      full_name: 'Quản trị viên Hệ thống',
      phone: '0901000001',
      role: 'admin',
      cinema_id: null,
      is_verified: true,
      is_locked: false,
    },
    {
      email: 'manager@cinema.vn',
      password_hash: managerHash,
      full_name: 'Quản lý Cụm Rạp 1',
      phone: '0901000002',
      role: 'manager',
      cinema_id: cinemaId,
      is_verified: true,
      is_locked: false,
    },
    {
      email: 'staff@cinema.vn',
      password_hash: staffHash,
      full_name: 'Nhân viên Soát Vé 1',
      phone: '0901000003',
      role: 'staff',
      cinema_id: cinemaId,
      is_verified: true,
      is_locked: false,
    },
    {
      email: 'customer@cinema.vn',
      password_hash: customerHash,
      full_name: 'Nguyễn Văn Khách',
      phone: '0901000004',
      role: 'customer',
      cinema_id: null,
      is_verified: true,
      is_locked: false,
    },
  ]);
}
