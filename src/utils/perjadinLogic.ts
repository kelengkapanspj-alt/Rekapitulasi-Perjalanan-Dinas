import type {
  EntryTotals,
  JabatanPenandatanganKanan,
  JabatanPenandatanganKiri,
  PerjadinEntry,
  RekapitulasiMeta,
  RekapitulasiSummary,
  SignatoryOption,
  StatusBukti,
} from '../types/perjadin';

export const OFFICIAL_KEMENTERIAN =
  'Kementerian Kelautan dan Perikanan — Ditjen PSDKP';
export const OFFICIAL_SATKER = 'Pangkalan PSDKP Batam';
export const OFFICIAL_KODE_SATKER = '325156';
export const OFFICIAL_UNIT_KERJA =
  'Pangkalan PSDKP Kelas II Batam / Subbagian Tata Usaha';
export const OFFICIAL_KOTA = 'Batam';

const LEGACY_DUMMY_NAMES = new Set([
  'drs. hendra wijaya, m.si',
  'ir. ahmad hidayat, m.t',
  'siti rahmawati, s.ak',
  'rizky pratama, s.e',
  'nadia putri, a.md',
]);

const LEGACY_DUMMY_NIPS = new Set([
  '197504102000031001',
  '197809152005021002',
  '199108152018012003',
  '199304212019031004',
  '199506102020122006',
]);

const LEGACY_UNIT_KERJA_VALUES = new Set([
  'biro perencanaan & keuangan / subbagian tata usaha',
  'pangkalan psdkp batam / subbagian tata usaha',
  'pangkalan psdkp batam kelas ii batam / subbagian tata usaha',
]);

export function isLegacyDummyName(name?: string | null): boolean {
  return LEGACY_DUMMY_NAMES.has(String(name ?? '').trim().toLowerCase());
}

export function isLegacyDummyNip(nip?: string | null): boolean {
  return LEGACY_DUMMY_NIPS.has(String(nip ?? '').trim());
}

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export function formatTanggalIndonesia(isoDate: string): string {
  const match = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const [, year, monthStr, day] = match;
  const monthIdx = Number(monthStr) - 1;
  if (monthIdx < 0 || monthIdx > 11) return isoDate;
  return `${day} ${INDONESIAN_MONTHS[monthIdx]} ${year}`;
}

