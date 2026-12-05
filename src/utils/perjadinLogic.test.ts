import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDetailSheetMatrix,
  buildTemplateMatrix,
  buildTranslok524113Matrix,
  calculateDurationDays,
  calculateEntryTotals,
  calculateSummary,
  calculateTranslok524113Summary,
  copySharedAssignmentFields,
  createEmptyEntry,
  createEmptyTranslokEntry,
  DEFAULT_BENDAHARA_BPP_OPTIONS,
  DEFAULT_PPK_OPTIONS,
  extractSpreadsheetId,
  formatJabatanKiriLabel,
  formatTanggalIndonesia,
  getLeftSignatoryInfo,
  getRightSignatoryInfo,
  INITIAL_SEED_ENTRIES,
  INITIAL_SEED_META,
  INITIAL_TRANSLOK_524113_SEEDS,
  OFFICIAL_KEMENTERIAN,
  OFFICIAL_KODE_SATKER,
  OFFICIAL_KOTA,
  OFFICIAL_SATKER,
  OFFICIAL_UNIT_KERJA,
  parseDetailSheetMatrix,
  parseNumericCell,
  parseTanggalIndonesiaToIso,
  parseTemplateSheetMatrix,
  sanitizeOfficialMeta,
  serializeToCsv,
  serializeTranslok524113Csv,
  validateStep1,
} from './perjadinLogic';

test('calculateDurationDays counts inclusive travel days', () => {
  assert.equal(calculateDurationDays('2026-12-02', '2026-12-04'), 3);
  assert.equal(calculateDurationDays('2026-12-02', '2026-12-02'), 1);
  assert.equal(calculateDurationDays('2026-12-05', '2026-12-04'), 0);
  assert.equal(calculateDurationDays('', '2026-12-04'), 0);
});

test('calculateEntryTotals matches the exact template row example (6,140,000)', () => {
  const seed = INITIAL_SEED_ENTRIES[0];
  const totals = calculateEntryTotals(seed);
  assert.equal(totals.lamaHari, 3);
  assert.equal(totals.uangHarianTotal, 1_590_000);
  assert.equal(totals.transportasiTotal, 2_450_000);
  assert.equal(totals.hotelTotal, 1_800_000);
  assert.equal(totals.biayaLainnyaTotal, 300_000);
  assert.equal(totals.totalBiaya, 6_140_000);
});

test('calculateSummary computes panjar difference accurately', () => {
  const summary = calculateSummary(INITIAL_SEED_ENTRIES, 10_000_000);
  assert.equal(summary.jumlahPelaksana, 1);
  assert.equal(summary.totalHari, 3);
  assert.equal(summary.totalRealisasi, 6_140_000);
  assert.equal(summary.selisih, 3_860_000);
});

test('tanpaHotelPersen30 calculates 30% of hotel rate', () => {
  const entry = createEmptyEntry({
    jumlahMalam: 2,
    tarifHotelPerMalam: 1_000_000,
    tanpaHotelPersen30: true,
    biayaHotelManual: null,
  });
  const totals = calculateEntryTotals(entry);
  assert.equal(totals.hotelTotal, 600_000);
});

test('serializeToCsv matches exact template headers including Metode, SPM, SPBy, Kuitansi, and Akun 524111 summary rows', () => {
  const csv = serializeToCsv(INITIAL_SEED_ENTRIES, INITIAL_SEED_META);
  const lines = csv.split('\r\n');
  assert.ok(lines[0].startsWith('REKAPITULASI BIAYA PERJALANAN DINAS (PERJADIN)'));
  assert.ok(lines[4].includes('No,Metode,No. SPM,No. SPBy,No. Kuitansi,Nama Pelaksana,NIP / NIK,Jabatan / Golongan'));
  assert.ok(lines[5].includes('1,LS,03050T,-,-,Budi Santoso'));
  assert.ok(lines[5].includes('"1,590,000","2,450,000","1,800,000","300,000","6,140,000"'));
  assert.ok(lines.some((l) => l.includes('TOTAL KESELURUHAN') && l.includes('"6,140,000"')));
  assert.ok(lines.some((l) => l.includes('RINGKASAN REALISASI AKUN 524111')));
  assert.ok(lines.some((l) => l.includes('Total Realisasi Akun 524111 (Rp)') && l.includes('"6,140,000"')));
});

