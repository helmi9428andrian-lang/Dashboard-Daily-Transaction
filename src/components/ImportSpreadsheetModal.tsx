import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { Transaction } from '../types/finance';
import { formatDateLabel, formatRp } from '../utils/format';
import {
  type ColumnMapping,
  extractSheetRows,
  type ParsedSheetResult,
  parseMappedRows,
  readSpreadsheetFile,
} from '../utils/spreadsheet';
import { WORTHFUL_SHEET_SPRING } from './WorthfulPrimitives';

interface ImportSpreadsheetModalProps {
  open: boolean;
  initialFile?: File | null;
  onClose: () => void;
  onImport: (rows: Omit<Transaction, 'id'>[], mode: 'add' | 'replace') => void;
}

const TYPE_NAME = ['Pengeluaran', 'Pemasukan', 'Transfer', 'Investasi'];

export const ImportSpreadsheetModal: React.FC<ImportSpreadsheetModalProps> = ({
  open,
  onClose,
  onImport,
}) => {
  const [parsed, setParsed] = useState<ParsedSheetResult | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState('');
  const [fileName, setFileName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [mode, setMode] = useState<'add' | 'replace'>('add');
  const [showMapping, setShowMapping] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const previewResult = useMemo(() => {
    if (!mapping || rawRows.length === 0) return { rows: [], skipped: 0 };
    return parseMappedRows(rawRows, mapping);
  }, [rawRows, mapping]);

  const handleFile = async (file: File) => {
    try {
      setErrorMsg('');
      const res = await readSpreadsheetFile(file);
      setParsed(res);
      setMapping(res.mapping);
      setRawRows(res.rawRows);
      setHeaders(res.headers);
      setActiveSheet(res.activeSheet);
      setFileName(file.name);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal membaca file spreadsheet. Pastikan format .xlsx, .xls, atau .csv valid.'
      );
      setParsed(null);
      setMapping(null);
      setRawRows([]);
    }
  };

  const handleSheetChange = (sheetName: string) => {
    if (!parsed) return;
    const next = extractSheetRows(parsed.workbook, sheetName);
    setActiveSheet(sheetName);
    setHeaders(next.headers);
    setRawRows(next.rawRows);
    setMapping(next.mapping);
  };

  const updateMapField = (field: keyof ColumnMapping, col: string) => {
    if (!mapping) return;
    setMapping({ ...mapping, [field]: col });
  };

  const resetAndClose = () => {
    setParsed(null);
    setMapping(null);
    setRawRows([]);
    setHeaders([]);
    setFileName('');
    setErrorMsg('');
    setShowMapping(false);
    onClose();
  };

  const handleConfirmImport = () => {
    if (previewResult.rows.length === 0) return;
    onImport(previewResult.rows, mode);
    resetAndClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-modal-title"
          onClick={resetAndClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={WORTHFUL_SHEET_SPRING}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-[#141418] border border-black/[0.08] dark:border-white/[0.1] rounded-[28px] p-6 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2
                  id="import-modal-title"
                  className="text-lg font-extrabold tracking-tight text-neutral-950 dark:text-white"
                >
                  Import dari Spreadsheet (.xlsx / .xls / .csv)
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                  Mendukung Template Excel 101Financial, ekspor aplikasi pencatat keuangan, maupun tabel spreadsheet kustom dengan kolom Masuk/Keluar terpisah.
                </p>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                aria-label="Tutup"
                className="p-2 rounded-full bg-neutral-100 dark:bg-white/[0.08] text-neutral-500 hover:text-neutral-900 dark:hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Dropzone */}
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleFile(f);
              }}
              className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-2xl p-6 cursor-pointer transition-colors ${
                isDragging
                  ? 'border-neutral-950 dark:border-white bg-neutral-100/80 dark:bg-white/[0.08]'
                  : 'border-neutral-300 dark:border-white/20 hover:border-neutral-500 bg-neutral-50/70 dark:bg-white/[0.03]'
              }`}
            >
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
                }}
              />
              {fileName ? (
                <div className="flex items-center gap-2.5 text-sm font-bold text-neutral-900 dark:text-white">
                  <FileSpreadsheet className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{fileName}</span>
                </div>
              ) : (
                <Upload className="w-6 h-6 text-neutral-400 dark:text-neutral-500" />
              )}
              <span className="text-xs text-neutral-600 dark:text-neutral-300 text-center">
                {fileName
                  ? 'Klik atau seret file lain untuk mengganti'
                  : 'Seret & lepas file Excel/CSV di sini, atau klik untuk memilih file'}
              </span>
            </label>

            {errorMsg && (
              <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
                {errorMsg}
              </p>
            )}

            {parsed && mapping && (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-100/70 dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] rounded-2xl px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="font-bold text-neutral-900 dark:text-white tabular-nums">
                      {previewResult.rows.length.toLocaleString('id-ID')} transaksi siap diimpor
                    </span>
                    {previewResult.skipped > 0 && (
                      <span className="text-neutral-500 dark:text-neutral-400">
                        · {previewResult.skipped} baris dilewati
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {parsed.sheetNames.length > 1 && (
                      <select
                        aria-label="Pilih sheet"
                        value={activeSheet}
                        onChange={(e) => handleSheetChange(e.target.value)}
                        className="bg-white dark:bg-[#1C1C22] border border-black/[0.08] dark:border-white/[0.1] rounded-xl px-2.5 py-1 text-xs text-neutral-800 dark:text-neutral-100"
                      >
                        {parsed.sheetNames.map((s) => (
                          <option key={s} value={s}>
                            Sheet: {s}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowMapping((v) => !v)}
                      className="px-2.5 py-1 text-xs font-semibold rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#1C1C22] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.08] transition-colors"
                    >
                      {showMapping ? 'Sembunyikan Pemetaan Kolom' : 'Sesuaikan Kolom'}
                    </button>
                  </div>
                </div>

                {showMapping && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3.5 bg-neutral-100/70 dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] rounded-2xl">
                    {(
                      [
                        ['date', 'Tanggal *'],
                        ['type', 'Jenis (Masuk/Keluar)'],
                        ['amount', 'Nominal (Tunggal)'],
                        ['incomeAmount', 'Kolom Masuk (Opsional)'],
                        ['expenseAmount', 'Kolom Keluar (Opsional)'],
                        ['account', 'Akun / Bank'],
                        ['category', 'Kategori / Akun Tujuan'],
                        ['subcategory', 'Subkategori / Kode'],
                        ['note', 'Catatan'],
                      ] as const
                    ).map(([field, label]) => (
                      <label key={field} className="block">
                        <span className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                          {label}
                        </span>
                        <select
                          value={mapping[field]}
                          onChange={(e) => updateMapField(field, e.target.value)}
                          className="w-full bg-white dark:bg-[#1C1C22] border border-black/[0.08] dark:border-white/[0.1] rounded-xl px-2 py-1 text-xs text-neutral-800 dark:text-neutral-100"
                        >
                          <option value="">— Tidak dipakai —</option>
                          {headers.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                )}

                {previewResult.rows.length > 0 && (
                  <div className="overflow-x-auto border border-black/[0.06] dark:border-white/[0.08] rounded-2xl">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-neutral-100/70 dark:bg-white/[0.04] border-b border-black/[0.06] dark:border-white/[0.08] text-neutral-500 dark:text-neutral-400">
                          <th className="py-2 px-2.5 text-left">Tanggal</th>
                          <th className="py-2 px-2.5 text-left">Jenis</th>
                          <th className="py-2 px-2.5 text-left">Akun</th>
                          <th className="py-2 px-2.5 text-left">Kategori</th>
                          <th className="py-2 px-2.5 text-right">Nominal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewResult.rows.slice(0, 5).map((r, idx) => (
                          <tr
                            key={idx}
                            className="border-b last:border-b-0 border-black/[0.05] dark:border-white/[0.06]"
                          >
                            <td className="py-1.5 px-2.5 text-neutral-700 dark:text-neutral-300 whitespace-nowrap">
                              {formatDateLabel(r.date)}
                            </td>
                            <td className="py-1.5 px-2.5 text-neutral-700 dark:text-neutral-300">
                              {TYPE_NAME[r.type]}
                            </td>
                            <td className="py-1.5 px-2.5 text-neutral-700 dark:text-neutral-300">
                              {r.account}
                            </td>
                            <td className="py-1.5 px-2.5 text-neutral-700 dark:text-neutral-300 truncate max-w-[140px]">
                              {r.category}
                            </td>
                            <td className="py-1.5 px-2.5 text-right font-mono-num tabular-nums font-bold text-neutral-950 dark:text-white">
                              {formatRp(r.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <label className="flex items-start gap-2.5 p-3 rounded-2xl border border-black/[0.07] dark:border-white/[0.09] cursor-pointer hover:bg-neutral-50 dark:hover:bg-white/[0.04] transition-colors">
                    <input
                      type="radio"
                      name="import-mode"
                      checked={mode === 'add'}
                      onChange={() => setMode('add')}
                      className="mt-0.5 accent-neutral-950 dark:accent-white"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-neutral-950 dark:text-white block">
                        Tambahkan ke transaksi yang ada
                      </span>
                      <span className="text-neutral-500 dark:text-neutral-400">
                        Baris yang sama persis akan otomatis dilewati agar tidak terjadi duplikasi.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-2xl border border-black/[0.07] dark:border-white/[0.09] cursor-pointer hover:bg-neutral-50 dark:hover:bg-white/[0.04] transition-colors">
                    <input
                      type="radio"
                      name="import-mode"
                      checked={mode === 'replace'}
                      onChange={() => setMode('replace')}
                      className="mt-0.5 accent-neutral-950 dark:accent-white"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-neutral-950 dark:text-white block">
                        Ganti seluruh data dashboard
                      </span>
                      <span className="text-neutral-500 dark:text-neutral-400">
                        Menghapus data saat ini dan hanya menampilkan isi file spreadsheet ini.
                      </span>
                    </div>
                  </label>
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={resetAndClose}
                className="px-4 py-2 text-xs font-bold rounded-xl border border-black/[0.08] dark:border-white/[0.1] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/[0.06] transition-colors"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={previewResult.rows.length === 0}
                onClick={handleConfirmImport}
                className="px-5 py-2 text-xs font-bold rounded-xl bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 disabled:opacity-40 disabled:pointer-events-none transition-colors"
              >
                Impor {previewResult.rows.length > 0 ? `(${previewResult.rows.length})` : ''}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