export function parseTanggalIndonesiaToIso(formatted: string): string {
  const trimmed = formatted.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (!match) return '';
  const [, dayRaw, monthName, year] = match;
  const idx = INDONESIAN_MONTHS.findIndex(
    (m) => m.toLowerCase() === monthName.toLowerCase()
  );
  if (idx < 0) return '';
  const day = dayRaw.padStart(2, '0');
  const month = String(idx + 1).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const DEFAULT_KOTA_OPTIONS = ['Batam', 'Tanjungpinang'] as const;

export const DEFAULT_PPK_OPTIONS: SignatoryOption[] = [
  {
    id: 'ppk_1',
    label: 'PPK 1',
    nama: '',
    nip: '',
  },
  {
    id: 'ppk_2',
    label: 'PPK 2',
    nama: '',
    nip: '',
  },
];

export const DEFAULT_BENDAHARA_BPP_OPTIONS: SignatoryOption[] = [
  {
    id: 'bendahara_1',
    label: 'Bendahara Pengeluaran',
    nama: '',
    nip: '',
    jabatan: 'Bendahara',
  },
  {
    id: 'bpp_1',
    label: 'BPP 1',
    nama: '',
    nip: '',
    jabatan: 'BPP',
  },
];

export function formatJabatanKiriLabel(
  jabatan?: JabatanPenandatanganKiri | string
): JabatanPenandatanganKiri {
  return jabatan === 'KPA' ? 'KPA' : 'PPK';
}

export function formatJabatanKananLabel(
  jabatan?: JabatanPenandatanganKanan | string
): JabatanPenandatanganKanan {
  return jabatan === 'BPP' ? 'BPP' : 'Bendahara';
}

export function getLeftSignatoryInfo(meta: RekapitulasiMeta): {
  title: string;
  nama: string;
  nip: string;
} {
  const mode = formatJabatanKiriLabel(meta.jabatanKiri);
  if (mode === 'KPA') {
    return {
      title: 'Kuasa Pengguna Anggaran',
      nama: meta.namaKpa || '',
      nip: meta.nipKpa || '',
    };
  }
  return {
    title: 'PPK Pangkalan PSDKP Kelas II Batam',
    nama: meta.namaPpk ?? '',
    nip: meta.nipPpk ?? '',
  };
}

export function getRightSignatoryInfo(meta: RekapitulasiMeta): {
  title: string;
  nama: string;
  nip: string;
} {
  const mode = formatJabatanKananLabel(meta.jabatanKanan);
  if (mode === 'BPP') {
    return {
      title: 'BPP,',
      nama: meta.namaBpp ?? '',
      nip: meta.nipBpp ?? '',
    };
  }
  return {
    title: 'Bendahara Pengeluaran,',
    nama: meta.namaBendahara || '',
    nip: meta.nipBendahara || '',
  };
}

export function sanitizeOfficialMeta(
  raw?: Partial<RekapitulasiMeta> | null
): RekapitulasiMeta {
  const unitRaw = String(raw?.unitKerja ?? '').trim();
  const cleanUnit =
    !unitRaw || LEGACY_UNIT_KERJA_VALUES.has(unitRaw.toLowerCase())
      ? OFFICIAL_UNIT_KERJA
      : unitRaw;

  const kotaRaw = String(raw?.kotaPelaporan ?? '').trim();
  const cleanKota =
    !kotaRaw || kotaRaw.toLowerCase() === 'jakarta' ? OFFICIAL_KOTA : kotaRaw;

  const cleanName = (v?: string) =>
    isLegacyDummyName(v) ? '' : String(v ?? '');
  const cleanNip = (v?: string) => (isLegacyDummyNip(v) ? '' : String(v ?? ''));

  return {
    kementerian: String(raw?.kementerian ?? '').trim() || OFFICIAL_KEMENTERIAN,
    satker: String(raw?.satker ?? '').trim() || OFFICIAL_SATKER,
    kodeSatker: String(raw?.kodeSatker ?? '').trim() || OFFICIAL_KODE_SATKER,
    unitKerja: cleanUnit,
    periodeLaporan: String(raw?.periodeLaporan ?? '').trim() || 'Desember 2026',
    danaCair: Number.isFinite(Number(raw?.danaCair)) ? Number(raw?.danaCair) : 0,
    kotaPelaporan: cleanKota,
    tanggalPelaporan:
      String(raw?.tanggalPelaporan ?? '').trim() ||
      formatTanggalIndonesia(new Date().toISOString().slice(0, 10)),
    namaKpa: cleanName(raw?.namaKpa),
    nipKpa: cleanNip(raw?.nipKpa),
    namaPpk: cleanName(raw?.namaPpk),
    nipPpk: cleanNip(raw?.nipPpk),
    namaPpk2: cleanName(raw?.namaPpk2),
    nipPpk2: cleanNip(raw?.nipPpk2),
    namaBendahara: cleanName(raw?.namaBendahara),
    nipBendahara: cleanNip(raw?.nipBendahara),
    namaBpp: cleanName(raw?.namaBpp),
    nipBpp: cleanNip(raw?.nipBpp),
    jabatanKiri: formatJabatanKiriLabel(raw?.jabatanKiri),
    jabatanKanan: formatJabatanKananLabel(raw?.jabatanKanan),
  };
}

export const TEMPLATE_HEADERS = [
  'No',
  'Metode',
  'No. SPM',
  'No. SPBy',
  'No. Kuitansi',
  'Nama Pelaksana',
  'NIP / NIK',
  'Jabatan / Golongan',
  'No. & Tgl. SPPD / Surat Tugas',
  'Kota Tujuan',
  'Keperluan Perjalanan Dinas',
  'Tgl. Berangkat',
  'Tgl. Kembali',
  'Lama (Hari)',
  'Uang Harian / Lumpsum (Rp)',
  'Transportasi & Tiket (Rp)',
  'Penginapan / Hotel (Rp)',
  'Biaya Lainnya / Taksi (Rp)',
  'Total Biaya (Rp)',
  'Keterangan / Status Bukti',
] as const;

export const TRANSLOK_524113_HEADERS = [
  'No',
  'Metode',
  'No. SPM',
  'No. SPBy',
  'No. Kuitansi',
  'Nama Pelaksana',
  'NIP / NIK',
  'Jabatan / Golongan',
  'No. & Tgl. Surat Tugas',
  'Lokasi / Instansi Tujuan',
  'Uraian Kegiatan',
  'Tanggal Tugas',
  'Jml (Hari/Kali)',
  'Tarif Translok (Rp)',
  'Total Translok (Rp)',
  'Keterangan / Status Bukti',
] as const;

export const DETAIL_SHEET_HEADERS = [
  'ID',
  'No SPM',
  'Kode Akun',
  'No Surat Tugas',
  'Tgl Surat Tugas',
  'Uraian Penugasan',
  'Nama Pelaksana',
  'NIP / NIK',
  'Pangkat / Golongan',
  'Jabatan',
  'Asal',
  'Tujuan',
  'Tanggal Mulai',
  'Tanggal Selesai',
  'Lama Hari',
  'Tarif Uang Harian',
  'Uang Representasi',
  'Nama Hotel',
  'Jumlah Malam',
  'Tarif Hotel Per Malam',
  'Tanpa Hotel 30%',
  'Biaya Hotel Manual',
  'Moda Berangkat',
  'Rute Berangkat',
  'Kode Booking Berangkat',
  'Tiket Berangkat',
  'Taksi Asal',
  'Moda Pulang',
  'Rute Pulang',
  'Kode Booking Pulang',
  'Tiket Pulang',
  'Taksi Tujuan',
  'Translok',
  'DPR',
  'Status Bukti',
  'Catatan',
  'Rekap Massal Translok',
  'Updated At',
  'Tarif Translok',
  'Metode Pembayaran',
  'No SPBy',
  'No Kuitansi',
] as const;

export function calculateDurationDays(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 0;
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) return 0;
  return Math.floor(diffMs / 86_400_000) + 1;
}

export function calculateEntryTotals(entry: PerjadinEntry): EntryTotals {
  const computedDays = calculateDurationDays(entry.tanggalMulai, entry.tanggalSelesai);
  const lamaHari = entry.lamaHari > 0 ? entry.lamaHari : computedDays;

  const uangHarianTotal =
    Math.max(0, lamaHari) * Math.max(0, Number(entry.tarifUangHarian) || 0) +
    Math.max(0, Number(entry.uangRepresentasi) || 0);

  const transportasiTotal =
    Math.max(0, Number(entry.tiketBerangkat) || 0) +
    Math.max(0, Number(entry.tiketPulang) || 0);

  let hotelTotal = 0;
  if (entry.biayaHotelManual !== null && entry.biayaHotelManual !== undefined && entry.biayaHotelManual >= 0) {
    hotelTotal = Number(entry.biayaHotelManual) || 0;
  } else {
    const baseHotel =
      Math.max(0, Number(entry.jumlahMalam) || 0) *
      Math.max(0, Number(entry.tarifHotelPerMalam) || 0);
    hotelTotal = entry.tanpaHotelPersen30 ? Math.round(baseHotel * 0.3) : baseHotel;
  }

  const tarifTranslok = Math.max(0, Number(entry.tarifTranslok) || 0);
  const rawTranslok = Math.max(0, Number(entry.translok) || 0);
  const effectiveTranslok =
    rawTranslok > 0
      ? rawTranslok
      : tarifTranslok > 0 && lamaHari > 0
      ? lamaHari * tarifTranslok
      : 0;

  const biayaLainnyaTotal =
    Math.max(0, Number(entry.taksiAsal) || 0) +
    Math.max(0, Number(entry.taksiTujuan) || 0) +
    effectiveTranslok +
    Math.max(0, Number(entry.dpr) || 0);

  const totalBiaya =
    uangHarianTotal + transportasiTotal + hotelTotal + biayaLainnyaTotal;

  return {
    lamaHari,
    uangHarianTotal,
    transportasiTotal,
    hotelTotal,
    biayaLainnyaTotal,
    totalBiaya,
  };
}

