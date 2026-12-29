import type { BuildStatus, ModFeatureItem, ModLoaderType } from '../../shared/types.ts';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const LOADER_LABELS: Record<ModLoaderType, string> = {
  fabric: 'Fabric',
  forge: 'Forge',
  neoforge: 'NeoForge',
  quilt: 'Quilt',
  'bukkit-paper': 'Paper / Bukkit',
  datapack: 'Datapack',
  resourcepack: 'Resource Pack',
  unknown: 'غير محدد',
};

export const BUILD_STATUS_META: Record<BuildStatus, { label: string; tone: string }> = {
  idle: { label: 'بانتظار البناء', tone: 'text-slate-600 dark:text-slate-400' },
  generating: { label: 'جارٍ توليد الكود', tone: 'text-amber-600 dark:text-amber-400' },
  preparing_toolchain: { label: 'جارٍ تجهيز Java 21 وMaven', tone: 'text-amber-600 dark:text-amber-400' },
  building: { label: 'جارٍ بناء ملف JAR فعلياً', tone: 'text-amber-600 dark:text-amber-400' },
  repairing: { label: 'جارٍ إصلاح أخطاء الكود وإعادة البناء', tone: 'text-amber-600 dark:text-amber-400' },
  succeeded: { label: 'نجح البناء والتحقق من JAR', tone: 'text-emerald-600 dark:text-emerald-400' },
  failed: { label: 'فشل البناء', tone: 'text-rose-600 dark:text-rose-400' },
};

export const SUPPORT_LABELS: Record<ModFeatureItem['serverSideSupport'], { label: string; tone: string }> = {
  full: { label: 'دعم كامل من السيرفر', tone: 'text-emerald-600 dark:text-emerald-400' },
  adapted: { label: 'مكيّف لـ Paper/Purpur', tone: 'text-sky-600 dark:text-sky-400' },
  resourcepack: { label: 'عبر حزمة موارد السيرفر', tone: 'text-amber-600 dark:text-amber-400' },
  partial: { label: 'دعم جزئي', tone: 'text-rose-600 dark:text-rose-400' },
};

export const FEATURE_CATEGORY_LABELS: Record<ModFeatureItem['category'], string> = {
  item: 'أداة / عنصر',
  block: 'بلوك',
  command: 'أمر',
  mechanic: 'ميكانيكية لعب',
  event: 'حدث',
  entity: 'كائن',
  recipe: 'وصفة تصنيع',
  gui: 'واجهة قائمة',
  worldgen: 'توليد عالم',
  permission: 'صلاحية',
  other: 'وظيفة أخرى',
};

export const FILE_CATEGORY_LABELS: Record<string, string> = {
  code: 'كود',
  manifest: 'تعريف المود',
  image: 'صورة',
  data: 'بيانات',
  lang: 'لغة',
  model: 'نموذج',
  sound: 'صوت',
  config: 'إعدادات',
  binary: 'ثنائي',
  other: 'أخرى',
};

export const IMAGE_CATEGORY_LABELS: Record<string, string> = {
  all: 'الكل',
  icon: 'الأيقونات',
  'texture-item': 'العناصر',
  'texture-block': 'البلوكات',
  'texture-entity': 'الكائنات',
  'texture-gui': 'الواجهات',
  'texture-other': 'خامات أخرى',
  asset: 'صور عامة',
};
