import React from 'react';
import { motion } from 'motion/react';
import {
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { WORTHFUL_SPRING } from './WorthfulPrimitives';

interface SpreadsheetHubProps {
  totalTransactions: number;
  onOpenImport: () => void;
  onDownloadTemplate: () => void;
  onExportExcel: () => void;
  onExportPdfReport: () => void;
  onExportPdfCharts: () => void;
  onLoadSampleData: () => void;
  onRequestClearData: () => void;
}

export const SpreadsheetHub: React.FC<SpreadsheetHubProps> = ({
  totalTransactions,
  onOpenImport,
  onDownloadTemplate,
  onExportExcel,
  onExportPdfReport,
  onExportPdfCharts,
  onLoadSampleData,
  onRequestClearData,
}) => {
  return (
    <div className="space-y-4">
      <section className="bento-card p-6 sm:p-7">
        <div className="max-w-2xl">
          <h2 className="text-lg font-extrabold text-neutral-950 dark:text-white">
            Integrasi Spreadsheet &amp; Laporan PDF
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-300 mt-1 leading-relaxed">
            Unggah file Excel atau CSV Anda untuk langsung memvisualisasikan arus kas, kalender belanja, mutasi dompet, hingga portofolio investasi. Seluruh proses pemetaan berjalan langsung di browser Anda.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.985 }}
            transition={WORTHFUL_SPRING}
            onClick={onOpenImport}
            className="flex items-start gap-4 p-4 rounded-2xl worthful-tile-mint text-left cursor-pointer"
          >
            <div className="p-2.5 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 shrink-0">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <span className="text-sm font-bold text-neutral-950 dark:text-white block">
                Import Excel / CSV
              </span>
              <span className="text-xs text-neutral-700 dark:text-neutral-300 mt-0.5 block">
                Mendukung Template 101Financial, ekspor aplikasi pencatat keuangan, atau kolom kustom.
              </span>
            </div>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.985 }}
            transition={WORTHFUL_SPRING}
            onClick={onDownloadTemplate}
            className="flex items-start gap-4 p-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-neutral-50/70 dark:bg-white/[0.03] hover:bg-neutral-100/80 dark:hover:bg-white/[0.06] text-left transition-colors"
          >
            <div className="p-2.5 rounded-xl bg-white dark:bg-white/[0.08] text-neutral-800 dark:text-neutral-200 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <span className="text-sm font-bold text-neutral-950 dark:text-white block">
                Unduh Template Excel
              </span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 block">
                Format siap pakai lengkap dengan contoh baris dan lembar petunjuk pengisian.
              </span>
            </div>
          </motion.button>

          <motion.button
            type="button"
            whileHover={totalTransactions > 0 ? { y: -2 } : undefined}
            whileTap={totalTransactions > 0 ? { scale: 0.985 } : undefined}
            transition={WORTHFUL_SPRING}
            onClick={onExportExcel}
            disabled={totalTransactions === 0}
            className="flex items-start gap-4 p-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-neutral-50/70 dark:bg-white/[0.03] hover:bg-neutral-100/80 dark:hover:bg-white/[0.06] disabled:opacity-45 disabled:pointer-events-none text-left transition-colors"
          >
            <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <span className="text-sm font-bold text-neutral-950 dark:text-white block">
                Ekspor Cadangan Excel
              </span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 block">
                Simpan seluruh {totalTransactions.toLocaleString('id-ID')} transaksi ke file .xlsx.
              </span>
            </div>
          </motion.button>

          <div className="flex flex-col sm:flex-row gap-3">
            <motion.button
              type="button"
              whileHover={totalTransactions > 0 ? { y: -2 } : undefined}
              whileTap={totalTransactions > 0 ? { scale: 0.985 } : undefined}
              transition={WORTHFUL_SPRING}
              onClick={onExportPdfReport}
              disabled={totalTransactions === 0}
              className="flex-1 flex items-center gap-3 p-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-neutral-50/70 dark:bg-white/[0.03] hover:bg-neutral-100/80 dark:hover:bg-white/[0.06] disabled:opacity-45 disabled:pointer-events-none text-left transition-colors"
            >
              <div className="p-2 rounded-xl bg-white dark:bg-white/[0.08] text-neutral-700 dark:text-neutral-200 shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <span className="text-sm font-bold text-neutral-950 dark:text-white block">
                  PDF Laporan
                </span>
                <span className="text-xs text-neutral-500 dark:text-neutral-400">Laba Rugi &amp; Arus</span>
              </div>
            </motion.button>

            <motion.button
              type="button"
              whileHover={totalTransactions > 0 ? { y: -2 } : undefined}
              whileTap={totalTransactions > 0 ? { scale: 0.985 } : undefined}
              transition={WORTHFUL_SPRING}
              onClick={onExportPdfCharts}
              disabled={totalTransactions === 0}
              className="flex-1 flex items-center gap-3 p-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-neutral-50/70 dark:bg-white/[0.03] hover:bg-neutral-100/80 dark:hover:bg-white/[0.06] disabled:opacity-45 disabled:pointer-events-none text-left transition-colors"
            >
              <div className="p-2 rounded-xl bg-white dark:bg-white/[0.08] text-neutral-700 dark:text-neutral-200 shrink-0">
                <FileDown className="w-4 h-4" />
              </div>
              <div>
                <span className="text-sm font-bold text-neutral-950 dark:text-white block">
                  PDF Diagram
                </span>
                <span className="text-xs text-neutral-500 dark:text-neutral-400">Ringkasan Grafik</span>
              </div>
            </motion.button>
          </div>
        </div>
      </section>

      <section className="bento-card p-6 sm:p-7">
        <h3 className="text-sm font-bold text-neutral-950 dark:text-white mb-4">
          Format Kolom yang Didukung Otomatis
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
          <div>
            <p className="font-semibold text-neutral-950 dark:text-white mb-1">1. Template 101Financial</p>
            <p>Tanggal, Jam, Jenis, Akun, Kategori, Subkategori, Catatan, Nominal, Aksi, Unit, Harga.</p>
          </div>
          <div className="md:border-l md:border-black/[0.06] md:dark:border-white/[0.07] md:pl-6">
            <p className="font-semibold text-neutral-950 dark:text-white mb-1">2. Ekspor Aplikasi Pencatat</p>
            <p>Period, Accounts, Category, Subcategory, Note, IDR, Income/Expense (Money Manager, Worthful, dll).</p>
          </div>
          <div className="md:border-l md:border-black/[0.06] md:dark:border-white/[0.07] md:pl-6">
            <p className="font-semibold text-neutral-950 dark:text-white mb-1">3. Tabel Mutasi Bank / Kustom</p>
            <p>Kolom Pemasukan/Kredit dan Pengeluaran/Debit terpisah dapat dipetakan langsung saat impor.</p>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-black/[0.06] dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onLoadSampleData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-black/[0.08] dark:border-white/[0.1] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/[0.04] transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Muat Data Contoh (3 Bulan)
            </button>

            {totalTransactions > 0 && (
              <button
                type="button"
                onClick={onRequestClearData}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Kosongkan Semua Data
              </button>
            )}
          </div>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">
            Data tersimpan pribadi per akun Google.
          </span>
        </div>
      </section>
    </div>
  );
};
