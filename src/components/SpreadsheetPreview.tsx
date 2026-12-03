import type { PerjadinEntry, RekapitulasiMeta } from '../types/perjadin';
import {
  calculateEntryTotals,
  calculateSummary,
  calculateTranslok524113Summary,
  formatJabatanGolongan,
  formatRupiahNumber,
  formatSppdLabel,
  formatTanggalTugasLabel,
  getEntryTranslokBreakdown,
  isTranslok524113,
  TEMPLATE_HEADERS,
  TRANSLOK_524113_HEADERS,
} from '../utils/perjadinLogic';

interface SpreadsheetPreviewProps {
  entries: PerjadinEntry[];
  meta: RekapitulasiMeta;
  templateMode: 'all' | '524113';
  onTemplateModeChange: (mode: 'all' | '524113') => void;
}

export function SpreadsheetPreview({
  entries,
  meta,
  templateMode,
  onTemplateModeChange,
}: SpreadsheetPreviewProps) {
  const translokEntries = entries.filter(isTranslok524113);
  const activeEntries = templateMode === '524113' ? translokEntries : entries;
  const minRows = Math.max(10, activeEntries.length);

  if (templateMode === '524113') {
    const summary524113 = calculateTranslok524113Summary(activeEntries);

    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              REKAPITULASI BIAYA PERJALANAN DINAS TRANSPORTASI LOKAL (AKUN 524113)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Unit Kerja / Divisi :{' '}
              <span className="font-medium text-slate-900">
                {meta.unitKerja || '[Isi Nama Unit Kerja / Departemen]'}
              </span>
            </p>
            <p className="text-xs text-slate-600">
              Kode Akun :{' '}
              <span className="font-mono font-semibold text-[#144845]">
                524113 - Belanja Perjalanan Dinas Dalam Kota
              </span>
            </p>
            <p className="text-xs text-slate-600">
              Periode Laporan :{' '}
              <span className="font-medium text-slate-900">
                {meta.periodeLaporan || '[Isi Bulan / Tahun]'}
              </span>
            </p>
          </div>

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

        {/* Signature Block */}
        <div className="mt-10 grid grid-cols-1 gap-8 px-4 text-xs text-slate-800 sm:grid-cols-2">
          <div>
            <p>Mengetahui / Menyetujui,</p>
            <p className="font-medium">
              Atasan Langsung / Kuasa Pengguna Anggaran
            </p>
            <div className="h-16" />
            <p className="font-semibold">
              {meta.namaKpa
                ? `( ${meta.namaKpa} )`
                : '( .................................................... )'}
            </p>
            <p className="font-mono text-slate-600">
              {meta.nipKpa
                ? `NIP. ${meta.nipKpa}`
                : 'NIP. ..............................................'}
            </p>
          </div>
          <div className="sm:pl-16">
            <p>
              {meta.kotaPelaporan || '[Kota]'},{' '}
              {meta.tanggalPelaporan || '[Tanggal Pelaporan]'}
            </p>
            <p className="font-medium">
              Dibuat Oleh (Pelapor / Bendahara / Admin),
            </p>
            <div className="h-16" />
            <p className="font-semibold">
              {meta.namaBendahara
                ? `( ${meta.namaBendahara} )`
                : '( .................................................... )'}
            </p>
            <p className="font-mono text-slate-600">
              {meta.nipBendahara
                ? `NIP. ${meta.nipBendahara}`
                : 'NIP. ..............................................'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const summary = calculateSummary(activeEntries, meta.danaCair);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            REKAPITULASI BIAYA PERJALANAN DINAS (PERJADIN)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Unit Kerja / Divisi :{' '}
            <span className="font-medium text-slate-900">
              {meta.unitKerja || '[Isi Nama Unit Kerja / Departemen]'}
            </span>
          </p>
          <p className="text-xs text-slate-600">
            Periode Laporan :{' '}
            <span className="font-medium text-slate-900">
              {meta.periodeLaporan || '[Isi Bulan / Tahun]'}
            </span>
          </p>
        </div>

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

      {/* Ringkasan Anggaran / Panjar */}
      <div className="mt-6 flex justify-end">
        <div className="w-full max-w-md rounded-lg border border-slate-300 bg-slate-50 p-4 text-xs">
          <div className="mb-2.5 font-bold tracking-wide text-slate-900">
            RINGKASAN ANGGARAN / PANJAR
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-700">
                Total Dana Cair / Uang Muka (Rp)
              </span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {formatRupiahNumber(summary.danaCair)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-700">
                Total Realisasi Perjalanan Dinas (Rp)
              </span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {formatRupiahNumber(summary.totalRealisasi)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-300 pt-1.5 font-bold">
              <span className="text-slate-900">
                Selisih (Lebih / Kurang Bayar) (Rp)
              </span>
              <span
                className={`font-mono tabular-nums ${
                  summary.selisih >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatRupiahNumber(summary.selisih)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Signature Block */}
      <div className="mt-10 grid grid-cols-1 gap-8 px-4 text-xs text-slate-800 sm:grid-cols-2">
        <div>
          <p>Mengetahui / Menyetujui,</p>
          <p className="font-medium">
            Atasan Langsung / Kuasa Pengguna Anggaran
          </p>
          <div className="h-16" />
          <p className="font-semibold">
            {meta.namaKpa
              ? `( ${meta.namaKpa} )`
              : '( .................................................... )'}
          </p>
          <p className="font-mono text-slate-600">
            {meta.nipKpa
              ? `NIP. ${meta.nipKpa}`
              : 'NIP. ..............................................'}
          </p>
        </div>
        <div className="sm:pl-16">
          <p>
            {meta.kotaPelaporan || '[Kota]'},{' '}
            {meta.tanggalPelaporan || '[Tanggal Pelaporan]'}
          </p>
          <p className="font-medium">
            Dibuat Oleh (Pelapor / Bendahara / Admin),
          </p>
          <div className="h-16" />
          <p className="font-semibold">
            {meta.namaBendahara
              ? `( ${meta.namaBendahara} )`
              : '( .................................................... )'}
          </p>
          <p className="font-mono text-slate-600">
            {meta.nipBendahara
              ? `NIP. ${meta.nipBendahara}`
              : 'NIP. ..............................................'}
          </p>
        </div>
      </div>
    </div>
  );
}
