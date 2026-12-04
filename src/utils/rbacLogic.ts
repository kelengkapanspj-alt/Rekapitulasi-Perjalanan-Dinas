import type {
  UserAccessRecord,
  UserApprovalStatus,
  UserRole,
} from '../types/perjadin';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'kelengkapanspj@gmail.com';

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

export function isValidEmailFormat(email: string): boolean {
  const normalized = normalizeEmail(email);
  return (
    normalized.length >= 3 &&
    normalized.length <= 160 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
  );
}

/**
 * Deterministic Firestore document ID matching the security rules expression:
 * email.lower().replace('[^a-z0-9_-]', '_')
 */
export function emailToDocId(email: string | null | undefined): string {
  return normalizeEmail(email)
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 128);
}

export function isBootstrappedAdminEmail(
  email: string | null | undefined
): boolean {
  return normalizeEmail(email) === BOOTSTRAPPED_ADMIN_EMAIL;
}

export function canManageUsers(
  email: string | null | undefined,
  emailVerified: boolean | undefined,
  accessRecord: UserAccessRecord | null
): boolean {
  if (!email || emailVerified === false) return false;
  if (isBootstrappedAdminEmail(email)) return true;
  return (
    accessRecord !== null &&
    normalizeEmail(accessRecord.email) === normalizeEmail(email) &&
    accessRecord.role === 'admin' &&
    accessRecord.status === 'approved'
  );
}

/**
 * Strictly enforces the requirement:
 * Only emails registered as Operator Perjalanan Dinas (`role === 'operator'`)
 * and approved by Admin (`status === 'approved'`) may input/edit/delete
 * Perjadin Baru & Translok 524113 LPJ records.
 */
export function canInputPerjadin(
  email: string | null | undefined,
  emailVerified: boolean | undefined,
  accessRecord: UserAccessRecord | null
): boolean {
  if (!email || emailVerified === false || !accessRecord) return false;
  if (normalizeEmail(accessRecord.email) !== normalizeEmail(email)) return false;
  return accessRecord.role === 'operator' && accessRecord.status === 'approved';
}

export function canReadSharedLedger(
  email: string | null | undefined,
  emailVerified: boolean | undefined,
  accessRecord: UserAccessRecord | null
): boolean {
  if (!email || emailVerified === false) return false;
  if (isBootstrappedAdminEmail(email)) return true;
  return (
    accessRecord !== null &&
    normalizeEmail(accessRecord.email) === normalizeEmail(email) &&
    accessRecord.status === 'approved'
  );
}

export function canDeletePerjadin(
  email: string | null | undefined,
  emailVerified: boolean | undefined,
  accessRecord: UserAccessRecord | null
): boolean {
  return (
    canInputPerjadin(email, emailVerified, accessRecord) ||
    canManageUsers(email, emailVerified, accessRecord)
  );
}

export function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'Admin';
    case 'operator':
      return 'Operator Perjalanan Dinas';
    case 'viewer':
      return 'Viewer (Baca Saja)';
  }
}

export function formatApprovalStatusLabel(status: UserApprovalStatus): string {
  switch (status) {
    case 'approved':
      return 'Disetujui';
    case 'pending':
      return 'Menunggu Persetujuan';
    case 'suspended':
      return 'Ditangguhkan';
  }
}

export function getInputBlockReason(
  email: string | null | undefined,
  emailVerified: boolean | undefined,
  accessRecord: UserAccessRecord | null
): string | null {
  if (!email) {
    return 'Masuk dengan Google sebagai Operator Perjalanan Dinas yang disetujui Admin untuk menginput data Perjadin atau Translok 524113.';
  }
  if (emailVerified === false) {
    return 'Email akun Google Anda belum terverifikasi.';
  }
  if (!accessRecord) {
    if (isBootstrappedAdminEmail(email)) {
      return 'Email Anda terdaftar sebagai Admin. Untuk menginput LPJ, tambahkan/ubah peran Anda menjadi Operator Perjalanan Dinas di menu Pengguna & Peran.';
    }
    return 'Email Anda belum terdaftar dan disetujui Admin sebagai Operator Perjalanan Dinas. Ajukan akses melalui menu Pengguna & Peran.';
  }
  if (accessRecord.status === 'pending') {
    return 'Permintaan akses Anda masih menunggu persetujuan Admin di menu Pengguna & Peran.';
  }
  if (accessRecord.status === 'suspended') {
    return 'Akses akun Anda sedang ditangguhkan oleh Admin.';
  }
  if (accessRecord.role === 'admin') {
    return 'Akun Admin mengelola Pengguna & Peran. Untuk menginput LPJ Perjadin/Translok 524113, ubah peran email menjadi Operator Perjalanan Dinas di menu Pengguna & Peran.';
  }
  if (accessRecord.role === 'viewer') {
    return 'Peran Anda adalah Viewer (Baca Saja). Hanya Operator Perjalanan Dinas yang disetujui Admin yang dapat menginput data.';
  }
  return null;
}