export function calculateSummary(
  entries: PerjadinEntry[],
  danaCair: number
): RekapitulasiSummary {
  let totalHari = 0;
  let totalUangHarian = 0;
  let totalTransportasi = 0;
  let totalHotel = 0;
  let totalBiayaLainnya = 0;
  let totalRealisasi = 0;

  for (const entry of entries) {
    const t = calculateEntryTotals(entry);
    totalHari += t.lamaHari;
    totalUangHarian += t.uangHarianTotal;
    totalTransportasi += t.transportasiTotal;
    totalHotel += t.hotelTotal;
    totalBiayaLainnya += t.biayaLainnyaTotal;
    totalRealisasi += t.totalBiaya;
  }

  const safeDanaCair = Math.max(0, Number(danaCair) || 0);

  return {
    jumlahPelaksana: entries.length,
    totalHari,
    totalUangHarian,
    totalTransportasi,
    totalHotel,
    totalBiayaLainnya,
    totalRealisasi,
    danaCair: safeDanaCair,
    selisih: safeDanaCair - totalRealisasi,
  };
}

export function formatRupiahNumber(value: number): string {
  const num = Number.isFinite(value) ? Math.round(value) : 0;
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatCurrencyRp(value: number): string {
  const num = Number.isFinite(value) ? Math.round(value) : 0;
  const absFormatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.abs(num));
  return num < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function parseNumericCell(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  if (typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  // Remove currency prefixes and whitespace
  const cleaned = trimmed.replace(/Rp/gi, '').replace(/\s+/g, '');
  // Handle "1,590,000" (comma thousands) or "1.590.000" (dot thousands)
  const onlyDigits = cleaned.replace(/[,.]/g, '');
  const parsed = Number(onlyDigits);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatJabatanGolongan(entry: PerjadinEntry): string {
  const j = entry.jabatan.trim();
  const g = entry.pangkatGolongan.trim();
  if (j && g) return `${j} / ${g}`;
  return j || g || '-';
}

export function formatSppdLabel(entry: PerjadinEntry): string {
  const no = entry.noSuratTugas.trim();
  const tgl = entry.tglSuratTugas.trim();
  if (no && tgl) return `${no} (${tgl})`;
  return no || tgl || '-';
}

export function createEmptyEntry(overrides: Partial<PerjadinEntry> = {}): PerjadinEntry {
  const id =
    overrides.id ||
    `perjadin_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    rekapMassalTranslok: false,
    metodePembayaran: 'LS',
    noSpm: '03050T',
    noSpby: '',
    noKuitansi: '',
    kodeAkun: '524111',
    noSuratTugas: '',
    tglSuratTugas: '',
    uraianPenugasan: '',
    namaPelaksana: '',
    nipNik: '',
    pangkatGolongan: '',
    jabatan: '',
    asal: '',
    tujuan: '',
    tanggalMulai: '',
    tanggalSelesai: '',
    lamaHari: 0,
    tarifUangHarian: 530000,
    uangRepresentasi: 0,
    namaHotel: '',
    jumlahMalam: 0,
    tarifHotelPerMalam: 0,
    tanpaHotelPersen30: false,
    biayaHotelManual: null,
    modaBerangkat: 'Pesawat Udara',
    ruteBerangkat: '',
    kodeBookingBerangkat: '',
    tiketBerangkat: 0,
    taksiAsal: 0,
    modaPulang: 'Pesawat Udara',
    rutePulang: '',
    kodeBookingPulang: '',
    tiketPulang: 0,
    taksiTujuan: 0,
    translok: 0,
    tarifTranslok: 0,
    dpr: 0,
    statusBukti: 'Lengkap / Lunas',
    catatan: '',
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

export function isTranslok524113(entry: PerjadinEntry): boolean {
  return entry.kodeAkun.trim() === '524113';
}

export function createEmptyTranslokEntry(
  overrides: Partial<PerjadinEntry> = {}
): PerjadinEntry {
  const lamaHari = overrides.lamaHari ?? 1;
  const tarifTranslok = overrides.tarifTranslok ?? 150000;
  const translok =
    overrides.translok ?? Math.max(0, lamaHari) * Math.max(0, tarifTranslok);

  return createEmptyEntry({
    rekapMassalTranslok: true,
    noSpm: '03051T',
    kodeAkun: '524113',
    asal: 'Kantor',
    tarifUangHarian: 0,
    uangRepresentasi: 0,
    jumlahMalam: 0,
    tarifHotelPerMalam: 0,
    modaBerangkat: 'Kendaraan Dinas',
    modaPulang: 'Kendaraan Dinas',
    tiketBerangkat: 0,
    tiketPulang: 0,
    taksiAsal: 0,
    taksiTujuan: 0,
    dpr: 0,
    lamaHari,
    tarifTranslok,
    translok,
    ...overrides,
  });
}

export function getEntryTranslokBreakdown(entry: PerjadinEntry): {
  lamaHari: number;
  tarifTranslok: number;
  totalTranslok: number;
} {
  const computedDays = calculateDurationDays(entry.tanggalMulai, entry.tanggalSelesai);
  const lamaHari =
    entry.lamaHari > 0
      ? entry.lamaHari
      : computedDays > 0
      ? computedDays
      : 1;
  const rawTarif = Math.max(0, Number(entry.tarifTranslok) || 0);
  const rawTotal = Math.max(0, Number(entry.translok) || 0);

  if (rawTarif > 0 && rawTotal === 0) {
    return {
      lamaHari,
      tarifTranslok: rawTarif,
      totalTranslok: lamaHari * rawTarif,
    };
  }
  if (rawTarif > 0) {
    return {
      lamaHari,
      tarifTranslok: rawTarif,
      totalTranslok: rawTotal,
    };
  }
  return {
    lamaHari,
    tarifTranslok: lamaHari > 0 ? Math.round(rawTotal / lamaHari) : rawTotal,
    totalTranslok: rawTotal,
  };
}

export interface Translok524113Summary {
  jumlahPelaksana: number;
  totalKaliHari: number;
  rataRataTarif: number;
  totalRealisasi: number;
  jumlahSpm: number;
  completeCount: number;
}

export function calculateTranslok524113Summary(
  entries: PerjadinEntry[]
): Translok524113Summary {
  const spmSet = new Set<string>();
  let totalKaliHari = 0;
  let totalRealisasi = 0;
  let completeCount = 0;

  for (const entry of entries) {
    const b = getEntryTranslokBreakdown(entry);
    totalKaliHari += b.lamaHari;
    totalRealisasi += b.totalTranslok;
    if (entry.noSpm.trim()) spmSet.add(entry.noSpm.trim());
    if (entry.statusBukti === 'Lengkap / Lunas') completeCount++;
  }

  return {
    jumlahPelaksana: entries.length,
    totalKaliHari,
    rataRataTarif: totalKaliHari > 0 ? Math.round(totalRealisasi / totalKaliHari) : 0,
    totalRealisasi,
    jumlahSpm: spmSet.size,
    completeCount,
  };
}

export function copySharedAssignmentFields(
  source: PerjadinEntry,
  target: PerjadinEntry
): PerjadinEntry {
  const lamaHari = calculateDurationDays(source.tanggalMulai, source.tanggalSelesai);
  return {
    ...target,
    metodePembayaran: source.metodePembayaran,
    noSpm: source.noSpm,
    noSpby: source.noSpby,
    noKuitansi: source.noKuitansi,
    kodeAkun: source.kodeAkun,
    noSuratTugas: source.noSuratTugas,
    tglSuratTugas: source.tglSuratTugas,
    uraianPenugasan: source.uraianPenugasan,
    asal: source.asal,
    tujuan: source.tujuan,
    tanggalMulai: source.tanggalMulai,
    tanggalSelesai: source.tanggalSelesai,
    lamaHari,
    tarifUangHarian: source.tarifUangHarian,
    jumlahMalam: lamaHari > 0 ? Math.max(0, lamaHari - 1) : target.jumlahMalam,
    tarifHotelPerMalam: source.tarifHotelPerMalam,
    modaBerangkat: source.modaBerangkat,
    ruteBerangkat: source.ruteBerangkat,
    modaPulang: source.modaPulang,
    rutePulang: source.rutePulang,
    updatedAt: new Date().toISOString(),
  };
}

export function validateStep1(entry: PerjadinEntry): Record<string, string> {
  const errors: Record<string, string> = {};
  const metode = entry.metodePembayaran || 'LS';
  if (metode === 'UP') {
    if (!entry.noSpby.trim()) {
      errors.noSpby = 'No. SPBy wajib diisi untuk pembayaran UP';
    }
    if (!entry.noKuitansi.trim()) {
      errors.noKuitansi = 'No. Kuitansi wajib diisi untuk pembayaran UP';
    }
  } else {
    if (!entry.noSpm.trim()) errors.noSpm = 'No SPM wajib diisi';
  }
  if (!entry.namaPelaksana.trim()) errors.namaPelaksana = 'Nama pelaksana wajib diisi';
  if (!entry.tujuan.trim()) errors.tujuan = 'Kota tujuan wajib diisi';
  if (!entry.uraianPenugasan.trim()) errors.uraianPenugasan = 'Uraian penugasan wajib diisi';
  if (entry.tanggalMulai && entry.tanggalSelesai) {
    if (entry.tanggalSelesai < entry.tanggalMulai) {
      errors.tanggalSelesai = 'Tanggal selesai tidak boleh sebelum tanggal mulai';
    }
  }
  return errors;
}

export function buildTemplateMatrix(
  entries: PerjadinEntry[],
  meta: RekapitulasiMeta,
  options: { useFormulas?: boolean; minRows?: number } = {}
): (string | number)[][] {
  const { useFormulas = false, minRows = 10 } = options;
  const totalRowsCount = Math.max(minRows, entries.length);
  const rows: (string | number)[][] = [];

  const padRow = (cells: (string | number)[]) => {
    const out = [...cells];
    while (out.length < 20) out.push('');
    return out.slice(0, 20);
  };

  // Row 1-4
  rows.push(padRow(['REKAPITULASI BIAYA PERJALANAN DINAS (PERJADIN)']));
  rows.push(
    padRow([
      `${meta.kementerian || OFFICIAL_KEMENTERIAN} | ${meta.satker || OFFICIAL_SATKER} (Kode Satker: ${meta.kodeSatker || OFFICIAL_KODE_SATKER})`,
    ])
  );
  rows.push(
    padRow([`Unit Kerja / Pengelola : ${meta.unitKerja || OFFICIAL_UNIT_KERJA}`])
  );
  rows.push(
    padRow([`Periode Laporan : ${meta.periodeLaporan || '[Isi Bulan / Tahun]'}`])
  );

  // Row 5: Headers (20 columns: A..T)
  rows.push([...TEMPLATE_HEADERS]);

  // Data rows start at 1-indexed sheet row 6
  const startSheetRow = 6;
  const endSheetRow = startSheetRow + totalRowsCount - 1;

  for (let i = 0; i < totalRowsCount; i++) {
    const rowNum = startSheetRow + i;
    const entry = entries[i];
    if (entry) {
      const totals = calculateEntryTotals(entry);
      const metode = entry.metodePembayaran || 'LS';
      rows.push([
        i + 1,
        metode,
        entry.noSpm || '-',
        metode === 'UP' ? entry.noSpby || '-' : '-',
        metode === 'UP' ? entry.noKuitansi || '-' : '-',
        entry.namaPelaksana,
        entry.nipNik || '-',
        formatJabatanGolongan(entry),
        formatSppdLabel(entry),
        entry.tujuan,
        entry.uraianPenugasan,
        entry.tanggalMulai,
        entry.tanggalSelesai,
        totals.lamaHari,
        useFormulas ? totals.uangHarianTotal : formatRupiahNumber(totals.uangHarianTotal),
        useFormulas ? totals.transportasiTotal : formatRupiahNumber(totals.transportasiTotal),
        useFormulas ? totals.hotelTotal : formatRupiahNumber(totals.hotelTotal),
        useFormulas ? totals.biayaLainnyaTotal : formatRupiahNumber(totals.biayaLainnyaTotal),
        useFormulas
          ? `=SUM(O${rowNum}:R${rowNum})`
          : formatRupiahNumber(totals.totalBiaya),
        entry.statusBukti,
      ]);
    } else {
      rows.push([
        i + 1,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        useFormulas ? `=IF(AND(L${rowNum}<>"",M${rowNum}<>""),M${rowNum}-L${rowNum}+1,0)` : 0,
        '',
        '',
        '',
        '',
        useFormulas ? `=SUM(O${rowNum}:R${rowNum})` : 0,
        '',
      ]);
    }
  }

  const summary = calculateSummary(entries, meta.danaCair);
  const totalRowIdx = endSheetRow + 1;

  rows.push([
    'TOTAL KESELURUHAN',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    useFormulas ? `=SUM(N${startSheetRow}:N${endSheetRow})` : summary.totalHari,
    useFormulas ? `=SUM(O${startSheetRow}:O${endSheetRow})` : formatRupiahNumber(summary.totalUangHarian),
    useFormulas ? `=SUM(P${startSheetRow}:P${endSheetRow})` : formatRupiahNumber(summary.totalTransportasi),
    useFormulas ? `=SUM(Q${startSheetRow}:Q${endSheetRow})` : formatRupiahNumber(summary.totalHotel),
    useFormulas ? `=SUM(R${startSheetRow}:R${endSheetRow})` : formatRupiahNumber(summary.totalBiayaLainnya),
    useFormulas ? `=SUM(S${startSheetRow}:S${endSheetRow})` : formatRupiahNumber(summary.totalRealisasi),
    '',
  ]);

  rows.push(padRow([]));

  const summaryRow = (label: string, val: string | number) => {
    const r = padRow([]);
    r[15] = label;
    r[18] = val;
    return r;
  };

  rows.push(summaryRow('RINGKASAN REALISASI AKUN 524111', ''));
  rows.push(summaryRow('Jumlah Pelaksana / Penerima', summary.jumlahPelaksana));
  rows.push(
    summaryRow(
      'Total Hari Perjalanan',
      useFormulas ? `=N${totalRowIdx}` : summary.totalHari
    )
  );
  rows.push(
    summaryRow(
      'Total Realisasi Akun 524111 (Rp)',
      useFormulas ? `=S${totalRowIdx}` : formatRupiahNumber(summary.totalRealisasi)
    )
  );

  rows.push(padRow([]));

  const sigRow = (left: string, right: string) => {
    const r = padRow([]);
    r[2] = left;
    r[15] = right;
    return r;
  };

  const leftSig = getLeftSignatoryInfo(meta);
  const rightSig = getRightSignatoryInfo(meta);

  rows.push(
    sigRow(
      'Mengetahui / Menyetujui,',
      `${meta.kotaPelaporan || OFFICIAL_KOTA}, ${meta.tanggalPelaporan || '[Tanggal Pelaporan]'}`
    )
  );
  rows.push(sigRow(leftSig.title, rightSig.title));
  rows.push(padRow([]));
  rows.push(padRow([]));
  rows.push(padRow([]));
  rows.push(
    sigRow(
      leftSig.nama
        ? `( ${leftSig.nama} )`
        : '( .................................................... )',
      rightSig.nama
        ? `( ${rightSig.nama} )`
        : '( .................................................... )'
    )
  );
  rows.push(
    sigRow(
      leftSig.nip
        ? `NIP. ${leftSig.nip}`
        : 'NIP. ..............................................',
      rightSig.nip
        ? `NIP. ${rightSig.nip}`
        : 'NIP. ..............................................'
    )
  );

  return rows;
}

export function serializeToCsv(entries: PerjadinEntry[], meta: RekapitulasiMeta): string {
  const matrix = buildTemplateMatrix(entries, meta, { useFormulas: false, minRows: 10 });
  return matrix
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell ?? '');
          if (s.includes(',') || s.includes('"') || s.includes('\n')) {
            return `"${s.replace(/"/g, '""')}"`;
          }
          return s;
        })
        .join(',')
    )
    .join('\r\n');
}

