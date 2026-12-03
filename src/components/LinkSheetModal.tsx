import { useState } from 'react';
import { FileSpreadsheet, Link2, Plus, X } from 'lucide-react';
import { extractSpreadsheetId } from '../utils/perjadinLogic';

interface LinkSheetModalProps {
  isOpen: boolean;
  defaultTitle: string;
  isBusy: boolean;
  onCreateNew: (title: string) => Promise<void>;
  onLinkExisting: (spreadsheetId: string, mode: 'load' | 'sync') => Promise<void>;
  onClose: () => void;
}

export function LinkSheetModal({
  isOpen,
  defaultTitle,
  isBusy,
  onCreateNew,
  onLinkExisting,
  onClose,
}: LinkSheetModalProps) {
  const [mode, setMode] = useState<'create' | 'link'>('create');
  const [sheetTitle, setSheetTitle] = useState(defaultTitle);
  const [urlInput, setUrlInput] = useState('');
  const [linkAction, setLinkAction] = useState<'load' | 'sync'>('load');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'create') {
      if (!sheetTitle.trim()) {
        setError('Nama spreadsheet tidak boleh kosong.');
        return;
      }
      await onCreateNew(sheetTitle.trim());
    } else {
      const id = extractSpreadsheetId(urlInput);
      if (!id) {
        setError('Masukkan URL Google Sheets atau ID Spreadsheet yang valid.');
        return;
      }
      await onLinkExisting(id, linkAction);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="link-sheet-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between rounded-t-xl bg-[#144845] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5" />
            <h2 id="link-sheet-title" className="text-base font-semibold">
              Hubungkan Google Sheets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Tutup modal Google Sheets"
            className="rounded-lg p-1 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5">
          <div className="mb-5 flex gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError(null);
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'create'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Spreadsheet Baru
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('link');
                setError(null);
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'link'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              Hubungkan Spreadsheet Ada
            </button>
          </div>

          {mode === 'create' ? (
            <div className="space-y-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-700">
                  Nama File Google Spreadsheet
                </span>
                <input
                  type="text"
                  value={sheetTitle}
                  onChange={(e) => setSheetTitle(e.target.value)}
                  placeholder="Rekapitulasi SPM Perjadin - Desember 2026"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/20"
                />
              </label>
              <p className="text-xs leading-relaxed text-slate-500">
                Spreadsheet baru akan dibuat otomatis di Google Drive Anda lengkap dengan tab
                <strong className="font-medium text-slate-700"> Rekapitulasi Perjadin</strong>{' '}
                (formula SUM &amp; format Rupiah) dan tab{' '}
                <strong className="font-medium text-slate-700">Detail_SPM</strong>.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-700">
                  URL atau ID Google Spreadsheet
                </span>
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/20"
                />
              </label>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-700">
                  Tindakan Setelah Terhubung
                </span>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                  <input
                    type="radio"
                    name="linkAction"
                    checked={linkAction === 'load'}
                    onChange={() => setLinkAction('load')}
                    className="mt-0.5 accent-[#144845]"
                  />
                  <span className="text-xs text-slate-700">
                    <strong className="block font-semibold text-slate-900">
                      Muat Data dari Spreadsheet
                    </strong>
                    Membaca baris rekapitulasi yang sudah ada di Google Sheets ke aplikasi.
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                  <input
                    type="radio"
                    name="linkAction"
                    checked={linkAction === 'sync'}
                    onChange={() => setLinkAction('sync')}
                    className="mt-0.5 accent-[#144845]"
                  />
                  <span className="text-xs text-slate-700">
                    <strong className="block font-semibold text-slate-900">
                      Tulis Data Aplikasi ke Spreadsheet (Dengan Konfirmasi)
                    </strong>
                    Menulis ulang template Rekapitulasi Perjadin dari aplikasi ke file tersebut.
                  </span>
                </label>
              </div>
            </div>
          )}

          {error && (
            <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="rounded-lg bg-[#144845] px-4 py-2 text-sm font-medium text-white hover:bg-[#0f3835] disabled:opacity-60 whitespace-nowrap"
            >
              {isBusy
                ? 'Menyambungkan...'
                : mode === 'create'
                ? 'Buat Spreadsheet'
                : 'Hubungkan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
