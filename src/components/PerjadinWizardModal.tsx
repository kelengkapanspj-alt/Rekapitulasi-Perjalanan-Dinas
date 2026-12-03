import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Plane,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  MetodePembayaran,
  ModaTransportasi,
  PerjadinEntry,
  StatusBukti,
} from '../types/perjadin';
import {
  calculateDurationDays,
  calculateEntryTotals,
  copySharedAssignmentFields,
  createEmptyEntry,
  formatCurrencyRp,
  validateStep1,
} from '../utils/perjadinLogic';

interface PerjadinWizardModalProps {
  isOpen: boolean;
  editingEntry: PerjadinEntry | null;
  referenceEntry?: PerjadinEntry | null;
  onSaveEntries: (entries: PerjadinEntry[], isEditingSingle: boolean) => void;
  onClose: () => void;
}

const STEPS = [
  { id: 1, label: '1. Data Umum' },
  { id: 2, label: '2. Uang Harian' },
  { id: 3, label: '3. Hotel' },
  { id: 4, label: '4. Berangkat' },
  { id: 5, label: '5. Pulang' },
  { id: 6, label: '6. DPR, Translok, & Total' },
] as const;

const MODA_OPTIONS: ModaTransportasi[] = [
  'Pesawat Udara',
  'Kereta Api',
  'Kendaraan Dinas',
  'Travel / Bus',
  'Kapal Laut',
  'Lainnya',
];

const STATUS_OPTIONS: StatusBukti[] = [
  'Lengkap / Lunas',
  'Menunggu Kwitansi',
  'Dalam Proses Verifikasi',
  'Belum Lengkap',
];