export function formatTanggalTugasLabel(entry: PerjadinEntry): string {
  if (entry.tanggalMulai && entry.tanggalSelesai && entry.tanggalMulai !== entry.tanggalSelesai) {
    return `${entry.tanggalMulai} s.d. ${entry.tanggalSelesai}`;
  }
  return entry.tanggalMulai || entry.tanggalSelesai || '-';
}

export function buildTranslok524113Matrix(
  entries: PerjadinEntry[],
  meta: RekapitulasiMeta,
  options: { useFormulas?: boolean; minRows?: number } = {}
): (string | number)[][] {
  const { useFormulas = false, minRows = 10 } = options;
  const totalRowsCount = Math.max(minRows, entries.length);
  const rows: (string | number)[][] = [];

  const padRow = (cells: (string | number)[]) => {
    const out = [...cells];
    while (out.length < 16) out.push('');
    return out.slice(0, 16);
  };

  // Row 1-5
  rows.push(padRow(['REKAPITULASI BIAYA PERJALANAN DINAS TRANSPORTASI LOKAL (AKUN 524113)']));
  rows.push(
    padRow([
      `${meta.kementerian || OFFICIAL_KEMENTERIAN} | ${meta.satker || OFFICIAL_SATKER} (Kode Satker: ${meta.kodeSatker || OFFICIAL_KODE_SATKER})`,
    ])
  );
  rows.push(
    padRow([`Unit Kerja / Pengelola : ${meta.unitKerja || OFFICIAL_UNIT_KERJA}`])
  );
  rows.push(padRow(['Kode Akun : 524113 - Belanja Perjalanan Dinas Dalam Kota']));
  rows.push(padRow([`Periode Laporan : ${meta.periodeLaporan || '[Isi Bulan / Tahun]'}`]));

  // Row 6: Headers (16 columns: A..P)
  rows.push([...TRANSLOK_524113_HEADERS]);

  // Data rows start at 1-indexed sheet row 7
  const startSheetRow = 7;
  const endSheetRow = startSheetRow + totalRowsCount - 1;

  for (let i = 0; i < totalRowsCount; i++) {
    const rowNum = startSheetRow + i;
    const entry = entries[i];
    if (entry) {
      const b = getEntryTranslokBreakdown(entry);
      const metode = entry.metodePembayaran || 'LS';
      rows.push([
        i + 1,
        metode,
        entry.noSpm || '-',
        metode === 'UP' ? entry.noSpby || '-' : '-',
        metode === 'UP' ? entry.noKuitansi || '-' : '-',
        entry.namaPelaksana,
        entry.nipNik || '-',
        formatJabatanGolongan(entry),
        formatSppdLabel(entry),
        entry.tujuan || '-',
        entry.uraianPenugasan || '-',
        formatTanggalTugasLabel(entry),
        b.lamaHari,
        useFormulas ? b.tarifTranslok : formatRupiahNumber(b.tarifTranslok),
        useFormulas ? `=M${rowNum}*N${rowNum}` : formatRupiahNumber(b.totalTranslok),
        entry.statusBukti,
      ]);
    } else {
      rows.push([
        i + 1,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        0,
        '',
        useFormulas ? `=M${rowNum}*N${rowNum}` : 0,
        '',
      ]);
    }
  }

  const summary = calculateTranslok524113Summary(entries);
  const totalRowIdx = endSheetRow + 1;

  rows.push([
    'TOTAL KESELURUHAN AKUN 524113',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    useFormulas ? `=SUM(M${startSheetRow}:M${endSheetRow})` : summary.totalKaliHari,
    '',
    useFormulas ? `=SUM(O${startSheetRow}:O${endSheetRow})` : formatRupiahNumber(summary.totalRealisasi),
    '',
  ]);

  rows.push(padRow([]));

  const summaryRow = (label: string, val: string | number) => {
    const r = padRow([]);
    r[11] = label;
    r[14] = val;
    return r;
  };

  rows.push(summaryRow('RINGKASAN REALISASI AKUN 524113', ''));
  rows.push(summaryRow('Jumlah Pelaksana / Penerima', summary.jumlahPelaksana));
  rows.push(
    summaryRow(
      'Total Realisasi Translok 524113 (Rp)',
      useFormulas ? `=O${totalRowIdx}` : formatRupiahNumber(summary.totalRealisasi)
    )
  );

  rows.push(padRow([]));

  const sigRow = (left: string, right: string) => {
    const r = padRow([]);
    r[2] = left;
    r[12] = right;
    return r;
  };

  const leftSig = getLeftSignatoryInfo(meta);
  const rightSig = getRightSignatoryInfo(meta);

  rows.push(
    sigRow(
      'Mengetahui / Menyetujui,',
      `${meta.kotaPelaporan || OFFICIAL_KOTA}, ${meta.tanggalPelaporan || '[Tanggal Pelaporan]'}`
    )
  );
  rows.push(sigRow(leftSig.title, rightSig.title));
  rows.push(padRow([]));
  rows.push(padRow([]));
  rows.push(padRow([]));
  rows.push(
    sigRow(
      leftSig.nama
        ? `( ${leftSig.nama} )`
        : '( .................................................... )',
      rightSig.nama
        ? `( ${rightSig.nama} )`
        : '( .................................................... )'
    )
  );
  rows.push(
    sigRow(
      leftSig.nip
        ? `NIP. ${leftSig.nip}`
        : 'NIP. ..............................................',
      rightSig.nip
        ? `NIP. ${rightSig.nip}`
        : 'NIP. ..............................................'
    )
  );

  return rows;
}