test('buildDetailSheetMatrix and parseDetailSheetMatrix round-trip cleanly including UP fields and tarifTranslok', () => {
  const combined = [...INITIAL_SEED_ENTRIES, ...INITIAL_TRANSLOK_524113_SEEDS];
  const matrix = buildDetailSheetMatrix(combined);
  const parsed = parseDetailSheetMatrix(matrix);
  assert.equal(parsed.length, 4);
  assert.equal(parsed[0].metodePembayaran, 'LS');
  assert.equal(parsed[0].noSpm, '03050T');
  assert.equal(parsed[0].namaPelaksana, 'Budi Santoso');
  assert.equal(parsed[0].tiketBerangkat, 1_225_000);
  assert.equal(parsed[0].taksiAsal, 150_000);
  assert.equal(parsed[1].kodeAkun, '524113');
  assert.equal(parsed[1].tarifTranslok, 150_000);
  assert.equal(parsed[1].translok, 300_000);
  assert.equal(parsed[3].metodePembayaran, 'UP');
  assert.equal(parsed[3].noSpm, '');
  assert.equal(parsed[3].noSpby, '015/SPBy/XII/2026');
  assert.equal(parsed[3].noKuitansi, 'KWT-001/XII/2026');
  assert.equal(parsed[3].namaPelaksana, 'Dewi Lestari');
});

test('buildTemplateMatrix and parseTemplateSheetMatrix fallback parser preserve SPM, SPBy, and Kuitansi', () => {
  const upEntry = createEmptyEntry({
    id: 'up_test_1',
    metodePembayaran: 'UP',
    noSpm: '',
    noSpby: '099/SPBy/XII/2026',
    noKuitansi: 'KWT-099/XII/2026',
    namaPelaksana: 'Rina Sari',
    tujuan: 'Surabaya',
    uraianPenugasan: 'Monitoring Keuangan',
  });
  const matrix = buildTemplateMatrix(
    [...INITIAL_SEED_ENTRIES, upEntry],
    INITIAL_SEED_META,
    {
      useFormulas: false,
      minRows: 10,
    }
  );
  const { entries, metaPartial } = parseTemplateSheetMatrix(matrix);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].metodePembayaran, 'LS');
  assert.equal(entries[0].noSpm, '03050T');
  assert.equal(entries[0].namaPelaksana, 'Budi Santoso');
  assert.equal(entries[1].metodePembayaran, 'UP');
  assert.equal(entries[1].noSpm, '');
  assert.equal(entries[1].noSpby, '099/SPBy/XII/2026');
  assert.equal(entries[1].noKuitansi, 'KWT-099/XII/2026');
  assert.equal(metaPartial.periodeLaporan, 'Desember 2026');
});

test('Akun 524113 helpers compute summary, matrix formulas, and CSV cleanly including UP entries', () => {
  const summary = calculateTranslok524113Summary(INITIAL_TRANSLOK_524113_SEEDS);
  assert.equal(summary.jumlahPelaksana, 3);
  assert.equal(summary.totalKaliHari, 5);
  assert.equal(summary.rataRataTarif, 150_000);
  assert.equal(summary.totalRealisasi, 750_000);
  assert.equal(summary.jumlahSpm, 1);
  assert.equal(summary.completeCount, 2);

  const formulaMatrix = buildTranslok524113Matrix(
    INITIAL_TRANSLOK_524113_SEEDS,
    INITIAL_SEED_META,
    { useFormulas: true, minRows: 10 }
  );
  assert.equal(formulaMatrix[6][14], '=M7*N7');
  assert.equal(formulaMatrix[16][14], '=SUM(O7:O16)');

  const csv = serializeTranslok524113Csv(
    INITIAL_TRANSLOK_524113_SEEDS,
    INITIAL_SEED_META
  );
  assert.ok(csv.includes('REKAPITULASI BIAYA PERJALANAN DINAS TRANSPORTASI LOKAL (AKUN 524113)'));
  assert.ok(csv.includes('Kode Akun : 524113 - Belanja Perjalanan Dinas Dalam Kota'));
  assert.ok(csv.includes('1,LS,03051T,-,-,Siti Aminah'));
  assert.ok(csv.includes('3,UP,-,015/SPBy/XII/2026,KWT-001/XII/2026,Dewi Lestari'));
  assert.ok(csv.includes('"150,000","300,000"'));
  assert.ok(csv.includes('TOTAL KESELURUHAN AKUN 524113') && csv.includes('"750,000"'));

  const customTranslok = createEmptyTranslokEntry({
    lamaHari: 3,
    tarifTranslok: 170000,
  });
  const totals = calculateEntryTotals(customTranslok);
  assert.equal(totals.totalBiaya, 510_000);
  assert.equal(totals.uangHarianTotal, 0);
  assert.equal(totals.hotelTotal, 0);
});