export function PerjadinWizardModal({
  isOpen,
  editingEntry,
  referenceEntry,
  onSaveEntries,
  onClose,
}: PerjadinWizardModalProps) {
  const [step, setStep] = useState<number>(1);
  const [pelaksanaList, setPelaksanaList] = useState<PerjadinEntry[]>([
    createEmptyEntry(),
  ]);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setErrors({});
    setCopyFeedback(null);
    setActiveIndex(0);

    if (editingEntry) {
      setPelaksanaList([
        {
          ...editingEntry,
          metodePembayaran: editingEntry.metodePembayaran || 'LS',
          noSpby: editingEntry.noSpby || '',
          noKuitansi: editingEntry.noKuitansi || '',
        },
      ]);
    } else {
      setPelaksanaList([
        createEmptyEntry({
          metodePembayaran: referenceEntry?.metodePembayaran || 'LS',
          noSpm: referenceEntry?.noSpm || '03050T',
          noSpby: referenceEntry?.noSpby || '',
          kodeAkun: referenceEntry?.kodeAkun || '524111',
        }),
      ]);
    }
  }, [isOpen, editingEntry, referenceEntry]);

  if (!isOpen) return null;

  const activeEntry = pelaksanaList[activeIndex] || pelaksanaList[0];
  const totals = calculateEntryTotals(activeEntry);

  const updateActive = (patch: Partial<PerjadinEntry>) => {
    setPelaksanaList((prev) =>
      prev.map((item, idx) => {
        if (idx !== activeIndex) return item;
        const next: PerjadinEntry = {
          ...item,
          ...patch,
          updatedAt: new Date().toISOString(),
        };

        // Auto-sync lamaHari and jumlahMalam when dates change
        if (
          patch.tanggalMulai !== undefined ||
          patch.tanggalSelesai !== undefined
        ) {
          const days = calculateDurationDays(
            next.tanggalMulai,
            next.tanggalSelesai
          );
          if (days > 0) {
            next.lamaHari = days;
            next.jumlahMalam = Math.max(0, days - 1);
          }
        }
        return next;
      })
    );
    // Clear touched field errors
    const patchKeys = Object.keys(patch);
    if (patchKeys.length > 0) {
      setErrors((prev) => {
        const nextErr = { ...prev };
        for (const k of patchKeys) {
          delete nextErr[k];
        }
        if (patch.metodePembayaran !== undefined) {
          delete nextErr.noSpm;
          delete nextErr.noSpby;
          delete nextErr.noKuitansi;
        }
        return nextErr;
      });
    }
  };

  const handleToggleMassal = (checked: boolean) => {
    setPelaksanaList((prev) =>
      prev.map((item) => {
        if (checked) {
          const days = item.lamaHari > 0 ? item.lamaHari : 1;
          const tarif = item.tarifTranslok && item.tarifTranslok > 0 ? item.tarifTranslok : 150000;
          return {
            ...item,
            rekapMassalTranslok: true,
            kodeAkun: '524113',
            tarifUangHarian: 0,
            tarifHotelPerMalam: 0,
            jumlahMalam: 0,
            tarifTranslok: tarif,
            translok: item.translok > 0 ? item.translok : days * tarif,
          };
        }
        return { ...item, rekapMassalTranslok: false };
      })
    );
  };

  const handleAddPelaksana = () => {
    const first = pelaksanaList[0];
    const newEntry = createEmptyEntry({
      rekapMassalTranslok: first.rekapMassalTranslok,
      metodePembayaran: first.metodePembayaran,
      noSpm: first.noSpm,
      noSpby: first.noSpby,
      noKuitansi: '',
      kodeAkun: first.kodeAkun,
      noSuratTugas: first.noSuratTugas,
      tglSuratTugas: first.tglSuratTugas,
      uraianPenugasan: first.uraianPenugasan,
      asal: first.asal,
      tujuan: first.tujuan,
      tanggalMulai: first.tanggalMulai,
      tanggalSelesai: first.tanggalSelesai,
      lamaHari: first.lamaHari,
      tarifUangHarian: first.tarifUangHarian,
      jumlahMalam: first.jumlahMalam,
      tarifHotelPerMalam: first.tarifHotelPerMalam,
      modaBerangkat: first.modaBerangkat,
      ruteBerangkat: first.ruteBerangkat,
      modaPulang: first.modaPulang,
      rutePulang: first.rutePulang,
    });
    setPelaksanaList((prev) => [...prev, newEntry]);
    setActiveIndex(pelaksanaList.length);
    setStep(1);
    setErrors({});
  };

  const handleRemovePelaksana = (idx: number) => {
    if (pelaksanaList.length <= 1) return;
    setPelaksanaList((prev) => prev.filter((_, i) => i !== idx));
    setActiveIndex((prevIdx) =>
      prevIdx >= idx ? Math.max(0, prevIdx - 1) : prevIdx
    );
  };

  const handleSalinData = () => {
    const source =
      activeIndex > 0 ? pelaksanaList[0] : referenceEntry || pelaksanaList[0];
    if (!source) return;
    const copied = copySharedAssignmentFields(source, activeEntry);
    updateActive(copied);
    setCopyFeedback('Data penugasan & rute berhasil disalin.');
    setTimeout(() => setCopyFeedback(null), 2500);
  };

  const handleNext = () => {
    if (step === 1) {
      const step1Errors = validateStep1(activeEntry);
      if (Object.keys(step1Errors).length > 0) {
        setErrors(step1Errors);
        return;
      }
    }
    setStep((s) => Math.min(6, s + 1));
  };

  const handleSave = () => {
    for (let i = 0; i < pelaksanaList.length; i++) {
      const errs = validateStep1(pelaksanaList[i]);
      if (Object.keys(errs).length > 0) {
        setActiveIndex(i);
        setStep(1);
        setErrors(errs);
        return;
      }
    }
    onSaveEntries(pelaksanaList, Boolean(editingEntry));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wizard-modal-title"
    >
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl">
        {/* Deep Forest Teal Header */}
        <div className="flex items-center justify-between bg-[#144845] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <Plane className="h-5 w-5" />
            <h2 id="wizard-modal-title" className="text-lg font-semibold tracking-tight">
              Perjalanan Dinas Dalam Negeri
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form perjalanan dinas"
            className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Pelaksana Section */}
        <div className="border-b border-slate-200 bg-white px-6 py-3.5">
          <div className="mb-2 text-xs font-semibold text-slate-700">
            Pelaksana
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pelaksanaList.map((p, idx) => (
              <div
                key={p.id}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  idx === activeIndex
                    ? 'border-[#144845] bg-[#144845]/10 text-[#144845]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveIndex(idx);
                    setErrors({});
                  }}
                  className="whitespace-nowrap"
                >
                  {idx + 1}. {p.namaPelaksana.trim() || `Pelaksana ${idx + 1}`}
                </button>
                {pelaksanaList.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemovePelaksana(idx)}
                    aria-label={`Hapus pelaksana ${idx + 1}`}
                    className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}

            {!editingEntry && (
              <button
                type="button"
                onClick={handleAddPelaksana}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#144845] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Tambah Pelaksana
              </button>
            )}
          </div>
        </div>

        {/* 6-Step Tabs + Salin Data */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {STEPS.map((s) => {
              const active = step === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStep(s.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#144845] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {copyFeedback && (
              <span className="text-xs font-medium text-emerald-700">
                {copyFeedback}
              </span>
            )}
            <button
              type="button"
              onClick={handleSalinData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Copy className="h-3.5 w-3.5 text-slate-500" />
              Salin Data
            </button>
          </div>
        </div>

        {/* Scrollable Step Body */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            {step === 1 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-bold tracking-wide text-[#144845] uppercase">
                    Data Umum &amp; Penugasan
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    Pelaksana {activeIndex + 1} dari {pelaksanaList.length}
                  </span>
                </div>

                {/* Toggle Rekap Massal Transportasi Lokal */}
                <label className="inline-flex cursor-pointer items-center gap-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={activeEntry.rekapMassalTranslok}
                    onClick={() =>
                      handleToggleMassal(!activeEntry.rekapMassalTranslok)
                    }
                    className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                      activeEntry.rekapMassalTranslok
                        ? 'bg-[#144845]'
                        : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
                        activeEntry.rekapMassalTranslok
                          ? 'translate-x-4.5'
                          : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                  <span className="text-sm font-semibold text-slate-800">
                    Rekap Massal Transportasi Lokal — beberapa pelaksana
                  </span>
                </label>

                {/* Row 1A: Metode Pembayaran & Dokumen Pembayaran (LS vs UP) */}
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-12">
                  <div className="md:col-span-4">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Metode Pembayaran
                    </span>
                    <div
                      className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-1"
                      role="group"
                      aria-label="Pilih metode pembayaran"
                    >
                      {([
                        { id: 'LS', label: 'LS (SPM)' },
                        { id: 'UP', label: 'UP (Uang Persediaan)' },
                      ] as const).map((m) => {
                        const selected =
                          (activeEntry.metodePembayaran || 'LS') === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              const nextNoSpm =
                                m.id === 'UP' &&
                                !editingEntry &&
                                activeEntry.noSpm === '03050T'
                                  ? ''
                                  : m.id === 'LS' &&
                                    !editingEntry &&
                                    !activeEntry.noSpm.trim()
                                  ? '03050T'
                                  : activeEntry.noSpm;
                              updateActive({
                                metodePembayaran: m.id as MetodePembayaran,
                                noSpm: nextNoSpm,
                              });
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

                  {(activeEntry.metodePembayaran || 'LS') === 'UP' ? (
                    <>
                      <label className="block md:col-span-3">
                        <span className="mb-1.5 block text-xs font-medium text-slate-600">
                          No. SPBy <span className="text-red-600">*</span>
                        </span>
                        <input
                          type="text"
                          value={activeEntry.noSpby}
                          onChange={(e) =>
                            updateActive({ noSpby: e.target.value })
                          }
                          placeholder="015/SPBy/XII/2026"
                          className={`w-full rounded-lg border bg-white px-3.5 py-2 text-sm font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 ${
                            errors.noSpby
                              ? 'border-red-400 focus:ring-red-200'
                              : 'border-slate-200 focus:border-[#144845] focus:ring-[#144845]/15'
                          }`}
                        />
                        {errors.noSpby && (
                          <span className="mt-1 block text-xs text-red-600">
                            {errors.noSpby}
                          </span>
                        )}
                      </label>

                      <label className="block md:col-span-3">
                        <span className="mb-1.5 block text-xs font-medium text-slate-600">
                          No. Kuitansi <span className="text-red-600">*</span>
                        </span>
                        <input
                          type="text"
                          value={activeEntry.noKuitansi}
                          onChange={(e) =>
                            updateActive({ noKuitansi: e.target.value })
                          }
                          placeholder="KWT-001/XII/2026"
                          className={`w-full rounded-lg border bg-white px-3.5 py-2 text-sm font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 ${
                            errors.noKuitansi
                              ? 'border-red-400 focus:ring-red-200'
                              : 'border-slate-200 focus:border-[#144845] focus:ring-[#144845]/15'
                          }`}
                        />
                        {errors.noKuitansi && (
                          <span className="mt-1 block text-xs text-red-600">
                            {errors.noKuitansi}
                          </span>
                        )}
                      </label>

                      <label className="block md:col-span-2">
                        <span className="mb-1.5 block text-xs font-medium text-slate-600">
                          No SPM (Opsional)
                        </span>
                        <input
                          type="text"
                          value={activeEntry.noSpm}
                          onChange={(e) =>
                            updateActive({ noSpm: e.target.value })
                          }
                          placeholder="SPM GUP"
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                        />
                      </label>
                    </>
                  ) : (
                    <label className="block md:col-span-4">
                      <span className="mb-1.5 block text-xs font-medium text-slate-600">
                        No SPM <span className="text-red-600">*</span>
                      </span>
                      <input
                        type="text"
                        value={activeEntry.noSpm}
                        onChange={(e) => updateActive({ noSpm: e.target.value })}
                        placeholder="03050T"
                        className={`w-full rounded-lg border bg-white px-3.5 py-2 text-sm font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 ${
                          errors.noSpm
                            ? 'border-red-400 focus:ring-red-200'
                            : 'border-slate-200 focus:border-[#144845] focus:ring-[#144845]/15'
                        }`}
                      />
                      {errors.noSpm && (
                        <span className="mt-1 block text-xs text-red-600">
                          {errors.noSpm}
                        </span>
                      )}
                    </label>
                  )}
                </div>

                {/* Row 1B: Kode Akun, No Surat Tugas, Tgl Surat Tugas */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                  <div className="md:col-span-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-600">
                        Kode Akun
                      </span>
                      <div className="flex items-center gap-1">
                        {(['524111', '524113'] as const).map((kode) => (
                          <button
                            key={kode}
                            type="button"
                            onClick={() => {
                              if (kode === '524113') {
                                const days =
                                  activeEntry.lamaHari > 0 ? activeEntry.lamaHari : 1;
                                const tarif =
                                  activeEntry.tarifTranslok &&
                                  activeEntry.tarifTranslok > 0
                                    ? activeEntry.tarifTranslok
                                    : 150000;
                                updateActive({
                                  kodeAkun: '524113',
                                  rekapMassalTranslok: true,
                                  tarifUangHarian: 0,
                                  tarifHotelPerMalam: 0,
                                  jumlahMalam: 0,
                                  tarifTranslok: tarif,
                                  translok:
                                    activeEntry.translok > 0
                                      ? activeEntry.translok
                                      : days * tarif,
                                });
                              } else {
                                updateActive({
                                  kodeAkun: '524111',
                                  rekapMassalTranslok: false,
                                  tarifUangHarian:
                                    activeEntry.tarifUangHarian || 530000,
                                });
                              }
                            }}
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                              activeEntry.kodeAkun.trim() === kode
                                ? 'bg-[#144845] text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {kode}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      aria-label="Kode Akun"
                      value={activeEntry.kodeAkun}
                      onChange={(e) =>
                        updateActive({ kodeAkun: e.target.value })
                      }
                      placeholder="524111 / 524113"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </div>

                  <label className="block md:col-span-6">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      No Surat Tugas / SPPD
                    </span>
                    <input
                      type="text"
                      value={activeEntry.noSuratTugas}
                      onChange={(e) =>
                        updateActive({ noSuratTugas: e.target.value })
                      }
                      placeholder="094/123/SPPD/2026"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block md:col-span-3">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Tgl Surat Tugas
                    </span>
                    <input
                      type="text"
                      value={activeEntry.tglSuratTugas}
                      onChange={(e) =>
                        updateActive({ tglSuratTugas: e.target.value })
                      }
                      placeholder="01 Des 2026"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>
                </div>

                {/* Row 2: Uraian Penugasan & Nama Pelaksana */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                  <label className="block md:col-span-7">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Uraian Penugasan <span className="text-red-600">*</span>
                    </span>
                    <input
                      type="text"
                      value={activeEntry.uraianPenugasan}
                      onChange={(e) =>
                        updateActive({ uraianPenugasan: e.target.value })
                      }
                      placeholder="Rapat Koordinasi Nasional"
                      className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                        errors.uraianPenugasan
                          ? 'border-red-400 focus:ring-red-200'
                          : 'border-slate-200 focus:border-[#144845] focus:ring-[#144845]/15'
                      }`}
                    />
                    {errors.uraianPenugasan && (
                      <span className="mt-1 block text-xs text-red-600">
                        {errors.uraianPenugasan}
                      </span>
                    )}
                  </label>

                  <label className="block md:col-span-5">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Nama Pelaksana <span className="text-red-600">*</span>
                    </span>
                    <input
                      type="text"
                      value={activeEntry.namaPelaksana}
                      onChange={(e) =>
                        updateActive({ namaPelaksana: e.target.value })
                      }
                      placeholder="Budi Santoso"
                      className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                        errors.namaPelaksana
                          ? 'border-red-400 focus:ring-red-200'
                          : 'border-slate-200 focus:border-[#144845] focus:ring-[#144845]/15'
                      }`}
                    />
                    {errors.namaPelaksana && (
                      <span className="mt-1 block text-xs text-red-600">
                        {errors.namaPelaksana}
                      </span>
                    )}
                  </label>
                </div>

                {/* Row 3: NIP/NIK, Pangkat/Golongan, Jabatan, Asal */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                  <label className="block md:col-span-3">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      NIP / NIK
                    </span>
                    <input
                      type="text"
                      value={activeEntry.nipNik}
                      onChange={(e) => updateActive({ nipNik: e.target.value })}
                      placeholder="198805122015031002"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block md:col-span-3">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Pangkat/Golongan
                    </span>
                    <input
                      type="text"
                      value={activeEntry.pangkatGolongan}
                      onChange={(e) =>
                        updateActive({ pangkatGolongan: e.target.value })
                      }
                      placeholder="III.c"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block md:col-span-3">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Jabatan
                    </span>
                    <input
                      type="text"
                      value={activeEntry.jabatan}
                      onChange={(e) =>
                        updateActive({ jabatan: e.target.value })
                      }
                      placeholder="Analis Kebijakan"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block md:col-span-3">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Asal
                    </span>
                    <input
                      type="text"
                      value={activeEntry.asal}
                      onChange={(e) => updateActive({ asal: e.target.value })}
                      placeholder="Bandung"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>
                </div>

                {/* Row 4: Tujuan, Tanggal Mulai, Tanggal Selesai */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                  <label className="block md:col-span-4">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Tujuan <span className="text-red-600">*</span>
                    </span>
                    <input
                      type="text"
                      value={activeEntry.tujuan}
                      onChange={(e) => updateActive({ tujuan: e.target.value })}
                      placeholder="Jakarta"
                      className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                        errors.tujuan
                          ? 'border-red-400 focus:ring-red-200'
                          : 'border-slate-200 focus:border-[#144845] focus:ring-[#144845]/15'
                      }`}
                    />
                    {errors.tujuan && (
                      <span className="mt-1 block text-xs text-red-600">
                        {errors.tujuan}
                      </span>
                    )}
                  </label>

                  <label className="block md:col-span-4">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Tanggal Mulai
                    </span>
                    <input
                      type="date"
                      value={activeEntry.tanggalMulai}
                      onChange={(e) =>
                        updateActive({ tanggalMulai: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block md:col-span-4">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Tanggal Selesai
                    </span>
                    <input
                      type="date"
                      value={activeEntry.tanggalSelesai}
                      onChange={(e) =>
                        updateActive({ tanggalSelesai: e.target.value })
                      }
                      className={`w-full rounded-lg border px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 ${
                        errors.tanggalSelesai
                          ? 'border-red-400 focus:ring-red-200'
                          : 'border-slate-200 focus:border-[#144845] focus:ring-[#144845]/15'
                      }`}
                    />
                    {errors.tanggalSelesai && (
                      <span className="mt-1 block text-xs text-red-600">
                        {errors.tanggalSelesai}
                      </span>
                    )}
                  </label>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold tracking-wide text-[#144845] uppercase">
                    Uang Harian &amp; Lumpsum
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-500">Preset SBM:</span>
                    {[530000, 430000, 370000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          updateActive({ tarifUangHarian: preset })
                        }
                        className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-mono font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {formatCurrencyRp(preset)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Lama Perjalanan (Hari)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={activeEntry.lamaHari}
                      onChange={(e) =>
                        updateActive({
                          lamaHari: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Tarif Uang Harian / Hari (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={activeEntry.tarifUangHarian}
                      onChange={(e) =>
                        updateActive({
                          tarifUangHarian: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Uang Representasi / Tambahan (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={activeEntry.uangRepresentasi}
                      onChange={(e) =>
                        updateActive({
                          uangRepresentasi: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <span className="text-sm font-medium text-slate-700">
                    Total Uang Harian / Lumpsum ({totals.lamaHari} hari)
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-[#144845]">
                    {formatCurrencyRp(totals.uangHarianTotal)}
                  </span>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <h3 className="text-sm font-bold tracking-wide text-[#144845] uppercase">
                  Penginapan &amp; Hotel
                </h3>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <label className="block md:col-span-3">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Nama Hotel / Penginapan
                    </span>
                    <input
                      type="text"
                      value={activeEntry.namaHotel}
                      onChange={(e) =>
                        updateActive({ namaHotel: e.target.value })
                      }
                      placeholder="Contoh: Hotel Aryaduta Menteng"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Jumlah Malam
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={activeEntry.jumlahMalam}
                      onChange={(e) =>
                        updateActive({
                          jumlahMalam: Math.max(0, Number(e.target.value) || 0),
                          biayaHotelManual: null,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Tarif per Malam (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={activeEntry.tarifHotelPerMalam}
                      onChange={(e) =>
                        updateActive({
                          tarifHotelPerMalam: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                          biayaHotelManual: null,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Override Total Hotel Manual (Opsional)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={
                        activeEntry.biayaHotelManual === null
                          ? ''
                          : activeEntry.biayaHotelManual
                      }
                      placeholder="Kosongkan untuk hitung otomatis"
                      onChange={(e) =>
                        updateActive({
                          biayaHotelManual:
                            e.target.value === ''
                              ? null
                              : Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={activeEntry.tanpaHotelPersen30}
                    onChange={(e) =>
                      updateActive({
                        tanpaHotelPersen30: e.target.checked,
                        biayaHotelManual: null,
                      })
                    }
                    className="h-4 w-4 rounded accent-[#144845]"
                  />
                  <span>
                    Tidak menginap di hotel (hitung 30% dari tarif penginapan)
                  </span>
                </label>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <span className="text-sm font-medium text-slate-700">
                    Total Penginapan / Hotel
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-[#144845]">
                    {formatCurrencyRp(totals.hotelTotal)}
                  </span>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <h3 className="text-sm font-bold tracking-wide text-[#144845] uppercase">
                  Transportasi Berangkat
                </h3>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Moda Transportasi Berangkat
                    </span>
                    <select
                      value={activeEntry.modaBerangkat}
                      onChange={(e) =>
                        updateActive({
                          modaBerangkat: e.target.value as ModaTransportasi,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    >
                      {MODA_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Rute / Maskapai / Kereta
                    </span>
                    <input
                      type="text"
                      value={activeEntry.ruteBerangkat}
                      onChange={(e) =>
                        updateActive({ ruteBerangkat: e.target.value })
                      }
                      placeholder="Contoh: Bandung - Gambir (Argo Parahyangan)"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Kode Booking / No. Tiket
                    </span>
                    <input
                      type="text"
                      value={activeEntry.kodeBookingBerangkat}
                      onChange={(e) =>
                        updateActive({ kodeBookingBerangkat: e.target.value })
                      }
                      placeholder="KAI-8821A"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Biaya Tiket Berangkat (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={activeEntry.tiketBerangkat}
                      onChange={(e) =>
                        updateActive({
                          tiketBerangkat: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block md:col-span-2">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Taksi / Transportasi Kota Asal (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={activeEntry.taksiAsal}
                      onChange={(e) =>
                        updateActive({
                          taksiAsal: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold tracking-wide text-[#144845] uppercase">
                    Transportasi Pulang
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      updateActive({
                        modaPulang: activeEntry.modaBerangkat,
                        tiketPulang: activeEntry.tiketBerangkat,
                        taksiTujuan: activeEntry.taksiAsal,
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Samakan Tarif Tiket &amp; Moda Berangkat
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Moda Transportasi Pulang
                    </span>
                    <select
                      value={activeEntry.modaPulang}
                      onChange={(e) =>
                        updateActive({
                          modaPulang: e.target.value as ModaTransportasi,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    >
                      {MODA_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Rute / Maskapai / Kereta Pulang
                    </span>
                    <input
                      type="text"
                      value={activeEntry.rutePulang}
                      onChange={(e) =>
                        updateActive({ rutePulang: e.target.value })
                      }
                      placeholder="Contoh: Gambir - Bandung"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Kode Booking / No. Tiket Pulang
                    </span>
                    <input
                      type="text"
                      value={activeEntry.kodeBookingPulang}
                      onChange={(e) =>
                        updateActive({ kodeBookingPulang: e.target.value })
                      }
                      placeholder="KAI-8829B"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Biaya Tiket Pulang (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={activeEntry.tiketPulang}
                      onChange={(e) =>
                        updateActive({
                          tiketPulang: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block md:col-span-2">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Taksi / Transportasi Kota Tujuan (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={activeEntry.taksiTujuan}
                      onChange={(e) =>
                        updateActive({
                          taksiTujuan: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <span className="text-sm font-medium text-slate-700">
                    Total Transportasi &amp; Tiket (Berangkat + Pulang)
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-[#144845]">
                    {formatCurrencyRp(totals.transportasiTotal)}
                  </span>
                </div>
              </div>
            )}

            {step === 6 && (
              <div className="space-y-5">
                <h3 className="text-sm font-bold tracking-wide text-[#144845] uppercase">
                  DPR, Translok, &amp; Ringkasan Total Biaya
                </h3>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Transportasi Lokal / Translok (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={activeEntry.translok}
                      onChange={(e) =>
                        updateActive({
                          translok: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      DPR / Pengeluaran Riil Lainnya (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={activeEntry.dpr}
                      onChange={(e) =>
                        updateActive({
                          dpr: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Keterangan / Status Bukti
                    </span>
                    <select
                      value={activeEntry.statusBukti}
                      onChange={(e) =>
                        updateActive({
                          statusBukti: e.target.value as StatusBukti,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block md:col-span-3">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">
                      Catatan Kelengkapan SPJ
                    </span>
                    <input
                      type="text"
                      value={activeEntry.catatan}
                      onChange={(e) =>
                        updateActive({ catatan: e.target.value })
                      }
                      placeholder="Contoh: Boarding pass, bill hotel, dan kwitansi taksi lengkap"
                      className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                    />
                  </label>
                </div>

                {/* Breakdown table matching template columns */}
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5 text-left font-semibold">
                          Komponen Biaya Rekapitulasi
                        </th>
                        <th className="px-4 py-2.5 text-right font-semibold">
                          Jumlah (Rp)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      <tr>
                        <td className="px-4 py-2.5 text-slate-700">
                          Uang Harian / Lumpsum ({totals.lamaHari} hari)
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                          {formatCurrencyRp(totals.uangHarianTotal)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 text-slate-700">
                          Transportasi &amp; Tiket (Berangkat + Pulang)
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                          {formatCurrencyRp(totals.transportasiTotal)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 text-slate-700">
                          Penginapan / Hotel
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                          {formatCurrencyRp(totals.hotelTotal)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 text-slate-700">
                          Biaya Lainnya / Taksi / Translok / DPR
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                          {formatCurrencyRp(totals.biayaLainnyaTotal)}
                        </td>
                      </tr>
                      <tr className="bg-[#144845]/5 font-bold">
                        <td className="px-4 py-3 text-[#144845]">
                          Total Biaya Pelaksana ({activeEntry.namaPelaksana || 'Pelaksana'})
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#144845]">
                          {formatCurrencyRp(totals.totalBiaya)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              Tutup
            </button>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" />
                Sebelumnya
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-medium text-slate-500 sm:inline tabular-nums">
              Total Sementara: <strong className="font-mono text-slate-900">{formatCurrencyRp(totals.totalBiaya)}</strong>
            </span>
            {step < 6 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-lg bg-[#144845] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0f3835] whitespace-nowrap"
              >
                Lanjut
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-2 rounded-lg bg-[#144845] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0f3835] whitespace-nowrap"
              >
                <Check className="h-4 w-4" />
                {editingEntry
                  ? 'Simpan Perubahan'
                  : `Simpan ${pelaksanaList.length > 1 ? `${pelaksanaList.length} Pelaksana` : 'Data'}`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