export function serializeTranslok524113Csv(
  entries: PerjadinEntry[],
  meta: RekapitulasiMeta
): string {
  const matrix = buildTranslok524113Matrix(entries, meta, {
    useFormulas: false,
    minRows: 10,
  });
  return matrix
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell ?? '');
          if (s.includes(',') || s.includes('"') || s.includes('\n')) {
            return `"${s.replace(/"/g, '""')}"`;
          }
          return s;
        })
        .join(',')
    )
    .join('\r\n');
}

export function buildDetailSheetMatrix(entries: PerjadinEntry[]): (string | number | boolean)[][] {
  const header = [...DETAIL_SHEET_HEADERS];
  const rows = entries.map((e) => [
    e.id,
    e.noSpm,
    e.kodeAkun,
    e.noSuratTugas,
    e.tglSuratTugas,
    e.uraianPenugasan,
    e.namaPelaksana,
    e.nipNik,
    e.pangkatGolongan,
    e.jabatan,
    e.asal,
    e.tujuan,
    e.tanggalMulai,
    e.tanggalSelesai,
    e.lamaHari,
    e.tarifUangHarian,
    e.uangRepresentasi,
    e.namaHotel,
    e.jumlahMalam,
    e.tarifHotelPerMalam,
    e.tanpaHotelPersen30 ? 'TRUE' : 'FALSE',
    e.biayaHotelManual === null ? '' : e.biayaHotelManual,
    e.modaBerangkat,
    e.ruteBerangkat,
    e.kodeBookingBerangkat,
    e.tiketBerangkat,
    e.taksiAsal,
    e.modaPulang,
    e.rutePulang,
    e.kodeBookingPulang,
    e.tiketPulang,
    e.taksiTujuan,
    e.translok,
    e.dpr,
    e.statusBukti,
    e.catatan,
    e.rekapMassalTranslok ? 'TRUE' : 'FALSE',
    e.updatedAt,
    e.tarifTranslok ?? 0,
    e.metodePembayaran || 'LS',
    e.noSpby || '',
    e.noKuitansi || '',
  ]);
  return [header, ...rows];
}

