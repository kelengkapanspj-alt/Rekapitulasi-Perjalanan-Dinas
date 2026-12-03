import { useEffect, useState } from 'react';
import { Check, MapPin, Plus, Trash2, X } from 'lucide-react';
import type {
  MetodePembayaran,
  PerjadinEntry,
  StatusBukti,
} from '../types/perjadin';
import {
  calculateDurationDays,
  createEmptyTranslokEntry,
  formatCurrencyRp,
  getEntryTranslokBreakdown,
} from '../utils/perjadinLogic';

interface Translok524113ModalProps {
  isOpen: boolean;
  editingEntry: PerjadinEntry | null;
  referenceSpm?: string;
  onSaveEntries: (entries: PerjadinEntry[], isEditingSingle: boolean) => void;
  onClose: () => void;
}

interface TranslokPelaksanaRow {
  id: string;
  namaPelaksana: string;
  noKuitansi: string;
  nipNik: string;
  jabatan: string;
  pangkatGolongan: string;
  lamaHari: number;
  tarifTranslok: number;
  statusBukti: StatusBukti;
  catatan: string;
}

const SBM_TRANSLOK_PRESETS = [110000, 150000, 170000, 200000] as const;

const STATUS_OPTIONS: StatusBukti[] = [
  'Lengkap / Lunas',
  'Menunggu Kwitansi',
  'Dalam Proses Verifikasi',
  'Belum Lengkap',
];

function toPelaksanaRow(entry: PerjadinEntry): TranslokPelaksanaRow {
  const b = getEntryTranslokBreakdown(entry);
  return {
    id: entry.id,
    namaPelaksana: entry.namaPelaksana,
    noKuitansi: entry.noKuitansi || '',
    nipNik: entry.nipNik,
    jabatan: entry.jabatan,
    pangkatGolongan: entry.pangkatGolongan,
    lamaHari: b.lamaHari,
    tarifTranslok: b.tarifTranslok || 150000,
    statusBukti: entry.statusBukti,
    catatan: entry.catatan,
  };
}

