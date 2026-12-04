import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Lock,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import type {
  UserAccessRecord,
  UserApprovalStatus,
  UserRole,
} from '../types/perjadin';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  canInputPerjadin,
  formatApprovalStatusLabel,
  formatRoleLabel,
  isBootstrappedAdminEmail,
  isValidEmailFormat,
  normalizeEmail,
} from '../utils/rbacLogic';
import { GoogleSignInButton } from './GoogleSignInButton';

interface UsersRolesPanelProps {
  currentUser: User | null;
  myAccess: UserAccessRecord | null;
  allUsers: UserAccessRecord[];
  isAdminUser: boolean;
  isBusy: boolean;
  onLogin: () => void;
  onRegisterOrUpdateUser: (input: {
    email: string;
    displayName: string;
    nipNik: string;
    jabatan: string;
    role: UserRole;
    status: UserApprovalStatus;
  }) => Promise<void>;
  onApproveUser: (record: UserAccessRecord) => Promise<void>;
  onSuspendUser: (record: UserAccessRecord) => Promise<void>;
  onChangeUserRole: (record: UserAccessRecord, role: UserRole) => Promise<void>;
  onDeleteUser: (record: UserAccessRecord) => void;
  onSubmitSelfRequest: (profile: {
    displayName: string;
    nipNik: string;
    jabatan: string;
  }) => Promise<void>;
}