export function parseDetailSheetMatrix(rows: unknown[][]): PerjadinEntry[] {
  if (!Array.isArray(rows) || rows.length < 2) return [];
  const entries: PerjadinEntry[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const nama = String(r[6] ?? '').trim();
    if (!nama) continue;
    const manualHotelRaw = String(r[21] ?? '').trim();
    const metodeRaw = String(r[39] ?? '').trim().toUpperCase();
    entries.push({
      id: String(r[0] || `perjadin_${i}`),
      noSpm: String(r[1] ?? ''),
      kodeAkun: String(r[2] ?? ''),
      noSuratTugas: String(r[3] ?? ''),
      tglSuratTugas: String(r[4] ?? ''),
      uraianPenugasan: String(r[5] ?? ''),
      namaPelaksana: nama,
      nipNik: String(r[7] ?? ''),
      pangkatGolongan: String(r[8] ?? ''),
      jabatan: String(r[9] ?? ''),
      asal: String(r[10] ?? ''),
      tujuan: String(r[11] ?? ''),
      tanggalMulai: String(r[12] ?? ''),
      tanggalSelesai: String(r[13] ?? ''),
      lamaHari: parseNumericCell(r[14]),
      tarifUangHarian: parseNumericCell(r[15]),
      uangRepresentasi: parseNumericCell(r[16]),
      namaHotel: String(r[17] ?? ''),
      jumlahMalam: parseNumericCell(r[18]),
      tarifHotelPerMalam: parseNumericCell(r[19]),
      tanpaHotelPersen30: String(r[20] ?? '').toUpperCase() === 'TRUE',
      biayaHotelManual: manualHotelRaw === '' ? null : parseNumericCell(manualHotelRaw),
      modaBerangkat: (String(r[22] || 'Pesawat Udara') as PerjadinEntry['modaBerangkat']),
      ruteBerangkat: String(r[23] ?? ''),
      kodeBookingBerangkat: String(r[24] ?? ''),
      tiketBerangkat: parseNumericCell(r[25]),
      taksiAsal: parseNumericCell(r[26]),
      modaPulang: (String(r[27] || 'Pesawat Udara') as PerjadinEntry['modaPulang']),
      rutePulang: String(r[28] ?? ''),
      kodeBookingPulang: String(r[29] ?? ''),
      tiketPulang: parseNumericCell(r[30]),
      taksiTujuan: parseNumericCell(r[31]),
      translok: parseNumericCell(r[32]),
      dpr: parseNumericCell(r[33]),
      statusBukti: (String(r[34] || 'Lengkap / Lunas') as StatusBukti),
      catatan: String(r[35] ?? ''),
      rekapMassalTranslok: String(r[36] ?? '').toUpperCase() === 'TRUE',
      updatedAt: String(r[37] || new Date().toISOString()),
      tarifTranslok: parseNumericCell(r[38]),
      metodePembayaran: metodeRaw === 'UP' ? 'UP' : 'LS',
      noSpby: String(r[40] ?? ''),
      noKuitansi: String(r[41] ?? ''),
    });
  }
  return entries;
}

