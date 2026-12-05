import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  JabatanPenandatanganKanan,
  JabatanPenandatanganKiri,
  PerjadinEntry,
  RekapitulasiMeta,
  SignatoryOption,
} from '../types/perjadin';
import {
  calculateEntryTotals,
  calculateSummary,
  calculateTranslok524113Summary,
  DEFAULT_BENDAHARA_BPP_OPTIONS,
  DEFAULT_KOTA_OPTIONS,
  DEFAULT_PPK_OPTIONS,
  formatJabatanGolongan,
  formatJabatanKananLabel,
  formatJabatanKiriLabel,
  formatRupiahNumber,
  formatSppdLabel,
  formatTanggalIndonesia,
  formatTanggalTugasLabel,
  getEntryTranslokBreakdown,
  getLeftSignatoryInfo,
  getRightSignatoryInfo,
  isLegacyDummyName,
  isLegacyDummyNip,
  isTranslok524113,
  OFFICIAL_KEMENTERIAN,
  OFFICIAL_KODE_SATKER,
  OFFICIAL_KOTA,
  OFFICIAL_SATKER,
  OFFICIAL_UNIT_KERJA,
  parseTanggalIndonesiaToIso,
  TEMPLATE_HEADERS,
  TRANSLOK_524113_HEADERS,
} from '../utils/perjadinLogic';

const STORAGE_SIGNATORY_KEY = 'perjadin_signatory_presets_v1';

interface SignatoryDirectory {
  ppkOptions: SignatoryOption[];
  selectedPpkId: string;
  staffOptions: SignatoryOption[];
  selectedStaffId: string;
}

function scrubSignatoryOption(opt: SignatoryOption): SignatoryOption {
  return {
    ...opt,
    nama: isLegacyDummyName(opt.nama) ? '' : opt.nama,
    nip: isLegacyDummyNip(opt.nip) ? '' : opt.nip,
  };
}

function syncDirectoryWithMeta(
  dir: SignatoryDirectory,
  meta: RekapitulasiMeta
): SignatoryDirectory {
  const ppkOptions = dir.ppkOptions.map((p) => {
    const clean = scrubSignatoryOption(p);
    if (clean.id === 'ppk_1' && (meta.namaPpk || meta.nipPpk)) {
      return {
        ...clean,
        nama: meta.namaPpk ?? clean.nama,
        nip: meta.nipPpk ?? clean.nip,
      };
    }
    if (clean.id === 'ppk_2' && (meta.namaPpk2 || meta.nipPpk2)) {
      return {
        ...clean,
        nama: meta.namaPpk2 ?? clean.nama,
        nip: meta.nipPpk2 ?? clean.nip,
      };
    }
    return clean;
  });

  const staffOptions = dir.staffOptions.map((s) => {
    const clean = scrubSignatoryOption(s);
    if (clean.id === 'bendahara_1' && (meta.namaBendahara || meta.nipBendahara)) {
      return {
        ...clean,
        nama: meta.namaBendahara || clean.nama,
        nip: meta.nipBendahara || clean.nip,
      };
    }
    if (clean.id === 'bpp_1' && (meta.namaBpp || meta.nipBpp)) {
      return {
        ...clean,
        nama: meta.namaBpp ?? clean.nama,
        nip: meta.nipBpp ?? clean.nip,
      };
    }
    return clean;
  });

  return {
    ...dir,
    ppkOptions,
    staffOptions,
  };
}

