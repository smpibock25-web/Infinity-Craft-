import { useRef, useState } from 'react';
import { CheckCircle2, Loader2, Plus, Upload } from 'lucide-react';
import type { FlityProject } from '../../../shared/types.ts';
import { SITE_MEDIA } from '../../data/infinityCraftData.ts';

interface UploadModsPageProps {
  onBackendUploadSuccess: (project: FlityProject) => void;
  onAddCatalogMod: (entry: { name: string; description: string; mcVersion: string; platform: string; image: string }) => void;
}

const IMAGE_CHOICES = [
  { label: 'أحجار إنفينيتي', src: SITE_MEDIA.stonesShowcase },
  { label: 'الحجر الأحمر', src: SITE_MEDIA.stoneRedImg },
  { label: 'الحجر الأخضر', src: SITE_MEDIA.stoneGreenImg },
  { label: 'الحجر الأزرق', src: SITE_MEDIA.stoneBlueImg },
  { label: 'الحجر الأصفر', src: SITE_MEDIA.stoneYellowImg },
  { label: 'الحجر الأسود', src: SITE_MEDIA.stoneBlackImg },
  { label: 'نظام النيازك', src: SITE_MEDIA.lizakMeteorImg },
  { label: 'عتاد الحارس', src: SITE_MEDIA.guardianArtifactImg },
];

export function UploadModsPage({ onBackendUploadSuccess, onAddCatalogMod }: UploadModsPageProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [mcVer, setMcVer] = useState('1.21.11');
  const [platform, setPlatform] = useState('Paper / Purpur');
  const [chosenImage, setChosenImage] = useState(IMAGE_CHOICES[0].src);
  const [catalogMsg, setCatalogMsg] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file || uploading) return;
    setUploading(true);
    setUploadError(null);
    setUploadSuccess(null);
    try {
      const formData = new FormData();
      formData.append('modFile', file);
      const res = await fetch('/api/projects/upload', {
        method: 'POST',
        body: formData,
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'فك ضغط الأرشيف وفحص ملفاته على السيرفر يعمل عند تشغيل الخادم الخلفي. يمكنك حالياً إضافة بيانات المود إلى المعرض من النموذج المجاور.'
        );
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر رفع ملف المود.');
      const project = data.project as FlityProject;
      setUploadSuccess(`تم رفع ${project.originalFileName} وفحص ${project.totalFiles} ملف واستخراج ${project.totalImages} صورة.`);
      onBackendUploadSuccess(project);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'تعذر رفع ملف المود.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !desc.trim()) {
      setCatalogMsg('يرجى إدخال اسم المود ووصفه.');
      return;
    }
    onAddCatalogMod({
      name: title.trim(),
      description: desc.trim(),
      mcVersion: mcVer,
      platform,
      image: chosenImage,
    });
    setTitle('');
    setDesc('');
    setCatalogMsg('تمت إضافة المود إلى قائمة العرض بنجاح (محفوظ في المتصفح حتى ترفعه إلى GitHub).');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-emerald-900/60 pb-5 space-y-1.5">
        <h1 className="text-2xl font-bold text-white">رفع وإضافة المودات</h1>
        <p className="max-w-2xl text-sm text-slate-300">
          لا يلزمك رفع أي ملف الآن لتصفح الموقع؛ هذا القسم جاهز دائماً متى أردت رفع ملف مود ZIP أو JAR لفحصه واستخراج صوره أو إضافة مود جديد إلى معرض Infinity Craft.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Archive Upload Dropzone */}
        <section className="lg:col-span-6 space-y-4">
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
            className={`rounded-2xl border border-dashed p-8 text-center transition-colors ${
              dragging
                ? 'border-emerald-400 bg-emerald-500/10'
                : 'border-emerald-800/80 bg-[#0C1410]'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".zip,.jar"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 mb-4">
              {uploading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
            </div>
            <h2 className="text-base font-semibold text-white">
              {uploading ? 'جارٍ فك الضغط وفحص الملفات...' : 'رفع أرشيف مود (ZIP أو JAR)'}
            </h2>
            <p className="mt-1.5 text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
              يفحص جميع الملفات الداخلية ويستخرج الصور ويجهّز مشروع الإضافة للتحويل والبناء الفعلي إلى Paper وPurpur.
            </p>
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#04100A] hover:bg-emerald-400 disabled:opacity-60 emerald-glow cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>اختيار ملف المود</span>
            </button>
          </div>

          {uploadSuccess && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{uploadSuccess}</span>
            </div>
          )}
          {uploadError && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 leading-relaxed">
              {uploadError}
            </div>
          )}
        </section>

        {/* Add Mod Listing Form */}
        <section className="lg:col-span-6 rounded-2xl border border-emerald-900/60 bg-[#0C1410] p-6">
          <form onSubmit={handleAddEntry} className="space-y-4">
            <h2 className="text-base font-semibold text-white">إضافة بطاقة مود جديدة إلى الموقع</h2>
            <div className="space-y-1.5">
              <label className="block text-xs text-slate-400">اسم المود</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: Infinity Swords"
                className="w-full rounded-lg border border-emerald-900/70 bg-[#060A08] px-3 py-2 text-sm text-white placeholder:text-slate-500"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs text-slate-400">إصدار Minecraft</label>
                <input
                  type="text"
                  dir="ltr"
                  value={mcVer}
                  onChange={(e) => setMcVer(e.target.value)}
                  className="w-full rounded-lg border border-emerald-900/70 bg-[#060A08] px-3 py-2 text-xs font-mono text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs text-slate-400">المنصة</label>
                <input
                  type="text"
                  dir="ltr"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="w-full rounded-lg border border-emerald-900/70 bg-[#060A08] px-3 py-2 text-xs font-mono text-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-slate-400">وصف المود وقدراته</label>
              <textarea
                rows={3}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="اكتب وصفاً مختصراً للمود..."
                className="w-full rounded-lg border border-emerald-900/70 bg-[#060A08] px-3 py-2 text-sm text-white placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-slate-400">اختر صورة العرض</label>
              <div className="grid grid-cols-4 gap-2">
                {IMAGE_CHOICES.map((img) => (
                  <button
                    key={img.label}
                    type="button"
                    onClick={() => setChosenImage(img.src)}
                    className={`overflow-hidden rounded-lg border transition-colors cursor-pointer ${
                      chosenImage === img.src
                        ? 'border-emerald-400 emerald-glow'
                        : 'border-emerald-900/50 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img.src}
                      alt={img.label}
                      referrerPolicy="no-referrer"
                      className="aspect-[4/3] w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>

            {catalogMsg && (
              <p className="text-xs text-emerald-300">{catalogMsg}</p>
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-5 py-2.5 text-sm font-medium text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة إلى قائمة المودات</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