export function parseTemplateSheetMatrix(rows: unknown[][]): {
  entries: PerjadinEntry[];
  metaPartial: Partial<RekapitulasiMeta>;
} {
  const metaPartial: Partial<RekapitulasiMeta> = {};
  const entries: PerjadinEntry[] = [];
  let idxMetode = -1;
  let idxSpm = -1;
  let idxSpby = -1;
  let idxKuitansi = -1;
  let idxNama = 1;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || [];
    const first = String(row[0] ?? '').trim();
    if (first === 'No') {
      const headers = row.map((c) => String(c ?? '').trim().toLowerCase());
      idxMetode = headers.findIndex((h) => h === 'metode');
      idxSpm = headers.findIndex((h) => h.includes('spm'));
      idxSpby = headers.findIndex((h) => h.includes('spby'));
      idxKuitansi = headers.findIndex((h) => h.includes('kuitansi'));
      const foundNama = headers.findIndex((h) => h.includes('nama pelaksana'));
      idxNama = foundNama >= 0 ? foundNama : 1;
      continue;
    }
    if (first.startsWith('Unit Kerja / Divisi') || first.startsWith('Unit Kerja / Pengelola')) {
      metaPartial.unitKerja = first.split(':').slice(1).join(':').trim();
    } else if (first.startsWith('Periode Laporan')) {
      metaPartial.periodeLaporan = first.split(':').slice(1).join(':').trim();
    }

    const col11 = String(row[11] ?? '').trim();
    const col12 = String(row[12] ?? '').trim();
    const col15 = String(row[15] ?? '').trim();
    if (col15.startsWith('Total Dana Cair')) {
      metaPartial.danaCair = parseNumericCell(row[18]);
    } else if (col12.startsWith('Total Dana Cair')) {
      metaPartial.danaCair = parseNumericCell(row[15]);
    } else if (col11.startsWith('Total Dana Cair')) {
      metaPartial.danaCair = parseNumericCell(row[14]);
    }

    if (/^\d+$/.test(first) && String(row[idxNama] ?? '').trim()) {
      const metodeRaw = idxMetode >= 0 ? String(row[idxMetode] ?? '').trim().toUpperCase() : 'LS';
      const noSpm = idxSpm >= 0 ? String(row[idxSpm] ?? '').trim() : '';
      const noSpby = idxSpby >= 0 ? String(row[idxSpby] ?? '').trim() : '';
      const noKuitansi = idxKuitansi >= 0 ? String(row[idxKuitansi] ?? '').trim() : '';
      const namaPelaksana = String(row[idxNama] ?? '').trim();
      const nipNik = String(row[idxNama + 1] ?? '').trim();
      const jabGol = String(row[idxNama + 2] ?? '').split('/').map((s) => s.trim());
      const sppdRaw = String(row[idxNama + 3] ?? '').trim();
      const sppdMatch = sppdRaw.match(/^(.+?)\s*\((.+)\)$/);
      const tujuan = String(row[idxNama + 4] ?? '').trim();
      const uraian = String(row[idxNama + 5] ?? '').trim();
      const tglMulai = String(row[idxNama + 6] ?? '').trim();
      const tglSelesai = String(row[idxNama + 7] ?? '').trim();
      const lamaHari = parseNumericCell(row[idxNama + 8]);
      const uangHarianTotal = parseNumericCell(row[idxNama + 9]);
      const transTotal = parseNumericCell(row[idxNama + 10]);
      const hotelTotal = parseNumericCell(row[idxNama + 11]);
      const lainnyaTotal = parseNumericCell(row[idxNama + 12]);
      const statusRaw = (String(row[idxNama + 14] ?? '').trim() || 'Lengkap / Lunas') as StatusBukti;

      entries.push(
        createEmptyEntry({
          id: `sheet_row_${i + 1}_${namaPelaksana.slice(0, 6)}`,
          metodePembayaran: metodeRaw === 'UP' ? 'UP' : 'LS',
          noSpm: noSpm === '-' ? '' : noSpm,
          noSpby: noSpby === '-' ? '' : noSpby,
          noKuitansi: noKuitansi === '-' ? '' : noKuitansi,
          namaPelaksana,
          nipNik: nipNik === '-' ? '' : nipNik,
          jabatan: jabGol[0] || '',
          pangkatGolongan: jabGol[1] || '',
          noSuratTugas: sppdMatch ? sppdMatch[1].trim() : sppdRaw,
          tglSuratTugas: sppdMatch ? sppdMatch[2].trim() : '',
          tujuan,
          uraianPenugasan: uraian,
          tanggalMulai: tglMulai,
          tanggalSelesai: tglSelesai,
          lamaHari,
          tarifUangHarian: lamaHari > 0 ? Math.round(uangHarianTotal / lamaHari) : uangHarianTotal,
          uangRepresentasi:
            lamaHari > 0
              ? uangHarianTotal - Math.round(uangHarianTotal / lamaHari) * lamaHari
              : 0,
          tiketBerangkat: transTotal,
          tiketPulang: 0,
          biayaHotelManual: hotelTotal,
          dpr: lainnyaTotal,
          statusBukti: statusRaw,
        })
      );
    }
  }

  return { entries, metaPartial };
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{15,}$/.test(trimmed)) return trimmed;
  return null;
}

