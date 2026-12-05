export type StatusBukti =
  | 'Lengkap / Lunas'
  | 'Menunggu Kwitansi'
  | 'Dalam Proses Verifikasi'
  | 'Belum Lengkap';

export type ModaTransportasi =
  | 'Pesawat Udara'
  | 'Kereta Api'
  | 'Kendaraan Dinas'
  | 'Travel / Bus'
  | 'Kapal Laut'
  | 'Lainnya';

export type KodeAkunPerjadin = '524111' | '524113' | string;

export type MetodePembayaran = 'LS' | 'UP';

export interface PerjadinEntry {
  id: string;
  // Step 1: Data Umum
  rekapMassalTranslok: boolean;
  metodePembayaran: MetodePembayaran;
  noSpm: string;
  noSpby: string;
  noKuitansi: string;
  kodeAkun: KodeAkunPerjadin;
  noSuratTugas: string;
  tglSuratTugas: string;
  uraianPenugasan: string;
  namaPelaksana: string;
  nipNik: string;
  pangkatGolongan: string;
  jabatan: string;
  asal: string;
  tujuan: string;
  tanggalMulai: string; // YYYY-MM-DD
  tanggalSelesai: string; // YYYY-MM-DD

  // Step 2: Uang Harian
  lamaHari: number;
  tarifUangHarian: number;
  uangRepresentasi: number;

  // Step 3: Hotel
  namaHotel: string;
  jumlahMalam: number;
  tarifHotelPerMalam: number;
  tanpaHotelPersen30: boolean;
  biayaHotelManual: number | null;

  // Step 4: Berangkat
  modaBerangkat: ModaTransportasi;
  ruteBerangkat: string;
  kodeBookingBerangkat: string;
  tiketBerangkat: number;
  taksiAsal: number;

  // Step 5: Pulang
  modaPulang: ModaTransportasi;
  rutePulang: string;
  kodeBookingPulang: string;
  tiketPulang: number;
  taksiTujuan: number;

  // Step 6: DPR, Translok, & Total
  tarifTranslok?: number; // Tarif per hari/kali untuk Akun 524113
  translok: number;
  dpr: number;
  statusBukti: StatusBukti;
  catatan: string;
  updatedAt: string;
}

export type JabatanPenandatanganKiri = 'PPK' | 'KPA';
export type JabatanPenandatanganKanan = 'Bendahara' | 'BPP';

export interface SignatoryOption {
  id: string;
  label: string;
  nama: string;
  nip: string;
  jabatan?: JabatanPenandatanganKanan;
}

export interface RekapitulasiMeta {
  kementerian?: string;
  satker?: string;
  kodeSatker?: string;
  unitKerja: string;
  periodeLaporan: string;
  danaCair: number;
  kotaPelaporan: string;
  tanggalPelaporan: string;
  namaKpa: string;
  nipKpa: string;
  namaPpk?: string;
  nipPpk?: string;
  namaPpk2?: string;
  nipPpk2?: string;
  namaBendahara: string;
  nipBendahara: string;
  namaBpp?: string;
  nipBpp?: string;
  jabatanKiri?: JabatanPenandatanganKiri;
  jabatanKanan?: JabatanPenandatanganKanan;
}

export interface EntryTotals {
  lamaHari: number;
  uangHarianTotal: number;
  transportasiTotal: number;
  hotelTotal: number;
  biayaLainnyaTotal: number;
  totalBiaya: number;
}

export interface RekapitulasiSummary {
  jumlahPelaksana: number;
  totalHari: number;
  totalUangHarian: number;
  totalTransportasi: number;
  totalHotel: number;
  totalBiayaLainnya: number;
  totalRealisasi: number;
  danaCair: number;
  selisih: number; // danaCair - totalRealisasi
}

export interface SpreadsheetConnection {
  spreadsheetId: string;
  title: string;
  url: string;
  lastSyncedAt: string | null;
}

export type UserRole = 'admin' | 'operator' | 'viewer';

export type UserApprovalStatus = 'pending' | 'approved' | 'suspended';

export interface UserAccessRecord {
  id: string;
  email: string;
  displayName: string;
  nipNik: string;
  jabatan: string;
  role: UserRole;
  status: UserApprovalStatus;
  requestedRole?: 'operator' | 'viewer';
  requestedByUid?: string;
  approvedBy: string;
  createdAt?: string;
  updatedAt?: string;
}