export function Translok524113Modal({
  isOpen,
  editingEntry,
  referenceSpm,
  onSaveEntries,
  onClose,
}: Translok524113ModalProps) {
  const [metodePembayaran, setMetodePembayaran] = useState<MetodePembayaran>('LS');
  const [noSpm, setNoSpm] = useState('03051T');
  const [noSpby, setNoSpby] = useState('');
  const [noSuratTugas, setNoSuratTugas] = useState('');
  const [tglSuratTugas, setTglSuratTugas] = useState('');
  const [tujuan, setTujuan] = useState('');
  const [uraianPenugasan, setUraianPenugasan] = useState('');
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [tanggalSelesai, setTanggalSelesai] = useState('');
  const [defaultTarif, setDefaultTarif] = useState(150000);
  const [rows, setRows] = useState<TranslokPelaksanaRow[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);

    if (editingEntry) {
      const b = getEntryTranslokBreakdown(editingEntry);
      setMetodePembayaran(editingEntry.metodePembayaran || 'LS');
      setNoSpm(editingEntry.noSpm || '');
      setNoSpby(editingEntry.noSpby || '');
      setNoSuratTugas(editingEntry.noSuratTugas || '');
      setTglSuratTugas(editingEntry.tglSuratTugas || '');
      setTujuan(editingEntry.tujuan || '');
      setUraianPenugasan(editingEntry.uraianPenugasan || '');
      setTanggalMulai(editingEntry.tanggalMulai || '');
      setTanggalSelesai(editingEntry.tanggalSelesai || '');
      setDefaultTarif(b.tarifTranslok || 150000);
      setRows([toPelaksanaRow(editingEntry)]);
    } else {
      const base = createEmptyTranslokEntry({
        noSpm: referenceSpm || '03051T',
      });
      setMetodePembayaran('LS');
      setNoSpm(base.noSpm);
      setNoSpby('');
      setNoSuratTugas('');
      setTglSuratTugas('');
      setTujuan('');
      setUraianPenugasan('');
      setTanggalMulai('');
      setTanggalSelesai('');
      setDefaultTarif(150000);
      setRows([toPelaksanaRow(base)]);
    }
  }, [isOpen, editingEntry, referenceSpm]);

  if (!isOpen) return null;

  const syncDatesToRows = (start: string, end: string) => {
    const days = calculateDurationDays(start, end);
    if (days > 0) {
      setRows((prev) => prev.map((r) => ({ ...r, lamaHari: days })));
    }
  };

  const applyPresetTarif = (tarif: number) => {
    setDefaultTarif(tarif);
    setRows((prev) => prev.map((r) => ({ ...r, tarifTranslok: tarif })));
  };

  const handleAddRow = () => {
    const computedDays = calculateDurationDays(tanggalMulai, tanggalSelesai);
    const defaultDays = computedDays > 0 ? computedDays : rows[0]?.lamaHari || 1;
    setRows((prev) => [
      ...prev,
      {
        id: `translok_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        namaPelaksana: '',
        noKuitansi: '',
        nipNik: '',
        jabatan: '',
        pangkatGolongan: '',
        lamaHari: defaultDays,
        tarifTranslok: defaultTarif,
        statusBukti: 'Lengkap / Lunas',
        catatan: '',
      },
    ]);
  };

  const handleRemoveRow = (idx: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateRow = (idx: number, patch: Partial<TranslokPelaksanaRow>) => {
    setRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
    setErrorMsg(null);
  };

  const totalNominalBatch = rows.reduce(
    (sum, r) =>
      sum + Math.max(0, r.lamaHari) * Math.max(0, r.tarifTranslok),
    0
  );

  const handleSubmit = () => {
    if (metodePembayaran === 'UP') {
      if (!noSpby.trim()) {
        setErrorMsg('No. SPBy wajib diisi untuk pembayaran UP.');
        return;
      }
    } else {
      if (!noSpm.trim()) {
        setErrorMsg('No. SPM wajib diisi.');
        return;
      }
    }
    if (!tujuan.trim()) {
      setErrorMsg('Lokasi / Instansi Tujuan wajib diisi.');
      return;
    }
    if (!uraianPenugasan.trim()) {
      setErrorMsg('Uraian Kegiatan wajib diisi.');
      return;
    }
    if (tanggalMulai && tanggalSelesai && tanggalSelesai < tanggalMulai) {
      setErrorMsg('Tanggal selesai tidak boleh sebelum tanggal mulai.');
      return;
    }
    const emptyNameIdx = rows.findIndex((r) => !r.namaPelaksana.trim());
    if (emptyNameIdx !== -1) {
      setErrorMsg(
        `Nama Pelaksana pada baris ke-${emptyNameIdx + 1} wajib diisi.`
      );
      return;
    }
    if (metodePembayaran === 'UP') {
      const emptyKwtIdx = rows.findIndex((r) => !r.noKuitansi.trim());
      if (emptyKwtIdx !== -1) {
        setErrorMsg(
          `No. Kuitansi pada baris ke-${emptyKwtIdx + 1} wajib diisi untuk pembayaran UP.`
        );
        return;
      }
    }

    const built: PerjadinEntry[] = rows.map((r) => {
      const totalTranslok =
        Math.max(0, Number(r.lamaHari) || 0) *
        Math.max(0, Number(r.tarifTranslok) || 0);
      return createEmptyTranslokEntry({
        ...(editingEntry ? editingEntry : {}),
        id: r.id,
        rekapMassalTranslok: rows.length > 1 || true,
        metodePembayaran,
        noSpm: noSpm.trim(),
        noSpby: metodePembayaran === 'UP' ? noSpby.trim() : '',
        noKuitansi: metodePembayaran === 'UP' ? r.noKuitansi.trim() : '',
        kodeAkun: '524113',
        noSuratTugas: noSuratTugas.trim(),
        tglSuratTugas: tglSuratTugas.trim(),
        tujuan: tujuan.trim(),
        uraianPenugasan: uraianPenugasan.trim(),
        tanggalMulai,
        tanggalSelesai,
        namaPelaksana: r.namaPelaksana.trim(),
        nipNik: r.nipNik.trim(),
        jabatan: r.jabatan.trim(),
        pangkatGolongan: r.pangkatGolongan.trim(),
        lamaHari: Math.max(1, Number(r.lamaHari) || 1),
        tarifTranslok: Math.max(0, Number(r.tarifTranslok) || 0),
        translok: totalTranslok,
        tarifUangHarian: 0,
        uangRepresentasi: 0,
        jumlahMalam: 0,
        tarifHotelPerMalam: 0,
        biayaHotelManual: null,
        tiketBerangkat: 0,
        tiketPulang: 0,
        taksiAsal: 0,
        taksiTujuan: 0,
        dpr: 0,
        statusBukti: r.statusBukti,
        catatan: r.catatan.trim(),
        updatedAt: new Date().toISOString(),
      });
    });

    onSaveEntries(built, Boolean(editingEntry));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="translok-modal-title"
    >
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl">
        {/* Deep Forest Teal Header */}
        <div className="flex items-center justify-between bg-[#144845] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <MapPin className="h-5 w-5" />
            <div>
              <h2
                id="translok-modal-title"
                className="text-lg font-semibold tracking-tight"
              >
                Perjalanan Dinas Transportasi Lokal (Akun 524113)
              </h2>
              <p className="text-xs text-white/75">
                Belanja Perjalanan Dinas Dalam Kota — input tunggal maupun daftar nominatif massal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form transportasi lokal 524113"
            className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
              {errorMsg}
            </div>
          )}

          {/* Shared Assignment Header */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold tracking-wide text-[#144845] uppercase">
                Data SPM &amp; Surat Tugas (Akun 524113)
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-500">Preset SBM Translok:</span>
                {SBM_TRANSLOK_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyPresetTarif(preset)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-mono font-medium transition-colors ${
                      defaultTarif === preset
                        ? 'border-[#144845] bg-[#144845] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {formatCurrencyRp(preset)}
                  </button>
                ))}
              </div>
            </div>

            {/* Payment Method & Document Numbers */}
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 md:grid-cols-12">
              <div className="md:col-span-4">
                <span className="mb-1.5 block text-xs font-medium text-slate-600">
                  Metode Pembayaran
                </span>
                <div
                  className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-1"
                  role="group"
                  aria-label="Pilih metode pembayaran translok"
                >
                  {([
                    { id: 'LS', label: 'LS (SPM)' },
                    { id: 'UP', label: 'UP (Uang Persediaan)' },
                  ] as const).map((m) => {
                    const selected = metodePembayaran === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setMetodePembayaran(m.id);
                          setErrorMsg(null);
                          if (
                            m.id === 'UP' &&
                            !editingEntry &&
                            noSpm === (referenceSpm || '03051T')
                          ) {
                            setNoSpm('');
                          } else if (
                            m.id === 'LS' &&
                            !editingEntry &&
                            !noSpm.trim()
                          ) {
                            setNoSpm(referenceSpm || '03051T');
                          }
                        }}
                        className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-[#144845] text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {metodePembayaran === 'UP' ? (
                <>
                  <label className="block md:col-span-4">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      No. SPBy <span className="text-red-600">*</span>
                    </span>
                    <input
                      type="text"
                      value={noSpby}
                      onChange={(e) => {
                        setNoSpby(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="015/SPBy/XII/2026"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono font-semibold text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block md:col-span-2">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      No. SPM (Opsional)
                    </span>
                    <input
                      type="text"
                      value={noSpm}
                      onChange={(e) => {
                        setNoSpm(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="SPM GUP"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block md:col-span-2">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Kode Akun
                    </span>
                    <input
                      type="text"
                      value="524113"
                      readOnly
                      className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-mono font-semibold text-[#144845]"
                    />
                  </label>
                </>
              ) : (
                <>
                  <label className="block md:col-span-4">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      No. SPM <span className="text-red-600">*</span>
                    </span>
                    <input
                      type="text"
                      value={noSpm}
                      onChange={(e) => {
                        setNoSpm(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="03051T"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono font-semibold text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block md:col-span-4">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Kode Akun
                    </span>
                    <input
                      type="text"
                      value="524113"
                      readOnly
                      className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-mono font-semibold text-[#144845]"
                    />
                  </label>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <label className="block md:col-span-8">
                <span className="mb-1.5 block text-xs font-medium text-slate-600">
                  No. Surat Tugas
                </span>
                <input
                  type="text"
                  value={noSuratTugas}
                  onChange={(e) => setNoSuratTugas(e.target.value)}
                  placeholder="094/145/ST/2026"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </label>

              <label className="block md:col-span-4">
                <span className="mb-1.5 block text-xs font-medium text-slate-600">
                  Tgl. Surat Tugas
                </span>
                <input
                  type="text"
                  value={tglSuratTugas}
                  onChange={(e) => setTglSuratTugas(e.target.value)}
                  placeholder="02 Des 2026"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </label>

              <label className="block md:col-span-4">
                <span className="mb-1.5 block text-xs font-medium text-slate-600">
                  Lokasi / Instansi Tujuan <span className="text-red-600">*</span>
                </span>
                <input
                  type="text"
                  value={tujuan}
                  onChange={(e) => {
                    setTujuan(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Kemenkeu (Dalam Kota)"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </label>

              <label className="block md:col-span-4">
                <span className="mb-1.5 block text-xs font-medium text-slate-600">
                  Uraian Kegiatan <span className="text-red-600">*</span>
                </span>
                <input
                  type="text"
                  value={uraianPenugasan}
                  onChange={(e) => {
                    setUraianPenugasan(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Koordinasi Penyusunan Anggaran"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="mb-1.5 block text-xs font-medium text-slate-600">
                  Tanggal Mulai
                </span>
                <input
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => {
                    setTanggalMulai(e.target.value);
                    syncDatesToRows(e.target.value, tanggalSelesai);
                  }}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-mono text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="mb-1.5 block text-xs font-medium text-slate-600">
                  Tanggal Selesai
                </span>
                <input
                  type="date"
                  value={tanggalSelesai}
                  onChange={(e) => {
                    setTanggalSelesai(e.target.value);
                    syncDatesToRows(tanggalMulai, e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-mono text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </label>
            </div>
          </div>

          {/* Pelaksana Daftar Nominatif Table */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold tracking-wide text-[#144845] uppercase">
                Daftar Pelaksana Transportasi Lokal ({rows.length} Orang)
              </h3>
              {!editingEntry && (
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#144845] transition-colors hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Pelaksana
                </button>
              )}
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr className="border-b border-slate-200">
                    <th className="px-2 py-2.5 font-semibold">No</th>
                    <th className="px-1.5 py-2.5 font-semibold">
                      Nama Pelaksana <span className="text-red-600">*</span>
                    </th>
                    {metodePembayaran === 'UP' && (
                      <th className="px-1.5 py-2.5 font-semibold whitespace-nowrap">
                        No. Kuitansi <span className="text-red-600">*</span>
                      </th>
                    )}
                    <th className="px-1.5 py-2.5 font-semibold">NIP / NIK</th>
                    <th className="px-1.5 py-2.5 font-semibold">Jabatan</th>
                    <th className="px-1.5 py-2.5 font-semibold">Gol</th>
                    <th className="px-1.5 py-2.5 text-right font-semibold whitespace-nowrap">
                      Hari/Kali
                    </th>
                    <th className="px-1.5 py-2.5 text-right font-semibold whitespace-nowrap">
                      Tarif (Rp)
                    </th>
                    <th className="px-2 py-2.5 text-right font-semibold whitespace-nowrap">
                      Total (Rp)
                    </th>
                    <th className="px-1.5 py-2.5 font-semibold">Status Bukti</th>
                    {!editingEntry && rows.length > 1 && (
                      <th className="px-2 py-2.5 text-right font-semibold">
                        Hapus
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {rows.map((row, idx) => {
                    const rowTotal =
                      Math.max(0, row.lamaHari) * Math.max(0, row.tarifTranslok);
                    return (
                      <tr key={row.id}>
                        <td className="px-2 py-2 font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-1.5 py-2 min-w-[125px]">
                          <input
                            type="text"
                            aria-label={`Nama pelaksana baris ${idx + 1}`}
                            value={row.namaPelaksana}
                            onChange={(e) =>
                              updateRow(idx, { namaPelaksana: e.target.value })
                            }
                            placeholder="Nama lengkap"
                            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs text-slate-900 focus:border-[#144845] focus:outline-none"
                          />
                        </td>
                        {metodePembayaran === 'UP' && (
                          <td className="px-1.5 py-2 min-w-[148px]">
                            <input
                              type="text"
                              aria-label={`No Kuitansi baris ${idx + 1}`}
                              value={row.noKuitansi}
                              onChange={(e) =>
                                updateRow(idx, { noKuitansi: e.target.value })
                              }
                              placeholder="KWT-001/XII/2026"
                              className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs font-mono font-semibold text-slate-900 focus:border-[#144845] focus:outline-none"
                            />
                          </td>
                        )}
                        <td className="px-1.5 py-2 min-w-[120px]">
                          <input
                            type="text"
                            aria-label={`NIP baris ${idx + 1}`}
                            value={row.nipNik}
                            onChange={(e) =>
                              updateRow(idx, { nipNik: e.target.value })
                            }
                            placeholder="NIP / NIK"
                            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs font-mono text-slate-900 focus:border-[#144845] focus:outline-none"
                          />
                        </td>
                        <td className="px-1.5 py-2 min-w-[100px]">
                          <input
                            type="text"
                            aria-label={`Jabatan baris ${idx + 1}`}
                            value={row.jabatan}
                            onChange={(e) =>
                              updateRow(idx, { jabatan: e.target.value })
                            }
                            placeholder="Jabatan"
                            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs text-slate-900 focus:border-[#144845] focus:outline-none"
                          />
                        </td>
                        <td className="px-1.5 py-2 min-w-[54px]">
                          <input
                            type="text"
                            aria-label={`Golongan baris ${idx + 1}`}
                            value={row.pangkatGolongan}
                            onChange={(e) =>
                              updateRow(idx, { pangkatGolongan: e.target.value })
                            }
                            placeholder="III.b"
                            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs text-slate-900 focus:border-[#144845] focus:outline-none"
                          />
                        </td>
                        <td className="px-1.5 py-2 min-w-[60px]">
                          <input
                            type="number"
                            min={1}
                            aria-label={`Jumlah hari baris ${idx + 1}`}
                            value={row.lamaHari}
                            onChange={(e) =>
                              updateRow(idx, {
                                lamaHari: Math.max(
                                  1,
                                  Number(e.target.value) || 1
                                ),
                              })
                            }
                            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-right text-xs font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none"
                          />
                        </td>
                        <td className="px-1.5 py-2 min-w-[102px]">
                          <input
                            type="number"
                            min={0}
                            step={10000}
                            aria-label={`Tarif translok baris ${idx + 1}`}
                            value={row.tarifTranslok}
                            onChange={(e) =>
                              updateRow(idx, {
                                tarifTranslok: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                            className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-right text-xs font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-2 text-right font-mono font-bold tabular-nums text-[#144845] whitespace-nowrap">
                          {formatCurrencyRp(rowTotal)}
                        </td>
                        <td className="px-1.5 py-2 min-w-[135px]">
                          <select
                            aria-label={`Status bukti baris ${idx + 1}`}
                            value={row.statusBukti}
                            onChange={(e) =>
                              updateRow(idx, {
                                statusBukti: e.target.value as StatusBukti,
                              })
                            }
                            className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-[#144845] focus:outline-none"
                          >
                            {STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        {!editingEntry && rows.length > 1 && (
                          <td className="px-2 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(idx)}
                              aria-label={`Hapus baris ${idx + 1}`}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-white px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Tutup
          </button>

          <div className="flex items-center gap-4">
            <span className="text-xs font-medium text-slate-600 tabular-nums">
              Total Akun 524113:{' '}
              <strong className="font-mono text-sm text-[#144845]">
                {formatCurrencyRp(totalNominalBatch)}
              </strong>
            </span>
            <button
              type="button"
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 rounded-lg bg-[#144845] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0f3835]"
            >
              <Check className="h-4 w-4" />
              {editingEntry
                ? 'Simpan Perubahan'
                : `Simpan ${rows.length > 1 ? `${rows.length} Pelaksana` : 'Data Translok'}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