export const INITIAL_SEED_META: RekapitulasiMeta = {
  kementerian: OFFICIAL_KEMENTERIAN,
  satker: OFFICIAL_SATKER,
  kodeSatker: OFFICIAL_KODE_SATKER,
  unitKerja: OFFICIAL_UNIT_KERJA,
  periodeLaporan: 'Desember 2026',
  danaCair: 0,
  kotaPelaporan: OFFICIAL_KOTA,
  tanggalPelaporan: '05 Desember 2026',
  namaKpa: '',
  nipKpa: '',
  namaPpk: '',
  nipPpk: '',
  namaPpk2: '',
  nipPpk2: '',
  namaBendahara: '',
  nipBendahara: '',
  namaBpp: '',
  nipBpp: '',
  jabatanKiri: 'PPK',
  jabatanKanan: 'Bendahara',
};

export const INITIAL_SEED_ENTRIES: PerjadinEntry[] = [
  createEmptyEntry({
    id: 'seed_budi_1',
    noSpm: '03050T',
    kodeAkun: '524111',
    noSuratTugas: '094/123/SPPD/2026',
    tglSuratTugas: '01 Des 2026',
    uraianPenugasan: 'Rapat Koordinasi Nasional',
    namaPelaksana: 'Budi Santoso',
    nipNik: '198805122015031002',
    pangkatGolongan: 'III.c',
    jabatan: 'Analis Kebijakan',
    asal: 'Batam',
    tujuan: 'Tanjungpinang',
    tanggalMulai: '2026-12-02',
    tanggalSelesai: '2026-12-04',
    lamaHari: 3,
    tarifUangHarian: 530000,
    uangRepresentasi: 0,
    namaHotel: 'Hotel Aston Tanjungpinang',
    jumlahMalam: 2,
    tarifHotelPerMalam: 900000,
    tanpaHotelPersen30: false,
    biayaHotelManual: null,
    modaBerangkat: 'Kapal Laut',
    ruteBerangkat: 'Batam - Tanjungpinang',
    kodeBookingBerangkat: 'KAI-8821A',
    tiketBerangkat: 1225000,
    taksiAsal: 150000,
    modaPulang: 'Kapal Laut',
    rutePulang: 'Tanjungpinang - Batam',
    kodeBookingPulang: 'KAI-8829B',
    tiketPulang: 1225000,
    taksiTujuan: 150000,
    translok: 0,
    dpr: 0,
    statusBukti: 'Lengkap / Lunas',
    catatan: 'Boarding pass dan bill hotel lengkap',
  }),
];

export const INITIAL_TRANSLOK_524113_SEEDS: PerjadinEntry[] = [
  createEmptyTranslokEntry({
    id: 'seed_translok_1',
    noSpm: '03051T',
    kodeAkun: '524113',
    noSuratTugas: '094/145/ST/2026',
    tglSuratTugas: '02 Des 2026',
    uraianPenugasan: 'Koordinasi Penyusunan Dokumen Anggaran di Kementerian Keuangan',
    namaPelaksana: 'Siti Aminah',
    nipNik: '199004182018012002',
    pangkatGolongan: 'III.b',
    jabatan: 'Penyusun Program Anggaran',
    asal: 'Kantor Pusat',
    tujuan: 'Kemenkeu (Dalam Kota)',
    tanggalMulai: '2026-12-03',
    tanggalSelesai: '2026-12-04',
    lamaHari: 2,
    tarifTranslok: 150000,
    translok: 300000,
    statusBukti: 'Lengkap / Lunas',
    catatan: 'Surat tugas dan daftar hadir lengkap',
  }),
  createEmptyTranslokEntry({
    id: 'seed_translok_2',
    noSpm: '03051T',
    kodeAkun: '524113',
    noSuratTugas: '094/145/ST/2026',
    tglSuratTugas: '02 Des 2026',
    uraianPenugasan: 'Koordinasi Penyusunan Dokumen Anggaran di Kementerian Keuangan',
    namaPelaksana: 'Ahmad Fauzi',
    nipNik: '199211072019031004',
    pangkatGolongan: 'III.a',
    jabatan: 'Analis Anggaran',
    asal: 'Kantor Pusat',
    tujuan: 'Kemenkeu (Dalam Kota)',
    tanggalMulai: '2026-12-03',
    tanggalSelesai: '2026-12-04',
    lamaHari: 2,
    tarifTranslok: 150000,
    translok: 300000,
    statusBukti: 'Menunggu Kwitansi',
    catatan: 'Menunggu tanda terima daftar nominatif',
  }),
  createEmptyTranslokEntry({
    id: 'seed_translok_3_up',
    metodePembayaran: 'UP',
    noSpm: '',
    noSpby: '015/SPBy/XII/2026',
    noKuitansi: 'KWT-001/XII/2026',
    kodeAkun: '524113',
    noSuratTugas: '094/152/ST/2026',
    tglSuratTugas: '03 Des 2026',
    uraianPenugasan: 'Konsultasi Teknis e-Monev Bappenas',
    namaPelaksana: 'Dewi Lestari',
    nipNik: '199306122020122005',
    pangkatGolongan: 'III.b',
    jabatan: 'Perencana Pertama',
    asal: 'Kantor Pusat',
    tujuan: 'Bappenas (Dalam Kota)',
    tanggalMulai: '2026-12-03',
    tanggalSelesai: '2026-12-03',
    lamaHari: 1,
    tarifTranslok: 150000,
    translok: 150000,
    statusBukti: 'Lengkap / Lunas',
    catatan: 'Dibayar via UP dengan SPBy dan Kuitansi',
  }),
];
