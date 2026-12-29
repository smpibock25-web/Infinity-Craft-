import { useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';

interface UploadZoneProps {
  onUpload: (file: File) => Promise<void>;
  uploading: boolean;
  compact?: boolean;
}

export function UploadZone({ onUpload, uploading, compact = false }: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file || uploading) return;
    await onUpload(file);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void handleFile(e.dataTransfer.files?.[0]);
      }}
      className={`rounded-xl border border-dashed transition-colors ${
        dragging
          ? 'border-emerald-500 bg-emerald-500/5'
          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121820]'
      } ${compact ? 'p-5' : 'p-8 md:p-10'}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".zip,.jar"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <div className="flex flex-col items-center text-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {uploading ? 'جارٍ فك الضغط وفحص جميع الملفات واستخراج الصور...' : 'اسحب ملف المود ZIP أو JAR وأفلته هنا'}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            يدعم مودات Fabric وForge وNeoForge وQuilt وDatapacks حتى 60 MB
          </p>
        </div>
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="mt-1 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="h-4 w-4" />
          <span>{uploading ? 'جارٍ الرفع والفحص...' : 'اختيار ملف المود'}</span>
        </button>
      </div>
    </div>
  );
}
