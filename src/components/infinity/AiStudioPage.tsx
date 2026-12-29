import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { PluginSourceFile } from '../../../shared/types.ts';
import { INFINITY_CRAFT_FILES, SITE_MEDIA } from '../../data/infinityCraftData.ts';

interface AiStudioPageProps {
  initialMode?: 'create' | 'edit';
  initialPrompt?: string;
  initialModName?: string;
  onSaveToLocalMods: (entry: { name: string; description: string; mcVersion: string; platform: string }) => void;
}

const PRESET_IDEAS = [
  'أضف حجراً سادساً بنفسجياً (Purple Stone) يعطي Night Vision وJump Boost II مع CustomModelData 1006',
  'أنشئ إضافة سيوف إنفينيتي تمنح تأثيرات ضربات خضراء ووقت تهدئة 5 ثوانٍ مع ملف config.yml',
  'أنشئ نظام بوابات فورية متوافقة مع Paper وPurpur بدون أي مود لدى اللاعبين',
];

export function AiStudioPage({
  initialMode = 'create',
  initialPrompt = '',
  initialModName = 'InfinityAddon',
  onSaveToLocalMods,
}: AiStudioPageProps) {
  const [mode, setMode] = useState<'create' | 'edit'>(initialMode);
  const [modName, setModName] = useState(initialModName);
  const [platform, setPlatform] = useState<'Paper' | 'Purpur'>('Purpur');
  const [mcVersion, setMcVersion] = useState('1.21.11');
  const [prompt, setPrompt] = useState(initialPrompt);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [generatedFiles, setGeneratedFiles] = useState<PluginSourceFile[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);

  const activeFile = generatedFiles.find((f) => f.path === selectedPath) ?? generatedFiles[0] ?? null;

  const handleRun = async () => {
    if (prompt.trim().length < 5) {
      setError('اكتب وصفاً واضحاً للمود أو التعديل المطلوب (5 أحرف على الأقل).');
      return;
    }
    setLoading(true);
    setError(null);
    setSummary(null);
    try {
      const existingFiles: PluginSourceFile[] | undefined =
        mode === 'edit'
          ? (generatedFiles.length > 0
              ? generatedFiles
              : INFINITY_CRAFT_FILES.filter((f) => f.path.startsWith('infinity-craft-plugin/')).map((f) => ({
                  path: f.path.replace(/^infinity-craft-plugin\//, ''),
                  content: f.content,
                  language: f.language,
                  description: f.description,
                })))
          : undefined;

      const res = await fetch('/api/ai/mod-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          modName,
          targetMcVersion: mcVersion,
          serverPlatform: platform,
          prompt: prompt.trim(),
          existingFiles,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'ميزة التوليد بالذكاء الاصطناعي تتطلب تشغيل خادم Infinity Craft الخلفي (Node.js/Express). على استضافة GitHub Pages الثابتة يمكنك تصفح الكود المصدري وتنزيل الحزم الجاهزة.'
        );
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تنفيذ الطلب.');
      const result = data.result as { summary: string; files: PluginSourceFile[] };
      setSummary(result.summary);
      setGeneratedFiles(result.files);
      setSelectedPath(result.files[0]?.path ?? null);

      onSaveToLocalMods({
        name: modName.trim() || 'AI Mod',
        description: result.summary.slice(0, 180),
        mcVersion,
        platform: `${platform} (Java 21)`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الاتصال بخادم الذكاء الاصطناعي.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportZip = async () => {
    if (generatedFiles.length === 0) return;
    setExportingZip(true);
    try {
      const res = await fetch('/api/ai/export-zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modName, files: generatedFiles }),
      });
      if (!res.ok) throw new Error('تعذر تصدير ملف ZIP.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${modName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'infinity-mod'}-source.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تنزيل الملف المضغوط.');
    } finally {
      setExportingZip(false);
    }
  };

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <section className="grid items-stretch gap-6 lg:grid-cols-12 rounded-2xl border border-emerald-500/20 bg-[#0C1410] overflow-hidden">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400">
            <Sparkles className="h-4 w-4" />
            <span>استوديو الذكاء الاصطناعي</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white [text-wrap:balance]">
            أنشئ مودات وإضافات جديدة أو عدّل Infinity Craft مباشرة
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
            صف الفكرة أو التعديل المطلوب وسيتم توليد ملفات Java 21 وplugin.yml وconfig.yml وpom.xml متوافقة مع Paper وPurpur من جهة السيرفر، مع إمكانية تعديل الكود وتصديره كملف ZIP حقيقي.
          </p>
        </div>
        <div className="lg:col-span-5 relative min-h-[200px] bg-[#060A08]">
          <img
            src={SITE_MEDIA.aiForgeImg}
            alt="ورشة الذكاء الاصطناعي لبناء إضافات Infinity Craft"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060A08]/80 via-transparent to-transparent lg:bg-gradient-to-l lg:from-[#0C1410]/40 lg:to-transparent" />
        </div>
      </section>

      {/* Form & Result */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-xl border border-emerald-900/60 bg-[#0C1410] p-5 space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#060A08] p-1 border border-emerald-900/50">
            <button
              type="button"
              onClick={() => setMode('create')}
              className={`rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'create'
                  ? 'bg-emerald-500 text-[#04100A] font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              إنشاء مود جديد
            </button>
            <button
              type="button"
              onClick={() => setMode('edit')}
              className={`rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'edit'
                  ? 'bg-emerald-500 text-[#04100A] font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              تعديل Infinity Craft
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs text-slate-400">اسم الإضافة</label>
              <input
                type="text"
                dir="ltr"
                value={modName}
                onChange={(e) => setModName(e.target.value)}
                className="w-full rounded-lg border border-emerald-900/70 bg-[#060A08] px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs text-slate-400">إصدار Minecraft</label>
              <select
                value={mcVersion}
                onChange={(e) => setMcVersion(e.target.value)}
                className="w-full rounded-lg border border-emerald-900/70 bg-[#060A08] px-3 py-2 text-xs font-mono text-white"
              >
                <option value="1.21.11">1.21.11</option>
                <option value="1.21.4">1.21.4</option>
                <option value="1.21.1">1.21.1</option>
                <option value="1.20.4">1.20.4</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-slate-400">المنصة</label>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#060A08] p-1 border border-emerald-900/50">
              {(['Purpur', 'Paper'] as const).map((plat) => (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setPlatform(plat)}
                  className={`rounded-md py-1.5 text-xs font-medium cursor-pointer ${
                    platform === plat
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {plat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-slate-400">
              {mode === 'create' ? 'وصف المود وقدراته' : 'التعديل المطلوب على ملفات المود'}
            </label>
            <textarea
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                mode === 'create'
                  ? 'مثال: اصنع إضافة سيف الزمرد مع ضربة صاعقة وجزيئات خضراء وأمر منح مع صلاحية...'
                  : 'مثال: أضف حجراً سادساً بنفسجياً يمنح قفزاً عالياً ورؤية ليلية عند حمله في الخانات 9–35...'
              }
              className="w-full rounded-lg border border-emerald-900/70 bg-[#060A08] px-3 py-2.5 text-xs leading-relaxed text-white placeholder:text-slate-500"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] text-slate-400">أفكار سريعة للتجربة</span>
            <div className="space-y-1.5">
              {PRESET_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setPrompt(idea)}
                  className="block w-full rounded-lg border border-emerald-900/40 bg-[#060A08] px-3 py-2 text-right text-[11px] text-slate-300 hover:border-emerald-500/50 hover:text-emerald-200 transition-colors cursor-pointer"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 leading-relaxed">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleRun()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-[#04100A] hover:bg-emerald-400 disabled:opacity-60 transition-colors emerald-glow cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            <span>{loading ? 'جارٍ توليد وتحديث الملفات...' : mode === 'create' ? 'إنشاء المود بالذكاء الاصطناعي' : 'تطبيق التعديل بالذكاء الاصطناعي'}</span>
          </button>
        </section>

        <section className="lg:col-span-7 flex flex-col rounded-xl border border-emerald-900/60 bg-[#0C1410] overflow-hidden min-h-[480px]">
          <div className="border-b border-emerald-900/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">
              {generatedFiles.length > 0 ? `الملفات المولّدة (${generatedFiles.length})` : 'نتائج الكود والملفات'}
            </span>
            {generatedFiles.length > 0 && (
              <div className="flex items-center gap-2">
                {activeFile && (
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-emerald-900/70 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-emerald-500/10 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={exportingZip}
                  onClick={() => void handleExportZip()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-[#04100A] hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>تصدير ZIP</span>
                </button>
              </div>
            )}
          </div>

          {summary && (
            <div className="border-b border-emerald-900/40 bg-emerald-500/5 px-4 py-3 text-xs text-emerald-200 leading-relaxed">
              {summary}
            </div>
          )}

          {generatedFiles.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <Sparkles className="h-8 w-8 text-emerald-500/60" />
              <p className="text-sm font-medium text-slate-200">جاهز لبناء أو تعديل موداتك</p>
              <p className="max-w-sm text-xs text-slate-400">
                ستظهر جميع ملفات المشروع المولّدة هنا مع إمكانية تعديلها يدوياً وتصديرها كملف ZIP حقيقي جاهز للبناء بـ Maven.
              </p>
            </div>
          ) : (
            <div className="flex-1 grid md:grid-cols-12 min-h-0">
              <div className="md:col-span-4 border-b md:border-b-0 md:border-l border-emerald-900/40 max-h-56 md:max-h-full overflow-y-auto divide-y divide-emerald-900/30">
                {generatedFiles.map((f) => {
                  const active = activeFile?.path === f.path;
                  return (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => setSelectedPath(f.path)}
                      dir="ltr"
                      className={`w-full px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        active ? 'bg-emerald-500/15 text-emerald-300' : 'text-slate-300 hover:bg-emerald-500/5'
                      }`}
                    >
                      <p className="truncate font-mono text-[11px]">{f.path}</p>
                      {f.description && (
                        <p className="truncate text-[10px] text-slate-400 mt-0.5" dir="rtl">
                          {f.description}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="md:col-span-8 flex flex-col bg-[#060A08]">
                <textarea
                  dir="ltr"
                  spellCheck={false}
                  value={activeFile?.content ?? ''}
                  onChange={(e) => {
                    if (!activeFile) return;
                    const val = e.target.value;
                    setGeneratedFiles((prev) =>
                      prev.map((item) => (item.path === activeFile.path ? { ...item, content: val } : item))
                    );
                  }}
                  className="flex-1 min-h-[360px] w-full resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-emerald-50 focus:outline-none"
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