test('copySharedAssignmentFields copies assignment metadata while keeping pelaksana identity', () => {
  const source = INITIAL_SEED_ENTRIES[0];
  const target = createEmptyEntry({
    id: 'p2',
    namaPelaksana: 'Ani Lestari',
    nipNik: '199001012019032001',
  });
  const copied = copySharedAssignmentFields(source, target);
  assert.equal(copied.namaPelaksana, 'Ani Lestari');
  assert.equal(copied.noSpm, '03050T');
  assert.equal(copied.tujuan, 'Tanjungpinang');
  assert.equal(copied.lamaHari, 3);
});

test('extractSpreadsheetId parses Google Sheets URLs and raw IDs', () => {
  assert.equal(
    extractSpreadsheetId(
      'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0'
    ),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(
    extractSpreadsheetId('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(extractSpreadsheetId('invalid'), null);
});

test('parseNumericCell handles formatted Indonesian and US numbers', () => {
  assert.equal(parseNumericCell('1,590,000'), 1_590_000);
  assert.equal(parseNumericCell('Rp 2.450.000'), 2_450_000);
  assert.equal(parseNumericCell(6140000), 6_140_000);
});

test('validateStep1 catches missing required fields for LS and UP payments', () => {
  const emptyLs = createEmptyEntry({
    metodePembayaran: 'LS',
    noSpm: '',
    namaPelaksana: '',
    tujuan: '',
    uraianPenugasan: '',
    tanggalMulai: '2026-12-05',
    tanggalSelesai: '2026-12-01',
  });
  const errsLs = validateStep1(emptyLs);
  assert.ok(errsLs.noSpm);
  assert.equal(errsLs.noSpby, undefined);
  assert.equal(errsLs.noKuitansi, undefined);
  assert.ok(errsLs.namaPelaksana);
  assert.ok(errsLs.tujuan);
  assert.ok(errsLs.uraianPenugasan);
  assert.ok(errsLs.tanggalSelesai);

  const emptyUp = createEmptyEntry({
    metodePembayaran: 'UP',
    noSpm: '',
    noSpby: '',
    noKuitansi: '',
    namaPelaksana: 'Dewi Lestari',
    tujuan: 'Tanjungpinang',
    uraianPenugasan: 'Koordinasi',
  });
  const errsUp = validateStep1(emptyUp);
  assert.equal(errsUp.noSpm, undefined);
  assert.ok(errsUp.noSpby);
  assert.ok(errsUp.noKuitansi);

  const validUp = createEmptyEntry({
    metodePembayaran: 'UP',
    noSpm: '',
    noSpby: '015/SPBy/XII/2026',
    noKuitansi: 'KWT-001/XII/2026',
    namaPelaksana: 'Dewi Lestari',
    tujuan: 'Tanjungpinang',
    uraianPenugasan: 'Koordinasi',
  });
  assert.deepEqual(validateStep1(validUp), {});
});

test('Official instansi defaults, dummy scrubbing, and PPK/KPA & Bendahara/BPP signatories render accurately', () => {
  assert.equal(formatTanggalIndonesia('2026-12-04'), '04 Desember 2026');
  assert.equal(formatTanggalIndonesia('2026-01-09'), '09 Januari 2026');
  assert.equal(parseTanggalIndonesiaToIso('04 Desember 2026'), '2026-12-04');
  assert.equal(parseTanggalIndonesiaToIso('9 Agustus 2026'), '2026-08-09');
  assert.equal(DEFAULT_PPK_OPTIONS.length, 2);
  assert.equal(DEFAULT_PPK_OPTIONS[0].nama, '');
  assert.equal(DEFAULT_BENDAHARA_BPP_OPTIONS[0].nama, '');

  assert.equal(INITIAL_SEED_META.kementerian, OFFICIAL_KEMENTERIAN);
  assert.equal(INITIAL_SEED_META.satker, OFFICIAL_SATKER);
  assert.equal(INITIAL_SEED_META.kodeSatker, OFFICIAL_KODE_SATKER);
  assert.equal(INITIAL_SEED_META.unitKerja, OFFICIAL_UNIT_KERJA);
  assert.equal(INITIAL_SEED_META.kotaPelaporan, OFFICIAL_KOTA);

  const scrubbed = sanitizeOfficialMeta({
    unitKerja: 'Biro Perencanaan & Keuangan / Subbagian Tata Usaha',
    kotaPelaporan: 'Jakarta',
    namaKpa: 'Drs. Hendra Wijaya, M.Si',
    nipKpa: '197504102000031001',
    namaBendahara: 'Siti Rahmawati, S.Ak',
    nipBendahara: '199108152018012003',
  });
  assert.equal(
    scrubbed.unitKerja,
    'Pangkalan PSDKP Kelas II Batam / Subbagian Tata Usaha'
  );
  assert.equal(scrubbed.kotaPelaporan, 'Batam');
  assert.equal(scrubbed.namaKpa, '');
  assert.equal(scrubbed.nipKpa, '');
  assert.equal(scrubbed.namaBendahara, '');
  assert.equal(scrubbed.nipBendahara, '');

  const scrubbedDuplicateBatam = sanitizeOfficialMeta({
    unitKerja: 'Pangkalan PSDKP Batam Kelas II Batam / Subbagian Tata Usaha',
  });
  assert.equal(
    scrubbedDuplicateBatam.unitKerja,
    'Pangkalan PSDKP Kelas II Batam / Subbagian Tata Usaha'
  );

  const bppMeta = sanitizeOfficialMeta({
    ...INITIAL_SEED_META,
    kotaPelaporan: 'Batam',
    tanggalPelaporan: formatTanggalIndonesia('2026-12-15'),
    jabatanKiri: 'PPK',
    namaPpk: 'Andi Saputra, S.Pi',
    nipPpk: '198501012010011001',
    jabatanKanan: 'BPP',
    namaBpp: 'Rina Marlina, S.Ak',
    nipBpp: '199202022019022002',
  });

  const mainCsv = serializeToCsv(INITIAL_SEED_ENTRIES, bppMeta);
  assert.ok(
    mainCsv.includes(
      'Kementerian Kelautan dan Perikanan — Ditjen PSDKP | Pangkalan PSDKP Batam (Kode Satker: 325156)'
    )
  );
  assert.ok(
    mainCsv.includes(
      'Unit Kerja / Pengelola : Pangkalan PSDKP Kelas II Batam / Subbagian Tata Usaha'
    )
  );
  assert.ok(mainCsv.includes('PPK Pangkalan PSDKP Kelas II Batam'));
  assert.ok(mainCsv.includes('Batam, 15 Desember 2026'));
  assert.ok(mainCsv.includes('BPP,'));
  assert.ok(mainCsv.includes('Andi Saputra, S.Pi'));
  assert.ok(mainCsv.includes('Rina Marlina, S.Ak'));

  const kpaMeta = sanitizeOfficialMeta({
    ...INITIAL_SEED_META,
    jabatanKiri: 'KPA',
    namaKpa: 'Bambang Suryono, M.Si',
    nipKpa: '197903032005011003',
    jabatanKanan: 'Bendahara',
    namaBendahara: 'Maya Sari, A.Md',
    nipBendahara: '199404042020122004',
  });
  assert.equal(formatJabatanKiriLabel(kpaMeta.jabatanKiri), 'KPA');
  assert.equal(getLeftSignatoryInfo(kpaMeta).title, 'Kuasa Pengguna Anggaran');
  assert.equal(getRightSignatoryInfo(kpaMeta).title, 'Bendahara Pengeluaran,');

  const translokCsv = serializeTranslok524113Csv(
    INITIAL_TRANSLOK_524113_SEEDS,
    kpaMeta
  );
  assert.ok(translokCsv.includes('Kuasa Pengguna Anggaran'));
  assert.ok(translokCsv.includes('Bendahara Pengeluaran,'));
  assert.ok(translokCsv.includes('Bambang Suryono, M.Si'));
  assert.ok(translokCsv.includes('Maya Sari, A.Md'));
});