export function UsersRolesPanel({
  currentUser,
  myAccess,
  allUsers,
  isAdminUser,
  isBusy,
  onLogin,
  onRegisterOrUpdateUser,
  onApproveUser,
  onSuspendUser,
  onChangeUserRole,
  onDeleteUser,
  onSubmitSelfRequest,
}: UsersRolesPanelProps) {
  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [nipInput, setNipInput] = useState('');
  const [jabatanInput, setJabatanInput] = useState('');
  const [roleInput, setRoleInput] = useState<UserRole>('operator');
  const [statusInput, setStatusInput] =
    useState<UserApprovalStatus>('approved');
  const [formError, setFormError] = useState<string | null>(null);

  // Admin list filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<
    'all' | 'pending' | 'operator' | 'admin'
  >('all');

  // Non-admin self-request form
  const [reqName, setReqName] = useState(
    currentUser?.displayName || myAccess?.displayName || ''
  );
  const [reqNip, setReqNip] = useState(myAccess?.nipNik || '');
  const [reqJabatan, setReqJabatan] = useState(myAccess?.jabatan || '');

  useEffect(() => {
    setReqName((prev) => prev || myAccess?.displayName || currentUser?.displayName || '');
    setReqNip((prev) => prev || myAccess?.nipNik || '');
    setReqJabatan((prev) => prev || myAccess?.jabatan || '');
  }, [currentUser?.displayName, myAccess?.displayName, myAccess?.nipNik, myAccess?.jabatan]);

  const operatorAllowed = canInputPerjadin(
    currentUser?.email,
    currentUser?.emailVerified,
    myAccess
  );

  const handleAdminRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const normalized = normalizeEmail(emailInput);
    if (!isValidEmailFormat(normalized)) {
      setFormError('Masukkan alamat email Google yang valid.');
      return;
    }
    await onRegisterOrUpdateUser({
      email: normalized,
      displayName: nameInput.trim(),
      nipNik: nipInput.trim(),
      jabatan: jabatanInput.trim(),
      role: roleInput,
      status: statusInput,
    });
    setEmailInput('');
    setNameInput('');
    setNipInput('');
    setJabatanInput('');
    setRoleInput('operator');
    setStatusInput('approved');
  };

  const handleSelfRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmitSelfRequest({
      displayName: reqName.trim() || currentUser?.displayName || '',
      nipNik: reqNip.trim(),
      jabatan: reqJabatan.trim(),
    });
  };

  const filteredUsers = allUsers.filter((u) => {
    if (filterTab === 'pending' && u.status !== 'pending') return false;
    if (filterTab === 'operator' && u.role !== 'operator') return false;
    if (filterTab === 'admin' && u.role !== 'admin') return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      u.nipNik.toLowerCase().includes(q) ||
      u.jabatan.toLowerCase().includes(q)
    );
  });

  const pendingCount = allUsers.filter((u) => u.status === 'pending').length;
  const approvedOperatorCount = allUsers.filter(
    (u) => u.role === 'operator' && u.status === 'approved'
  ).length;

  if (!currentUser) {
    return (
      <section
        aria-label="Pengguna dan Peran"
        className="rounded-xl border border-slate-200 bg-white p-8"
      >
        <div className="mx-auto max-w-xl text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-[#144845]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900">
            Pengguna &amp; Peran Operator Perjalanan Dinas
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Menu <strong>Input Perjadin Baru</strong> dan{' '}
            <strong>Input Translok 524113</strong> hanya dapat diakses oleh
            email <strong>Operator Perjalanan Dinas</strong> yang didaftarkan
            dan disetujui oleh Admin. Silakan masuk dengan Google untuk
            memverifikasi peran akun Anda.
          </p>
          <div className="mt-6 flex justify-center">
            <GoogleSignInButton onClick={onLogin} disabled={isBusy} />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Pengguna dan Peran" className="space-y-6">
      {/* Current User Access Status Summary */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:grid-cols-3">
        <div>
          <div className="text-xs font-medium text-slate-500">
            Akun Google Terverifikasi
          </div>
          <div className="mt-1 truncate font-mono text-sm font-semibold text-slate-900">
            {currentUser.email}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            {myAccess?.displayName || currentUser.displayName || 'Pengguna'}
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-slate-500">
            Peran &amp; Status Persetujuan
          </div>
          <div className="mt-1 text-sm font-bold text-[#144845]">
            {myAccess
              ? formatRoleLabel(myAccess.role)
              : isBootstrappedAdminEmail(currentUser.email)
              ? 'Admin Utama'
              : 'Belum Terdaftar'}
          </div>
          <div className="mt-1 text-xs font-medium text-slate-600">
            Status:{' '}
            {myAccess
              ? formatApprovalStatusLabel(myAccess.status)
              : isBootstrappedAdminEmail(currentUser.email)
              ? 'Disetujui (Admin Sistem)'
              : 'Belum Mengajukan / Belum Didaftarkan'}
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-slate-500">
            Hak Akses Input Perjadin &amp; Translok 524113
          </div>
          {operatorAllowed ? (
            <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
              <UserCheck className="h-4 w-4 shrink-0" />
              <span>Aktif — Operator Perjalanan Dinas Disetujui</span>
            </div>
          ) : (
            <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-amber-700">
              <Lock className="h-4 w-4 shrink-0" />
              <span>Terkunci — Memerlukan Peran Operator Disetujui</span>
            </div>
          )}
          <div className="mt-1 text-xs text-slate-500">
            Hanya email dengan peran <strong>Operator Perjalanan Dinas</strong>{' '}
            &amp; status <strong>Disetujui</strong> yang dapat menginput LPJ.
          </div>
        </div>
      </div>

      {isAdminUser ? (
        <>
          {/* Admin Info & Registration Form */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Daftarkan &amp; Kelola Operator Perjalanan Dinas
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Daftarkan alamat email Google pegawai sebagai{' '}
                  <strong>Operator Perjalanan Dinas</strong> dan setujui
                  aksesnya agar dapat menginput di menu{' '}
                  <strong>Input Perjadin Baru</strong> dan{' '}
                  <strong>Input Translok 524113</strong>.
                </p>
              </div>
              <div className="text-right text-xs text-slate-600 tabular-nums">
                <div>
                  Operator Disetujui:{' '}
                  <strong className="font-mono text-[#144845]">
                    {approvedOperatorCount}
                  </strong>
                </div>
                <div>
                  Menunggu Persetujuan:{' '}
                  <strong className="font-mono text-amber-700">
                    {pendingCount}
                  </strong>
                </div>
              </div>
            </div>

            {formError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
                {formError}
              </div>
            )}

            <form
              onSubmit={handleAdminRegisterSubmit}
              className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
            >
              <label className="block lg:col-span-2">
                <span className="text-xs font-medium text-slate-700">
                  Email Google Pengguna *
                </span>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="operator.perjadin@gmail.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  Nama Lengkap
                </span>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Nama Operator"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  NIP / NIK
                </span>
                <input
                  type="text"
                  value={nipInput}
                  onChange={(e) => setNipInput(e.target.value)}
                  placeholder="1990..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  Jabatan / Unit
                </span>
                <input
                  type="text"
                  value={jabatanInput}
                  onChange={(e) => setJabatanInput(e.target.value)}
                  placeholder="Pengelola Keuangan"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  Peran Akses
                </span>
                <select
                  aria-label="Peran akses pengguna"
                  value={roleInput}
                  onChange={(e) => setRoleInput(e.target.value as UserRole)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#144845] focus:outline-none"
                >
                  <option value="operator">Operator Perjalanan Dinas</option>
                  <option value="admin">Admin</option>
                  <option value="viewer">Viewer (Baca Saja)</option>
                </select>
              </label>

              <div className="flex flex-wrap items-end justify-between gap-3 sm:col-span-2 lg:col-span-6">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                  <span className="font-medium">Status Awal:</span>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="initialStatus"
                      checked={statusInput === 'approved'}
                      onChange={() => setStatusInput('approved')}
                      className="accent-[#144845]"
                    />
                    <span>Langsung Disetujui</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="initialStatus"
                      checked={statusInput === 'pending'}
                      onChange={() => setStatusInput('pending')}
                      className="accent-[#144845]"
                    />
                    <span>Menunggu Persetujuan</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#144845] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0f3835] disabled:opacity-60"
                >
                  <UserPlus className="h-4 w-4" />
                  Daftarkan &amp; Simpan Akses
                </button>
              </div>
            </form>
          </div>

          {/* Registered Users Directory Table */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  aria-label="Cari email, nama, atau NIP pengguna"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari email, nama, NIP..."
                  className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </div>

              <div
                className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
                role="group"
                aria-label="Filter daftar pengguna"
              >
                {[
                  { id: 'all', label: `Semua (${allUsers.length})` },
                  { id: 'pending', label: `Menunggu (${pendingCount})` },
                  {
                    id: 'operator',
                    label: `Operator (${
                      allUsers.filter((u) => u.role === 'operator').length
                    })`,
                  },
                  {
                    id: 'admin',
                    label: `Admin (${
                      allUsers.filter((u) => u.role === 'admin').length
                    })`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() =>
                      setFilterTab(
                        tab.id as 'all' | 'pending' | 'operator' | 'admin'
                      )
                    }
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      filterTab === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-3 pr-2 pl-3 font-semibold">
                      Email &amp; Nama
                    </th>
                    <th className="px-2 py-3 font-semibold">
                      NIP &amp; Jabatan
                    </th>
                    <th className="px-2 py-3 font-semibold">Peran</th>
                    <th className="px-2 py-3 font-semibold">Status</th>
                    <th className="px-2 py-3 font-semibold">Disetujui Oleh</th>
                    <th className="py-3 pr-3 pl-2 text-right font-semibold">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-sm text-slate-500"
                      >
                        Belum ada data pengguna yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((record) => {
                      const isRootAdmin =
                        record.email === BOOTSTRAPPED_ADMIN_EMAIL;
                      return (
                        <tr
                          key={record.id}
                          className="transition-colors hover:bg-slate-50/70"
                        >
                          <td className="py-3 pr-2 pl-3">
                            <div className="font-mono font-semibold text-slate-900">
                              {record.email}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {record.displayName || '-'}
                              {isRootAdmin ? ' (Admin Utama)' : ''}
                            </div>
                          </td>
                          <td className="px-2 py-3">
                            <div className="font-mono text-[11px] text-slate-700 tabular-nums">
                              {record.nipNik || '-'}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {record.jabatan || '-'}
                            </div>
                          </td>
                          <td className="px-2 py-3">
                            <select
                              aria-label={`Ubah peran untuk ${record.email}`}
                              disabled={isBusy}
                              value={record.role}
                              onChange={(e) =>
                                void onChangeUserRole(
                                  record,
                                  e.target.value as UserRole
                                )
                              }
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#144845]"
                            >
                              <option value="operator">
                                Operator Perjalanan Dinas
                              </option>
                              <option value="admin">Admin</option>
                              <option value="viewer">Viewer (Baca Saja)</option>
                            </select>
                          </td>
                          <td className="px-2 py-3 whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                record.status === 'approved'
                                  ? 'text-emerald-700'
                                  : record.status === 'suspended'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {formatApprovalStatusLabel(record.status)}
                            </span>
                            {record.status === 'pending' &&
                              record.requestedRole === 'operator' && (
                                <div className="text-[10px] text-slate-500">
                                  Minta peran: Operator Perjadin
                                </div>
                              )}
                          </td>
                          <td className="px-2 py-3 font-mono text-[11px] text-slate-500">
                            {record.approvedBy || '-'}
                          </td>
                          <td className="py-3 pr-3 pl-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {record.status !== 'approved' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void onApproveUser(record)}
                                  className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                                >
                                  <Check className="h-3 w-3" />
                                  Setujui
                                </button>
                              )}
                              {record.status === 'approved' && !isRootAdmin && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void onSuspendUser(record)}
                                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                                >
                                  <UserX className="h-3 w-3" />
                                  Tangguhkan
                                </button>
                              )}
                              {!isRootAdmin && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => onDeleteUser(record)}
                                  aria-label={`Hapus akses ${record.email}`}
                                  title="Hapus Pengguna"
                                  className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-60"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Non-Admin View: Request Operator Perjalanan Dinas Access */
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">
            Permintaan Akses Operator Perjalanan Dinas
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {myAccess?.status === 'approved' && myAccess.role === 'operator'
              ? 'Akun Anda sudah terdaftar dan disetujui sebagai Operator Perjalanan Dinas. Anda dapat menginput dan memperbarui data di menu Input Perjadin Baru dan Input Translok 524113.'
              : myAccess?.status === 'suspended'
              ? 'Akses Anda saat ini ditangguhkan. Hubungi Admin untuk mengaktifkan kembali peran Operator Perjalanan Dinas.'
              : 'Jika Anda adalah Operator Perjalanan Dinas yang bertugas menginput LPJ, lengkapi data di bawah untuk mengajukan persetujuan ke Admin.'}
          </p>

          {(!myAccess || myAccess.status === 'pending') && (
            <form
              onSubmit={handleSelfRequestSubmit}
              className="mt-5 grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3"
            >
              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  Nama Lengkap *
                </span>
                <input
                  type="text"
                  required
                  value={reqName}
                  onChange={(e) => setReqName(e.target.value)}
                  placeholder="Nama lengkap"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  NIP / NIK
                </span>
                <input
                  type="text"
                  value={reqNip}
                  onChange={(e) => setReqNip(e.target.value)}
                  placeholder="1990..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#144845] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  Jabatan / Unit
                </span>
                <input
                  type="text"
                  value={reqJabatan}
                  onChange={(e) => setReqJabatan(e.target.value)}
                  placeholder="Operator SPM / SPJ"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none"
                />
              </label>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#144845] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0f3835] disabled:opacity-60"
                >
                  <UserPlus className="h-4 w-4" />
                  {myAccess?.status === 'pending'
                    ? 'Perbarui Permintaan Operator Perjadin'
                    : 'Ajukan Akses Operator Perjalanan Dinas'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
