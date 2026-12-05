import { useEffect, useState, type FormEvent } from 'react';
import { Building2, CheckCircle2, Lock, RotateCcw, Save, UserCheck } from 'lucide-react';
import type {
  JabatanPenandatanganKanan,
  JabatanPenandatanganKiri,
  RekapitulasiMeta,
} from '../types/perjadin';
import {
  OFFICIAL_KEMENTERIAN,
  OFFICIAL_KODE_SATKER,
  OFFICIAL_KOTA,
  OFFICIAL_SATKER,
  OFFICIAL_UNIT_KERJA,
  sanitizeOfficialMeta,
} from '../utils/perjadinLogic';
import { GoogleSignInButton } from './GoogleSignInButton';

interface PengaturanPejabatPanelProps {
  meta: RekapitulasiMeta;
  isAdminUser: boolean;
  isSignedIn: boolean;
  isBusy: boolean;
  onSaveMeta: (nextMeta: RekapitulasiMeta) => Promise<void>;
  onLogin: () => void;
}

export function PengaturanPejabatPanel({
  meta,
  isAdminUser,
  isSignedIn,
  isBusy,
  onSaveMeta,
  onLogin,
}: PengaturanPejabatPanelProps) {
  const [draft, setDraft] = useState<RekapitulasiMeta>(() =>
    sanitizeOfficialMeta(meta)
  );
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    setDraft(sanitizeOfficialMeta(meta));
  }, [meta]);

  const updateField = <K extends keyof RekapitulasiMeta>(
    key: K,
    value: RekapitulasiMeta[K]
  ) => {
    setSavedAt(null);
    setDraft((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdminUser || isBusy) return;
    const cleaned = sanitizeOfficialMeta(draft);
    await onSaveMeta(cleaned);
    setSavedAt(new Date().toLocaleTimeString('id-ID'));
  };

  const handleResetInstansiDefaults = () => {
    if (!isAdminUser) return;
    setSavedAt(null);
    setDraft((prev) => ({
      ...prev,
      kementerian: OFFICIAL_KEMENTERIAN,
      satker: OFFICIAL_SATKER,
      kodeSatker: OFFICIAL_KODE_SATKER,
      unitKerja: OFFICIAL_UNIT_KERJA,
      kotaPelaporan: OFFICIAL_KOTA,
    }));
  };

  return (
    <section
      aria-label="Pengaturan Pejabat dan Identitas Instansi"
      className="space-y-6"
    >
      {/* Access Status Banner */}
      {!isSignedIn ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h2 className="text-sm font-bold text-amber-950">
                Masuk sebagai Admin untuk Mengubah Pengaturan Pejabat
              </h2>
              <p className="mt-0.5 text-xs text-amber-800">
                Nama serta NIP KPA, PPK, dan Bendahara Pengeluaran disimpan permanen di database agar otomatis tampil di seluruh laporan, kuitansi, dan DPR.
              </p>
            </div>
          </div>
          <GoogleSignInButton onClick={onLogin} disabled={isBusy} />
        </div>
      ) : !isAdminUser ? (
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Mode Baca Saja (Khusus Admin)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Hanya Admin yang dapat mengubah dan menyimpan permanen identitas instansi serta data KPA, PPK, dan Bendahara Pengeluaran.
            </p>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Card 1: Identitas Instansi */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#144845]/10 text-[#144845]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Identitas Instansi &amp; Satuan Kerja
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Digunakan sebagai kop dan tempat tanda tangan default di seluruh halaman, hasil cetak laporan, kuitansi, DPR, CSV, dan Google Sheets.
                </p>
              </div>
            </div>
            {isAdminUser && (
              <button
                type="button"
                onClick={handleResetInstansiDefaults}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Standar PSDKP Batam
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700">
              Kementerian / Unit Eselon I
              <input
                type="text"
                disabled={!isAdminUser}
                value={draft.kementerian || ''}
                onChange={(e) => updateField('kementerian', e.target.value)}
                placeholder={OFFICIAL_KEMENTERIAN}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-50 disabled:text-slate-600"
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block text-xs font-medium text-slate-700 sm:col-span-2">
                Satuan Kerja
                <input
                  type="text"
                  disabled={!isAdminUser}
                  value={draft.satker || ''}
                  onChange={(e) => updateField('satker', e.target.value)}
                  placeholder={OFFICIAL_SATKER}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-50 disabled:text-slate-600"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700">
                Kode Satker
                <input
                  type="text"
                  disabled={!isAdminUser}
                  value={draft.kodeSatker || ''}
                  onChange={(e) => updateField('kodeSatker', e.target.value)}
                  placeholder={OFFICIAL_KODE_SATKER}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-50 disabled:text-slate-600"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-700">
              Unit Kerja / Pengelola
              <input
                type="text"
                disabled={!isAdminUser}
                value={draft.unitKerja}
                onChange={(e) => updateField('unitKerja', e.target.value)}
                placeholder={OFFICIAL_UNIT_KERJA}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-50 disabled:text-slate-600"
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-700">
                Kota Kedudukan (Tempat Tanda Tangan)
                <input
                  type="text"
                  disabled={!isAdminUser}
                  value={draft.kotaPelaporan}
                  onChange={(e) => updateField('kotaPelaporan', e.target.value)}
                  placeholder={OFFICIAL_KOTA}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-50 disabled:text-slate-600"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700">
                Periode Laporan Default
                <input
                  type="text"
                  disabled={!isAdminUser}
                  value={draft.periodeLaporan}
                  onChange={(e) =>
                    updateField('periodeLaporan', e.target.value)
                  }
                  placeholder="Desember 2026"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-50 disabled:text-slate-600"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Card 2: Data Pejabat KPA, PPK, Bendahara Pengeluaran, BPP */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="mb-5 flex items-start gap-3 border-b border-slate-200 pb-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#144845]/10 text-[#144845]">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Daftar Pejabat Penandatangan Pangkalan PSDKP Batam
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Isi nama lengkap (beserta gelar) dan NIP KPA, PPK, Bendahara Pengeluaran, serta BPP jika ada. Kosongkan jika ingin mengisi manual saat cetak.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* KPA */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="text-xs font-bold tracking-wide text-[#144845] uppercase">
                Kuasa Pengguna Anggaran (KPA)
              </div>
              <label className="block text-xs font-medium text-slate-700">
                Nama KPA
                <input
                  type="text"
                  disabled={!isAdminUser}
                  value={draft.namaKpa}
                  onChange={(e) => updateField('namaKpa', e.target.value)}
                  placeholder="Masukkan nama lengkap & gelar KPA"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-100 disabled:text-slate-600"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                NIP KPA
                <input
                  type="text"
                  disabled={!isAdminUser}
                  value={draft.nipKpa}
                  onChange={(e) => updateField('nipKpa', e.target.value)}
                  placeholder="Masukkan 18 digit NIP KPA"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-100 disabled:text-slate-600"
                />
              </label>
            </div>

            {/* PPK 1 & PPK 2 */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="text-xs font-bold tracking-wide text-[#144845] uppercase">
                Pejabat Pembuat Komitmen (PPK)
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-700">
                  Nama PPK 1 (Utama)
                  <input
                    type="text"
                    disabled={!isAdminUser}
                    value={draft.namaPpk || ''}
                    onChange={(e) => updateField('namaPpk', e.target.value)}
                    placeholder="Nama lengkap & gelar PPK 1"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-100 disabled:text-slate-600"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  NIP PPK 1
                  <input
                    type="text"
                    disabled={!isAdminUser}
                    value={draft.nipPpk || ''}
                    onChange={(e) => updateField('nipPpk', e.target.value)}
                    placeholder="18 digit NIP PPK 1"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-100 disabled:text-slate-600"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-slate-200 pt-3">
                <label className="block text-xs font-medium text-slate-700">
                  Nama PPK 2 (Opsional)
                  <input
                    type="text"
                    disabled={!isAdminUser}
                    value={draft.namaPpk2 || ''}
                    onChange={(e) => updateField('namaPpk2', e.target.value)}
                    placeholder="Nama lengkap & gelar PPK 2"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-100 disabled:text-slate-600"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  NIP PPK 2
                  <input
                    type="text"
                    disabled={!isAdminUser}
                    value={draft.nipPpk2 || ''}
                    onChange={(e) => updateField('nipPpk2', e.target.value)}
                    placeholder="18 digit NIP PPK 2"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-100 disabled:text-slate-600"
                  />
                </label>
              </div>
            </div>

            {/* Bendahara Pengeluaran */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="text-xs font-bold tracking-wide text-[#144845] uppercase">
                Bendahara Pengeluaran
              </div>
              <label className="block text-xs font-medium text-slate-700">
                Nama Bendahara Pengeluaran
                <input
                  type="text"
                  disabled={!isAdminUser}
                  value={draft.namaBendahara}
                  onChange={(e) => updateField('namaBendahara', e.target.value)}
                  placeholder="Masukkan nama lengkap & gelar Bendahara"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-100 disabled:text-slate-600"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                NIP Bendahara Pengeluaran
                <input
                  type="text"
                  disabled={!isAdminUser}
                  value={draft.nipBendahara}
                  onChange={(e) => updateField('nipBendahara', e.target.value)}
                  placeholder="Masukkan 18 digit NIP Bendahara"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-100 disabled:text-slate-600"
                />
              </label>
            </div>

            {/* BPP & Default Signatories */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="text-xs font-bold tracking-wide text-[#144845] uppercase">
                BPP (Opsional) &amp; Pejabat Cetak Default
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-700">
                  Nama BPP
                  <input
                    type="text"
                    disabled={!isAdminUser}
                    value={draft.namaBpp || ''}
                    onChange={(e) => updateField('namaBpp', e.target.value)}
                    placeholder="Nama lengkap & gelar BPP"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-100 disabled:text-slate-600"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  NIP BPP
                  <input
                    type="text"
                    disabled={!isAdminUser}
                    value={draft.nipBpp || ''}
                    onChange={(e) => updateField('nipBpp', e.target.value)}
                    placeholder="18 digit NIP BPP"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15 disabled:bg-slate-100 disabled:text-slate-600"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-slate-200 pt-3">
                <label className="block text-xs font-medium text-slate-700">
                  Penandatangan Kiri Default
                  <select
                    disabled={!isAdminUser}
                    value={draft.jabatanKiri || 'PPK'}
                    onChange={(e) =>
                      updateField(
                        'jabatanKiri',
                        e.target.value as JabatanPenandatanganKiri
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none disabled:bg-slate-100"
                  >
                    <option value="PPK">PPK Pangkalan PSDKP Kelas II Batam</option>
                    <option value="KPA">Kuasa Pengguna Anggaran (KPA)</option>
                  </select>
                </label>

                <label className="block text-xs font-medium text-slate-700">
                  Penandatangan Kanan Default
                  <select
                    disabled={!isAdminUser}
                    value={draft.jabatanKanan || 'Bendahara'}
                    onChange={(e) =>
                      updateField(
                        'jabatanKanan',
                        e.target.value as JabatanPenandatanganKanan
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none disabled:bg-slate-100"
                  >
                    <option value="Bendahara">Bendahara Pengeluaran</option>
                    <option value="BPP">BPP</option>
                  </select>
                </label>
              </div>
            </div>
          </div>

          {isAdminUser && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                {savedAt ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Tersimpan permanen pada pukul {savedAt}
                  </span>
                ) : (
                  <span>
                    Perubahan disimpan permanen ke database aplikasi untuk seluruh pengguna.
                  </span>
                )}
              </div>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center gap-2 rounded-lg bg-[#144845] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0f3835] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {isBusy ? 'Menyimpan...' : 'Simpan Pengaturan Pejabat'}
              </button>
            </div>
          )}
        </div>
      </form>
    </section>
  );
}
