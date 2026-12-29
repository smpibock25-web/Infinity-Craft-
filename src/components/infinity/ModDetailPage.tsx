import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileCode2,
  Shield,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type { ModCatalogItem } from '../../data/infinityCraftData.ts';

interface ModDetailPageProps {
  mod: ModCatalogItem;
  onBack: () => void;
  onOpenAiEdit: (mod: ModCatalogItem) => void;
  onOpenFiles: () => void;
}

export function ModDetailPage({ mod, onBack, onOpenAiEdit, onOpenFiles }: ModDetailPageProps) {
  const hasRealDownload = Boolean(mod.downloadUrl && mod.availability !== 'planned');

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
      >
        <ArrowRight className="h-4 w-4" />
        <span>العودة إلى قائمة المودات</span>
      </button>

      {/* Hero Split */}
      <section className="grid items-stretch gap-6 lg:grid-cols-12 rounded-2xl border border-emerald-500/20 bg-[#0C1410] overflow-hidden emerald-border-glow">
        <div className="lg:col-span-6 relative min-h-[280px] bg-[#060A08]">
          <img
            src={mod.image}
            alt={mod.name}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060A08]/85 via-transparent to-transparent lg:bg-gradient-to-l lg:from-[#0C1410]/40 lg:to-transparent" />
        </div>

        <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-emerald-400 tabular-nums">
              <span>{mod.category}</span>
              <span aria-hidden="true">·</span>
              <span>الإصدار {mod.version}</span>
              <span aria-hidden="true">·</span>
              <span>Minecraft {mod.minecraftVersion}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold leading-tight text-white [text-wrap:balance]">
              {mod.name}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {mod.description}
            </p>

            <div className="grid grid-cols-2 gap-4 border-y border-emerald-900/50 py-4 text-xs">
              <div className="space-y-1">
                <span className="text-slate-400">المنصة المتوافقة</span>
                <p className="font-medium text-slate-100">{mod.platform}</p>
              </div>
              <div className="space-y-1">
                <span className="text-slate-400">وضع التشغيل</span>
                <p className="font-medium text-emerald-400">Server-Side (دون مودات عميل)</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {hasRealDownload ? (
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={mod.downloadUrl}
                  download
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#04100A] hover:bg-emerald-400 transition-colors emerald-glow whitespace-nowrap shrink-0"
                >
                  <Download className="h-4 w-4" />
                  <span>{mod.downloadLabel ?? 'تنزيل الملف (ZIP)'}</span>
                </a>
                <button
                  type="button"
                  onClick={onOpenFiles}
                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-[#08100C] px-4 py-2.5 text-sm font-medium text-emerald-300 hover:bg-emerald-500/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileCode2 className="h-4 w-4" />
                  <span>تصفح الملفات</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAiEdit(mod)}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#04100A] hover:bg-emerald-400 transition-colors emerald-glow cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>إنشاء الملفات بالذكاء الاصطناعي</span>
                </button>
              </div>
            )}

            <p className="text-xs text-slate-400 leading-relaxed">
              {mod.downloadSizeLabel ? `${mod.downloadSizeLabel} — ` : ''}
              {mod.sourceNote}
            </p>
          </div>
        </div>
      </section>

      {/* Abilities Grid */}
      {mod.abilities.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-white">الأحجار والقدرات</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {mod.abilities.map((ability) => (
              <div
                key={ability.name}
                className="group overflow-hidden rounded-2xl border border-emerald-900/60 bg-[#0C1410] transition-colors hover:border-emerald-500/40"
              >
                {ability.image && (
                  <div className="relative aspect-square max-h-64 w-full overflow-hidden bg-[#060A08]">
                    <img
                      src={ability.image}
                      alt={ability.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C1410] via-transparent to-transparent" />
                  </div>
                )}
                <div className="p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-sm font-bold"
                      style={{ color: ability.color }}
                    >
                      {ability.name}
                    </span>
                    {ability.customModelData && (
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums" dir="ltr">
                        CMD {ability.customModelData}
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-xs text-emerald-400" dir="ltr">
                    {ability.effect}
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">{ability.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Highlights & Commands */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-xl border border-emerald-900/60 bg-[#0C1410] p-6 space-y-4">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-white">
            <Shield className="h-4 w-4 text-emerald-400" />
            <span>خصائص التوافق والجودة</span>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-300">
            {mod.highlights.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-1" />
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => onOpenAiEdit(mod)}
            className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>تعديل هذا المود أو إضافة قدرات جديدة بالذكاء الاصطناعي ←</span>
          </button>
        </section>

        <section className="lg:col-span-7 rounded-xl border border-emerald-900/60 bg-[#0C1410] overflow-hidden">
          <div className="border-b border-emerald-900/60 px-5 py-3.5 flex items-center gap-2 text-sm font-semibold text-white">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <span>الأوامر والصلاحيات</span>
          </div>
          {mod.commands.length === 0 ? (
            <div className="p-6 text-sm text-slate-400">
              لم تُضف أوامر مخصصة بعد لهذا المشروع المقترح.
            </div>
          ) : (
            <div className="divide-y divide-emerald-900/40">
              {mod.commands.map((cmd) => (
                <div key={cmd.syntax} className="p-4 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <code className="font-mono text-xs text-emerald-300" dir="ltr">
                      {cmd.syntax}
                    </code>
                    {cmd.permission && (
                      <span className="font-mono text-[11px] text-slate-400" dir="ltr">
                        {cmd.permission}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300">{cmd.description}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