function loadSignatoryDirectory(meta: RekapitulasiMeta): SignatoryDirectory {
  const fallback: SignatoryDirectory = syncDirectoryWithMeta(
    {
      ppkOptions: DEFAULT_PPK_OPTIONS.map((p) => ({ ...p })),
      selectedPpkId: DEFAULT_PPK_OPTIONS[0].id,
      staffOptions: DEFAULT_BENDAHARA_BPP_OPTIONS.map((s) => ({ ...s })),
      selectedStaffId: DEFAULT_BENDAHARA_BPP_OPTIONS[0].id,
    },
    meta
  );
  try {
    const raw = localStorage.getItem(STORAGE_SIGNATORY_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SignatoryDirectory>;
    const ppkOptions =
      Array.isArray(parsed.ppkOptions) && parsed.ppkOptions.length > 0
        ? parsed.ppkOptions.map(scrubSignatoryOption)
        : fallback.ppkOptions;
    const staffOptions =
      Array.isArray(parsed.staffOptions) && parsed.staffOptions.length > 0
        ? parsed.staffOptions.map(scrubSignatoryOption)
        : fallback.staffOptions;

    const synced = syncDirectoryWithMeta(
      {
        ppkOptions,
        selectedPpkId: parsed.selectedPpkId || ppkOptions[0].id,
        staffOptions,
        selectedStaffId: parsed.selectedStaffId || staffOptions[0].id,
      },
      meta
    );

    const matchedPpk =
      (meta.namaPpk &&
        synced.ppkOptions.find((p) => p.nama === meta.namaPpk)) ||
      synced.ppkOptions.find((p) => p.id === synced.selectedPpkId) ||
      synced.ppkOptions[0];

    const matchedStaff =
      (meta.namaBendahara &&
        synced.staffOptions.find((s) => s.nama === meta.namaBendahara)) ||
      synced.staffOptions.find((s) => s.id === synced.selectedStaffId) ||
      synced.staffOptions[0];

    return {
      ...synced,
      selectedPpkId: matchedPpk.id,
      selectedStaffId: matchedStaff.id,
    };
  } catch {
    return fallback;
  }
}

interface SpreadsheetPreviewProps {
  entries: PerjadinEntry[];
  meta: RekapitulasiMeta;
  templateMode: 'all' | '524113';
  onTemplateModeChange: (mode: 'all' | '524113') => void;
  onUpdateMeta: (updater: (prev: RekapitulasiMeta) => RekapitulasiMeta) => void;
}

function SignatureBlock({ meta }: { meta: RekapitulasiMeta }) {
  const leftSig = getLeftSignatoryInfo(meta);
  const rightSig = getRightSignatoryInfo(meta);

  return (
    <div className="mt-8 grid grid-cols-1 gap-8 px-4 text-xs text-slate-800 sm:grid-cols-2">
      <div>
        <p>Mengetahui / Menyetujui,</p>
        <p className="font-medium">{leftSig.title}</p>
        <div className="h-16" />
        <p className="font-semibold">
          {leftSig.nama
            ? `( ${leftSig.nama} )`
            : '( .................................................... )'}
        </p>
        <p className="font-mono text-slate-600">
          {leftSig.nip
            ? `NIP. ${leftSig.nip}`
            : 'NIP. ..............................................'}
        </p>
      </div>
      <div className="sm:pl-16">
        <p>
          {meta.kotaPelaporan || OFFICIAL_KOTA},{' '}
          {meta.tanggalPelaporan || '[Tanggal Pelaporan]'}
        </p>
        <p className="font-medium">{rightSig.title}</p>
        <div className="h-16" />
        <p className="font-semibold">
          {rightSig.nama
            ? `( ${rightSig.nama} )`
            : '( .................................................... )'}
        </p>
        <p className="font-mono text-slate-600">
          {rightSig.nip
            ? `NIP. ${rightSig.nip}`
            : 'NIP. ..............................................'}
        </p>
      </div>
    </div>
  );
}

export function SpreadsheetPreview({
  entries,
  meta,
  templateMode,
  onTemplateModeChange,
  onUpdateMeta,
}: SpreadsheetPreviewProps) {
  const [directory, setDirectory] = useState<SignatoryDirectory>(() =>
    loadSignatoryDirectory(meta)
  );
  const [customCityMode, setCustomCityMode] = useState<boolean>(
    () =>
      Boolean(meta.kotaPelaporan) &&
      !(DEFAULT_KOTA_OPTIONS as readonly string[]).includes(meta.kotaPelaporan)
  );

  useEffect(() => {
    setDirectory((prev) => syncDirectoryWithMeta(prev, meta));
  }, [
    meta.namaPpk,
    meta.nipPpk,
    meta.namaPpk2,
    meta.nipPpk2,
    meta.namaBendahara,
    meta.nipBendahara,
    meta.namaBpp,
    meta.nipBpp,
  ]);

  useEffect(() => {
    localStorage.setItem(STORAGE_SIGNATORY_KEY, JSON.stringify(directory));
  }, [directory]);

  const activeJabatanKiri: JabatanPenandatanganKiri = formatJabatanKiriLabel(
    meta.jabatanKiri
  );

  const activePpk = useMemo(
    () =>
      directory.ppkOptions.find((p) => p.id === directory.selectedPpkId) ||
      directory.ppkOptions[0],
    [directory.ppkOptions, directory.selectedPpkId]
  );

  const activeJabatanKanan: JabatanPenandatanganKanan = formatJabatanKananLabel(
    meta.jabatanKanan
  );

  const filteredStaffOptions = useMemo(() => {
    const byRole = directory.staffOptions.filter(
      (s) => (s.jabatan || 'Bendahara') === activeJabatanKanan
    );
    return byRole.length > 0 ? byRole : directory.staffOptions;
  }, [directory.staffOptions, activeJabatanKanan]);

  const activeStaff = useMemo(
    () =>
      filteredStaffOptions.find((s) => s.id === directory.selectedStaffId) ||
      filteredStaffOptions[0],
    [filteredStaffOptions, directory.selectedStaffId]
  );

  const isoDateValue = useMemo(
    () => parseTanggalIndonesiaToIso(meta.tanggalPelaporan) || '2026-12-05',
    [meta.tanggalPelaporan]
  );

  const handleChangeJabatanKiri = (role: JabatanPenandatanganKiri) => {
    onUpdateMeta((prev) => ({
      ...prev,
      jabatanKiri: role,
    }));
  };

  const handleSelectPpk = (ppkId: string) => {
    const found = directory.ppkOptions.find((p) => p.id === ppkId);
    if (!found) return;
    setDirectory((prev) => ({ ...prev, selectedPpkId: ppkId }));
    onUpdateMeta((prev) => ({
      ...prev,
      jabatanKiri: 'PPK',
      namaPpk: found.nama,
      nipPpk: found.nip,
    }));
  };

  const handleEditActivePpk = (field: 'nama' | 'nip', value: string) => {
    setDirectory((prev) => ({
      ...prev,
      ppkOptions: prev.ppkOptions.map((p) =>
        p.id === activePpk.id ? { ...p, [field]: value } : p
      ),
    }));
    onUpdateMeta((prev) => ({
      ...prev,
      ...(field === 'nama' ? { namaPpk: value } : { nipPpk: value }),
      ...(activePpk.id === 'ppk_2'
        ? field === 'nama'
          ? { namaPpk2: value }
          : { nipPpk2: value }
        : {}),
    }));
  };

  const handleAddPpkPerson = () => {
    const nextIdx = directory.ppkOptions.length + 1;
    const newPpk: SignatoryOption = {
      id: `ppk_${Date.now()}`,
      label: `PPK ${nextIdx}`,
      nama: '',
      nip: '',
    };
    setDirectory((prev) => ({
      ...prev,
      ppkOptions: [...prev.ppkOptions, newPpk],
      selectedPpkId: newPpk.id,
    }));
    onUpdateMeta((prev) => ({
      ...prev,
      jabatanKiri: 'PPK',
      namaPpk: '',
      nipPpk: '',
    }));
  };

  const handleRemoveActivePpk = () => {
    if (!activePpk || directory.ppkOptions.length <= 1) return;
    const remaining = directory.ppkOptions.filter((p) => p.id !== activePpk.id);
    const nextSelected = remaining[0];
    setDirectory((prev) => ({
      ...prev,
      ppkOptions: remaining,
      selectedPpkId: nextSelected.id,
    }));
    onUpdateMeta((prev) => ({
      ...prev,
      namaPpk: nextSelected.nama,
      nipPpk: nextSelected.nip,
    }));
  };

  const handleKotaPresetChange = (val: string) => {
    if (val === '__custom__') {
      setCustomCityMode(true);
      return;
    }
    setCustomCityMode(false);
    onUpdateMeta((prev) => ({
      ...prev,
      kotaPelaporan: val,
    }));
  };

  const handleTanggalChange = (isoDate: string) => {
    if (!isoDate) return;
    onUpdateMeta((prev) => ({
      ...prev,
      tanggalPelaporan: formatTanggalIndonesia(isoDate),
    }));
  };

  const handleChangeJabatanKanan = (role: JabatanPenandatanganKanan) => {
    const matching = directory.staffOptions.filter(
      (s) => (s.jabatan || 'Bendahara') === role
    );
    const chosen = matching[0] || directory.staffOptions[0];
    setDirectory((prev) => ({
      ...prev,
      selectedStaffId: chosen ? chosen.id : prev.selectedStaffId,
    }));
    onUpdateMeta((prev) => ({
      ...prev,
      jabatanKanan: role,
      ...(role === 'BPP'
        ? chosen
          ? { namaBpp: chosen.nama, nipBpp: chosen.nip }
          : {}
        : chosen
        ? { namaBendahara: chosen.nama, nipBendahara: chosen.nip }
        : {}),
    }));
  };

  const handleSelectStaff = (staffId: string) => {
    const found = directory.staffOptions.find((s) => s.id === staffId);
    if (!found) return;
    const role = found.jabatan || activeJabatanKanan || 'Bendahara';
    setDirectory((prev) => ({ ...prev, selectedStaffId: staffId }));
    onUpdateMeta((prev) => ({
      ...prev,
      jabatanKanan: role,
      ...(role === 'BPP'
        ? { namaBpp: found.nama, nipBpp: found.nip }
        : { namaBendahara: found.nama, nipBendahara: found.nip }),
    }));
  };

  const handleEditActiveStaff = (field: 'nama' | 'nip', value: string) => {
    if (!activeStaff) return;
    setDirectory((prev) => ({
      ...prev,
      staffOptions: prev.staffOptions.map((s) =>
        s.id === activeStaff.id ? { ...s, [field]: value } : s
      ),
    }));
    onUpdateMeta((prev) => ({
      ...prev,
      ...(activeJabatanKanan === 'BPP'
        ? field === 'nama'
          ? { namaBpp: value }
          : { nipBpp: value }
        : field === 'nama'
        ? { namaBendahara: value }
        : { nipBendahara: value }),
    }));
  };

  const handleAddStaffPerson = () => {
    const countForRole =
      directory.staffOptions.filter(
        (s) => (s.jabatan || 'Bendahara') === activeJabatanKanan
      ).length + 1;
    const newPerson: SignatoryOption = {
      id: `${activeJabatanKanan.toLowerCase()}_${Date.now()}`,
      label: `${activeJabatanKanan} ${countForRole}`,
      nama: '',
      nip: '',
      jabatan: activeJabatanKanan,
    };
    setDirectory((prev) => ({
      ...prev,
      staffOptions: [...prev.staffOptions, newPerson],
      selectedStaffId: newPerson.id,
    }));
    onUpdateMeta((prev) => ({
      ...prev,
      jabatanKanan: activeJabatanKanan,
      ...(activeJabatanKanan === 'BPP'
        ? { namaBpp: '', nipBpp: '' }
        : { namaBendahara: '', nipBendahara: '' }),
    }));
  };

  const handleRemoveActiveStaff = () => {
    if (!activeStaff || filteredStaffOptions.length <= 1) return;
    const remainingForRole = filteredStaffOptions.filter(
      (s) => s.id !== activeStaff.id
    );
    const nextSelected = remainingForRole[0];
    setDirectory((prev) => ({
      ...prev,
      staffOptions: prev.staffOptions.filter((s) => s.id !== activeStaff.id),
      selectedStaffId: nextSelected.id,
    }));
    onUpdateMeta((prev) => ({
      ...prev,
      ...(activeJabatanKanan === 'BPP'
        ? { namaBpp: nextSelected.nama, nipBpp: nextSelected.nip }
        : { namaBendahara: nextSelected.nama, nipBendahara: nextSelected.nip }),
    }));
  };

  const translokEntries = entries.filter(isTranslok524113);
  const activeEntries = templateMode === '524113' ? translokEntries : entries;
  const minRows = Math.max(10, activeEntries.length);

  const signatoryControlPanel = (
    <section
      aria-label="Pengaturan Penandatangan dan Tanggal Laporan"
      className="no-print mt-8 rounded-xl border border-slate-200 bg-slate-50/80 p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <div>
          <h3 className="text-xs font-bold tracking-wide text-slate-900">
            PENGATURAN PENANDATANGAN &amp; TANGGAL LAPORAN
          </h3>
          <p className="text-[11px] text-slate-500">
            Pilihan di bawah langsung memperbarui blok tanda tangan, hasil cetak, CSV, dan Google Sheets. Data pejabat permanen juga dapat dikelola di menu Pengaturan Pejabat.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Column 1: PPK Pangkalan PSDKP Kelas II Batam / KPA */}
        <div className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              {activeJabatanKiri === 'KPA'
                ? 'Kuasa Pengguna Anggaran'
                : 'PPK Pangkalan PSDKP Kelas II Batam'}
            </span>
            <div
              className="inline-flex rounded-md bg-slate-100 p-0.5"
              role="group"
              aria-label="Pilih jabatan PPK atau KPA"
            >
              {(['PPK', 'KPA'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleChangeJabatanKiri(role)}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    activeJabatanKiri === role
                      ? 'bg-[#144845] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          {activeJabatanKiri === 'PPK' ? (
            <>
              <div className="flex items-end gap-1.5">
                <label className="flex-1 text-[11px] text-slate-600">
                  Pilih PPK
                  <select
                    aria-label="Pilih PPK Pangkalan PSDKP Kelas II Batam"
                    value={activePpk.id}
                    onChange={(e) => handleSelectPpk(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                  >
                    {directory.ppkOptions.map((ppk) => (
                      <option key={ppk.id} value={ppk.id}>
                        {ppk.nama || ppk.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={handleAddPpkPerson}
                  title="Tambah pilihan PPK"
                  aria-label="Tambah pilihan PPK"
                  className="inline-flex h-[30px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah
                </button>
                {directory.ppkOptions.length > 1 && (
                  <button
                    type="button"
                    onClick={handleRemoveActivePpk}
                    title={`Hapus pilihan ${activePpk.nama || activePpk.label}`}
                    aria-label={`Hapus pilihan ${activePpk.nama || activePpk.label}`}
                    className="inline-flex h-[30px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="block text-[11px] text-slate-600">
                  Nama PPK
                  <input
                    type="text"
                    aria-label="Nama PPK Pangkalan PSDKP Kelas II Batam"
                    value={activePpk.nama}
                    onChange={(e) => handleEditActivePpk('nama', e.target.value)}
                    placeholder="Nama lengkap & gelar"
                    className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-900 focus:border-[#144845] focus:outline-none"
                  />
                </label>
                <label className="block text-[11px] text-slate-600">
                  NIP PPK
                  <input
                    type="text"
                    aria-label="NIP PPK Pangkalan PSDKP Kelas II Batam"
                    value={activePpk.nip}
                    onChange={(e) => handleEditActivePpk('nip', e.target.value)}
                    placeholder="NIP"
                    className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1 font-mono text-xs text-slate-900 focus:border-[#144845] focus:outline-none"
                  />
                </label>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block text-[11px] text-slate-600">
                Nama KPA
                <input
                  type="text"
                  aria-label="Nama Kuasa Pengguna Anggaran"
                  value={meta.namaKpa}
                  onChange={(e) =>
                    onUpdateMeta((prev) => ({
                      ...prev,
                      namaKpa: e.target.value,
                    }))
                  }
                  placeholder="Nama lengkap & gelar"
                  className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-900 focus:border-[#144845] focus:outline-none"
                />
              </label>
              <label className="block text-[11px] text-slate-600">
                NIP KPA
                <input
                  type="text"
                  aria-label="NIP Kuasa Pengguna Anggaran"
                  value={meta.nipKpa}
                  onChange={(e) =>
                    onUpdateMeta((prev) => ({
                      ...prev,
                      nipKpa: e.target.value,
                    }))
                  }
                  placeholder="NIP"
                  className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1 font-mono text-xs text-slate-900 focus:border-[#144845] focus:outline-none"
                />
              </label>
            </div>
          )}
        </div>

        {/* Column 2: Kota & Tanggal Pelaporan */}
        <div className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-3">
          <div className="text-xs font-semibold text-slate-800">
            Kota &amp; Tanggal Pelaporan
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="block text-[11px] text-slate-600">
              Kota
              <select
                aria-label="Pilih kota pelaporan"
                value={
                  customCityMode ||
                  !(DEFAULT_KOTA_OPTIONS as readonly string[]).includes(
                    meta.kotaPelaporan
                  )
                    ? '__custom__'
                    : meta.kotaPelaporan
                }
                onChange={(e) => handleKotaPresetChange(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
              >
                {DEFAULT_KOTA_OPTIONS.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
                <option value="__custom__">Kota Lainnya...</option>
              </select>
            </label>
            <label className="block text-[11px] text-slate-600">
              Tanggal
              <input
                type="date"
                aria-label="Pilih tanggal pelaporan"
                value={isoDateValue}
                onChange={(e) => handleTanggalChange(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
              />
            </label>
          </div>
          {(customCityMode ||
            !(DEFAULT_KOTA_OPTIONS as readonly string[]).includes(
              meta.kotaPelaporan
            )) && (
            <label className="block text-[11px] text-slate-600">
              Nama Kota Kustom
              <input
                type="text"
                aria-label="Nama kota kustom"
                value={meta.kotaPelaporan}
                onChange={(e) =>
                  onUpdateMeta((prev) => ({
                    ...prev,
                    kotaPelaporan: e.target.value,
                  }))
                }
                placeholder="Masukkan nama kota"
                className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-900 focus:border-[#144845] focus:outline-none"
              />
            </label>
          )}
          <div className="text-[11px] text-slate-500">
            Tampilan:{' '}
            <span className="font-medium text-slate-800">
              {meta.kotaPelaporan || OFFICIAL_KOTA},{' '}
              {meta.tanggalPelaporan || '[Tanggal Pelaporan]'}
            </span>
          </div>
        </div>

        {/* Column 3: Bendahara Pengeluaran atau BPP & Pilihan Orang */}
        <div className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              Bendahara Pengeluaran / BPP
            </span>
            <div
              className="inline-flex rounded-md bg-slate-100 p-0.5"
              role="group"
              aria-label="Pilih jabatan Bendahara atau BPP"
            >
              {(['Bendahara', 'BPP'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleChangeJabatanKanan(role)}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    activeJabatanKanan === role
                      ? 'bg-[#144845] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-end gap-1.5">
            <label className="flex-1 text-[11px] text-slate-600">
              Pilih {activeJabatanKanan === 'Bendahara' ? 'Bendahara Pengeluaran' : 'BPP'}
              <select
                aria-label="Pilih nama Bendahara atau BPP"
                value={activeStaff?.id || ''}
                onChange={(e) => handleSelectStaff(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
              >
                {filteredStaffOptions.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.nama || person.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={handleAddStaffPerson}
              title={`Tambah pilihan ${activeJabatanKanan}`}
              aria-label={`Tambah pilihan ${activeJabatanKanan}`}
              className="inline-flex h-[30px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
            {filteredStaffOptions.length > 1 && (
              <button
                type="button"
                onClick={handleRemoveActiveStaff}
                title={`Hapus pilihan ${activeStaff?.nama || activeJabatanKanan}`}
                aria-label={`Hapus pilihan ${activeStaff?.nama || activeJabatanKanan}`}
                className="inline-flex h-[30px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {activeStaff && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block text-[11px] text-slate-600">
                Nama {activeJabatanKanan}
                <input
                  type="text"
                  aria-label="Nama Bendahara atau BPP"
                  value={activeStaff.nama}
                  onChange={(e) => handleEditActiveStaff('nama', e.target.value)}
                  placeholder="Nama lengkap & gelar"
                  className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-900 focus:border-[#144845] focus:outline-none"
                />
              </label>
              <label className="block text-[11px] text-slate-600">
                NIP {activeJabatanKanan}
                <input
                  type="text"
                  aria-label="NIP Bendahara atau BPP"
                  value={activeStaff.nip}
                  onChange={(e) => handleEditActiveStaff('nip', e.target.value)}
                  placeholder="NIP"
                  className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1 font-mono text-xs text-slate-900 focus:border-[#144845] focus:outline-none"
                />
              </label>
            </div>
          )}
        </div>
      </div>
    </section>
  );

  const officialHeaderBlock = (title: string, is524113: boolean) => (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#144845]">
        {meta.kementerian || OFFICIAL_KEMENTERIAN}
      </p>
      <h2 className="mt-0.5 text-base font-bold text-slate-900">{title}</h2>
      <p className="mt-1 text-xs text-slate-600">
        Satuan Kerja :{' '}
        <span className="font-medium text-slate-900">
          {meta.satker || OFFICIAL_SATKER} (Kode Satker:{' '}
          <span className="font-mono">{meta.kodeSatker || OFFICIAL_KODE_SATKER}</span>)
        </span>
      </p>
      <p className="text-xs text-slate-600">
        Unit Kerja / Pengelola :{' '}
        <span className="font-medium text-slate-900">
          {meta.unitKerja || OFFICIAL_UNIT_KERJA}
        </span>
      </p>
      {is524113 && (
        <p className="text-xs text-slate-600">
          Kode Akun :{' '}
          <span className="font-mono font-semibold text-[#144845]">
            524113 - Belanja Perjalanan Dinas Dalam Kota
          </span>
        </p>
      )}
      <p className="text-xs text-slate-600">
        Periode Laporan :{' '}
        <span className="font-medium text-slate-900">
          {meta.periodeLaporan || '[Isi Bulan / Tahun]'}
        </span>
      </p>
    </div>
  );

  if (templateMode === '524113') {
    const summary524113 = calculateTranslok524113Summary(activeEntries);

    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          {officialHeaderBlock(
            'REKAPITULASI BIAYA PERJALANAN DINAS TRANSPORTASI LOKAL (AKUN 524113)',
            true
          )}

          <div
            className="no-print flex items-center gap-1 rounded-lg bg-slate-100 p-1"
            role="group"
            aria-label="Pilih template spreadsheet"
          >
            <button
              type="button"
              onClick={() => onTemplateModeChange('all')}
              className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap"
            >
              Template Perjadin Utama
            </button>
            <button
              type="button"
              onClick={() => onTemplateModeChange('524113')}
              className="rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-[#144845] shadow-xs whitespace-nowrap"
            >
              Template Translok 524113
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-300">
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-[#144845] text-white">
                {TRANSLOK_524113_HEADERS.map((header) => (
                  <th
                    key={header}
                    className="border border-slate-300/40 px-2 py-2 text-left font-semibold leading-tight"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: minRows }).map((_, idx) => {
                const entry = activeEntries[idx];
                if (!entry) {
                  return (
                    <tr key={`empty-524113-${idx}`} className="bg-white text-slate-400">
                      <td className="border border-slate-200 px-2 py-1.5 text-center font-mono">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-200 px-2 py-1.5" />
                      <td className="border border-slate-200 px-2 py-1.5" />
                      <td className="border border-slate-200 px-2 py-1.5" />
                      <td className="border border-slate-200 px-2 py-1.5" />
                      <td className="border border-slate-200 px-2 py-1.5" />
                      <td className="border border-slate-200 px-2 py-1.5" />
                      <td className="border border-slate-200 px-2 py-1.5" />
                      <td className="border border-slate-200 px-2 py-1.5" />
                      <td className="border border-slate-200 px-2 py-1.5" />
                      <td className="border border-slate-200 px-2 py-1.5" />
                      <td className="border border-slate-200 px-2 py-1.5" />
                      <td className="border border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">
                        0
                      </td>
                      <td className="border border-slate-200 px-2 py-1.5" />
                      <td className="border border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">
                        0
                      </td>
                      <td className="border border-slate-200 px-2 py-1.5" />
                    </tr>
                  );
                }

                const b = getEntryTranslokBreakdown(entry);
                const metode = entry.metodePembayaran || 'LS';
                return (
                  <tr key={entry.id} className="bg-white text-slate-800 hover:bg-slate-50">
                    <td className="border border-slate-200 px-2 py-1.5 text-center font-mono">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 text-center font-mono font-semibold text-slate-700 whitespace-nowrap">
                      {metode}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 font-mono font-semibold text-[#144845] whitespace-nowrap">
                      {entry.noSpm || '-'}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 font-mono text-slate-800 whitespace-nowrap">
                      {metode === 'UP' ? entry.noSpby || '-' : '-'}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 font-mono text-slate-800 whitespace-nowrap">
                      {metode === 'UP' ? entry.noKuitansi || '-' : '-'}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 font-medium text-slate-900">
                      {entry.namaPelaksana}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 font-mono tabular-nums">
                      {entry.nipNik || '-'}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5">
                      {formatJabatanGolongan(entry)}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5">
                      {formatSppdLabel(entry)}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5">
                      {entry.tujuan || '-'}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5">
                      {entry.uraianPenugasan || '-'}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 font-mono tabular-nums whitespace-nowrap">
                      {formatTanggalTugasLabel(entry)}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">
                      {b.lamaHari}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiahNumber(b.tarifTranslok)}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatRupiahNumber(b.totalTranslok)}
                    </td>
                    <td className="border border-slate-200 px-2 py-1.5 whitespace-nowrap">
                      {entry.statusBukti}
                    </td>
                  </tr>
                );
              })}

              {/* TOTAL KESELURUHAN AKUN 524113 */}
              <tr className="bg-slate-100 font-bold text-slate-900">
                <td className="border border-slate-300 px-2 py-2" colSpan={12}>
                  TOTAL KESELURUHAN AKUN 524113
                </td>
                <td className="border border-slate-300 px-2 py-2 text-right font-mono tabular-nums">
                  {summary524113.totalKaliHari}
                </td>
                <td className="border border-slate-300 px-2 py-2" />
                <td className="border border-slate-300 px-2 py-2 text-right font-mono tabular-nums text-[#144845] whitespace-nowrap">
                  {formatRupiahNumber(summary524113.totalRealisasi)}
                </td>
                <td className="border border-slate-300 px-2 py-2" />
              </tr>
            </tbody>
          </table>
        </div>

        {/* Ringkasan Akun 524113 */}
        <div className="mt-6 flex justify-end">
          <div className="w-full max-w-md rounded-lg border border-slate-300 bg-slate-50 p-4 text-xs">
            <div className="mb-2.5 font-bold tracking-wide text-slate-900">
              RINGKASAN REALISASI AKUN 524113
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-700">Jumlah Pelaksana / Penerima</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {summary524113.jumlahPelaksana} Orang
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-700">Total Hari / Kali Perjalanan</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {summary524113.totalKaliHari} Kali
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-300 pt-1.5 font-bold">
                <span className="text-slate-900">
                  Total Realisasi Translok 524113 (Rp)
                </span>
                <span className="font-mono tabular-nums text-[#144845]">
                  {formatRupiahNumber(summary524113.totalRealisasi)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {signatoryControlPanel}
        <SignatureBlock meta={meta} />
      </div>
    );
  }

  const summary = calculateSummary(activeEntries, meta.danaCair);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        {officialHeaderBlock(
          'REKAPITULASI BIAYA PERJALANAN DINAS (PERJADIN)',
          false
        )}

        <div
          className="no-print flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          role="group"
          aria-label="Pilih template spreadsheet"
        >
          <button
            type="button"
            onClick={() => onTemplateModeChange('all')}
            className="rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-[#144845] shadow-xs whitespace-nowrap"
          >
            Template Perjadin Utama
          </button>
          <button
            type="button"
            onClick={() => onTemplateModeChange('524113')}
            className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap"
          >
            Template Translok 524113
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-300">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-[#144845] text-white">
              {TEMPLATE_HEADERS.map((header) => (
                <th
                  key={header}
                  className="border border-slate-300/40 px-1.5 py-2 text-left font-semibold leading-tight"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: minRows }).map((_, idx) => {
              const entry = activeEntries[idx];
              if (!entry) {
                return (
                  <tr key={`empty-${idx}`} className="bg-white text-slate-400">
                    <td className="border border-slate-200 px-1.5 py-1.5 text-center font-mono">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5 text-right font-mono tabular-nums">
                      0
                    </td>
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                    <td className="border border-slate-200 px-1.5 py-1.5 text-right font-mono tabular-nums">
                      0
                    </td>
                    <td className="border border-slate-200 px-1.5 py-1.5" />
                  </tr>
                );
              }

              const totals = calculateEntryTotals(entry);
              const metode = entry.metodePembayaran || 'LS';
              return (
                <tr key={entry.id} className="bg-white text-slate-800 hover:bg-slate-50">
                  <td className="border border-slate-200 px-1.5 py-1.5 text-center font-mono">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 text-center font-mono font-semibold text-slate-700 whitespace-nowrap">
                    {metode}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 font-mono font-semibold text-[#144845] whitespace-nowrap">
                    {entry.noSpm || '-'}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 font-mono text-slate-800 whitespace-nowrap">
                    {metode === 'UP' ? entry.noSpby || '-' : '-'}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 font-mono text-slate-800 whitespace-nowrap">
                    {metode === 'UP' ? entry.noKuitansi || '-' : '-'}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 font-medium text-slate-900">
                    {entry.namaPelaksana}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 font-mono tabular-nums">
                    {entry.nipNik || '-'}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5">
                    {formatJabatanGolongan(entry)}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5">
                    {formatSppdLabel(entry)}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5">
                    {entry.tujuan}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5">
                    {entry.uraianPenugasan}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 font-mono tabular-nums whitespace-nowrap">
                    {entry.tanggalMulai || '-'}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 font-mono tabular-nums whitespace-nowrap">
                    {entry.tanggalSelesai || '-'}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 text-right font-mono tabular-nums">
                    {totals.lamaHari}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiahNumber(totals.uangHarianTotal)}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiahNumber(totals.transportasiTotal)}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiahNumber(totals.hotelTotal)}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiahNumber(totals.biayaLainnyaTotal)}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                    {formatRupiahNumber(totals.totalBiaya)}
                  </td>
                  <td className="border border-slate-200 px-1.5 py-1.5 whitespace-nowrap">
                    {entry.statusBukti}
                  </td>
                </tr>
              );
            })}

            {/* TOTAL KESELURUHAN */}
            <tr className="bg-slate-100 font-bold text-slate-900">
              <td className="border border-slate-300 px-1.5 py-2" colSpan={13}>
                TOTAL KESELURUHAN
              </td>
              <td className="border border-slate-300 px-1.5 py-2 text-right font-mono tabular-nums">
                {summary.totalHari}
              </td>
              <td className="border border-slate-300 px-1.5 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                {formatRupiahNumber(summary.totalUangHarian)}
              </td>
              <td className="border border-slate-300 px-1.5 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                {formatRupiahNumber(summary.totalTransportasi)}
              </td>
              <td className="border border-slate-300 px-1.5 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                {formatRupiahNumber(summary.totalHotel)}
              </td>
              <td className="border border-slate-300 px-1.5 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                {formatRupiahNumber(summary.totalBiayaLainnya)}
              </td>
              <td className="border border-slate-300 px-1.5 py-2 text-right font-mono tabular-nums text-[#144845] whitespace-nowrap">
                {formatRupiahNumber(summary.totalRealisasi)}
              </td>
              <td className="border border-slate-300 px-1.5 py-2" />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Ringkasan Realisasi Akun 524111 */}
      <div className="mt-6 flex justify-end">
        <div className="w-full max-w-md rounded-lg border border-slate-300 bg-slate-50 p-4 text-xs">
          <div className="mb-2.5 font-bold tracking-wide text-slate-900">
            RINGKASAN REALISASI AKUN 524111
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-700">Jumlah Pelaksana / Penerima</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {summary.jumlahPelaksana} Orang
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-700">Total Hari Perjalanan</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {summary.totalHari} Hari
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-300 pt-1.5 font-bold">
              <span className="text-slate-900">
                Total Realisasi Akun 524111 (Rp)
              </span>
              <span className="font-mono tabular-nums text-[#144845]">
                {formatRupiahNumber(summary.totalRealisasi)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {signatoryControlPanel}
      <SignatureBlock meta={meta} />
    </div>
  );
}
