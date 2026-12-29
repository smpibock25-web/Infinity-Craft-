import heroBanner from '../assets/images/infinity_hero_banner_1798586685213.jpg';
import stonesShowcase from '../assets/images/infinity_stones_showcase_1798586686142.jpg';
import lizakMeteorImg from '../assets/images/lizak_meteor_mod_1798586686071.jpg';
import emeraldCoreImg from '../assets/images/emerald_core_stone_1798586687148.jpg';
import aiForgeImg from '../assets/images/ai_forge_studio_1798586689385.jpg';
import guardianArtifactImg from '../assets/images/obsidian_guardian_mod_1798586687088.jpg';
import stoneRedImg from '../assets/images/stone_red_minecraft_1798587360086.jpg';
import stoneBlackImg from '../assets/images/stone_black_minecraft_1798587359948.jpg';
import stoneBlueImg from '../assets/images/stone_blue_minecraft_1798587360617.jpg';
import stoneYellowImg from '../assets/images/stone_yellow_minecraft_1798587360745.jpg';
import stoneGreenImg from '../assets/images/stone_green_minecraft_1798587361460.jpg';

import pomXmlRaw from '../../infinity-craft-plugin/pom.xml?raw';
import pluginYmlRaw from '../../infinity-craft-plugin/src/main/resources/plugin.yml?raw';
import configYmlRaw from '../../infinity-craft-plugin/src/main/resources/config.yml?raw';
import readmeMdRaw from '../../infinity-craft-plugin/README.md?raw';
import pluginJavaRaw from '../../infinity-craft-plugin/src/main/java/lizak/InfinityCraftPlugin.java?raw';
import buildWorkflowRaw from '../../.github/workflows/build-infinity-craft.yml?raw';
import deployPagesRaw from '../../.github/workflows/deploy-pages.yml?raw';

export const SITE_MEDIA = {
  heroBanner,
  stonesShowcase,
  lizakMeteorImg,
  emeraldCoreImg,
  aiForgeImg,
  guardianArtifactImg,
  stoneRedImg,
  stoneBlackImg,
  stoneBlueImg,
  stoneYellowImg,
  stoneGreenImg,
};

export interface InfinityStoneVisual {
  id: string;
  name: string;
  arabicName: string;
  power: string;
  detail: string;
  color: string;
  cmd: string;
  image: string;
}

export const INFINITY_STONES: InfinityStoneVisual[] = [
  {
    id: 'red',
    name: 'Red Stone',
    arabicName: 'الحجر الأحمر',
    power: 'Regeneration II',
    detail: 'تجديد صحة مستمر طالما الحجر داخل خانات المخزون 9–35.',
    color: '#FF2030',
    cmd: '1001',
    image: stoneRedImg,
  },
  {
    id: 'black',
    name: 'Black Stone',
    arabicName: 'الحجر الأسود',
    power: 'Resistance III',
    detail: 'مقاومة عالية للضرر تحمي اللاعب في أقوى المواجهات.',
    color: '#CBD5E1',
    cmd: '1002',
    image: stoneBlackImg,
  },
  {
    id: 'blue',
    name: 'Blue Stone',
    arabicName: 'الحجر الأزرق',
    power: 'Speed II',
    detail: 'سرعة حركة فائقة مع هالة وتوهج سماوي حول اللاعب.',
    color: '#20C0FF',
    cmd: '1003',
    image: stoneBlueImg,
  },
  {
    id: 'yellow',
    name: 'Yellow Stone',
    arabicName: 'الحجر الأصفر',
    power: 'Strength III',
    detail: 'قوة هجومية مضاعفة مع أولوية توهج ذهبية.',
    color: '#FFC020',
    cmd: '1004',
    image: stoneYellowImg,
  },
  {
    id: 'green',
    name: 'Green Stone',
    arabicName: 'الحجر الأخضر',
    power: 'Hunger Free',
    detail: 'يمنع نقص الجوع تماماً ويثبّت التشبع عند الحد الأقصى 20.',
    color: '#20D040',
    cmd: '1005',
    image: stoneGreenImg,
  },
];

export interface ModAbility {
  name: string;
  color: string;
  effect: string;
  detail: string;
  customModelData?: number;
  image?: string;
}

export interface ModCommand {
  syntax: string;
  description: string;
  permission?: string;
}

export interface ModCatalogItem {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  image: string;
  version: string;
  minecraftVersion: string;
  platform: string;
  category: 'إضافة سيرفر كاملة' | 'نظام أحجار وقدرات' | 'نظام نيازك وأحداث' | 'حزمة ملفات جاهزة';
  availability: 'source-ready' | 'included-in-core' | 'planned';
  downloadUrl?: string;
  downloadLabel?: string;
  downloadSizeLabel?: string;
  sourceNote: string;
  abilities: ModAbility[];
  commands: ModCommand[];
  permissions: Array<{ node: string; description: string; defaultAccess: string }>;
  highlights: string[];
  filesCount?: number;
}

export interface RepoProjectFile {
  path: string;
  language: 'java' | 'xml' | 'yaml' | 'markdown';
  description: string;
  content: string;
}

export const INFINITY_CRAFT_FILES: RepoProjectFile[] = [
  {
    path: 'infinity-craft-plugin/src/main/java/lizak/InfinityCraftPlugin.java',
    language: 'java',
    description: 'الملف الرئيسي لإضافة Paper وPurpur 1.21.11 (الأحجار الخمسة ونظام النيازك).',
    content: pluginJavaRaw,
  },
  {
    path: 'infinity-craft-plugin/pom.xml',
    language: 'xml',
    description: 'إعدادات Maven والبناء المستهدف لـ Java 21 وPaper API.',
    content: pomXmlRaw,
  },
  {
    path: 'infinity-craft-plugin/src/main/resources/plugin.yml',
    language: 'yaml',
    description: 'تعريف الإضافة والأمر /lizak وصلاحية الإدارة.',
    content: pluginYmlRaw,
  },
  {
    path: 'infinity-craft-plugin/src/main/resources/config.yml',
    language: 'yaml',
    description: 'إعدادات خانات المخزون والتوهج وسقوط النيازك والحفرة.',
    content: configYmlRaw,
  },
  {
    path: 'infinity-craft-plugin/README.md',
    language: 'markdown',
    description: 'دليل البناء والتثبيت وقدرات الأحجار الخمسة.',
    content: readmeMdRaw,
  },
  {
    path: '.github/workflows/build-infinity-craft.yml',
    language: 'yaml',
    description: 'سير عمل GitHub Actions لبناء ملف infinity-craft-1.0.0.jar تلقائياً.',
    content: buildWorkflowRaw,
  },
  {
    path: '.github/workflows/deploy-pages.yml',
    language: 'yaml',
    description: 'سير عمل GitHub Actions لنشر موقع Infinity Craft على GitHub Pages.',
    content: deployPagesRaw,
  },
];

export const BUILTIN_MODS: ModCatalogItem[] = [
  {
    slug: 'infinity-craft-core',
    name: 'Infinity Craft — الإضافة الأساسية',
    tagline: 'تحويل كامل من جهة السيرفر لـ Paper وPurpur 1.21.11 دون أي مود على جهاز اللاعب.',
    description:
      'إضافة متكاملة تضم الأحجار الخمسة ذات القدرات الدائمة داخل خانات المخزون 9–35 مع نظام النيازك الساقطة /lizak، مبنية بواجهة Adventure Component API الحديثة وPersistentDataContainer ودعم CustomModelData.',
    image: stonesShowcase,
    version: '1.0.0',
    minecraftVersion: '1.21.11',
    platform: 'Paper / Purpur (Java 21)',
    category: 'إضافة سيرفر كاملة',
    availability: 'source-ready',
    downloadUrl: './downloads/infinity-craft-1.0.0-source.zip',
    downloadLabel: 'تنزيل ملفات المشروع الجاهزة (ZIP)',
    downloadSizeLabel: '9.6 KB · مشروع Maven كامل',
    sourceNote:
      'يحتوي الملف القابل للتنزيل على الكود المصدري الحقيقي الكامل (Java + pom.xml + plugin.yml + config.yml + GitHub Actions) جاهزاً للبناء الفوري إلى JAR عبر Maven أو GitHub Actions.',
    abilities: [
      {
        name: 'Red Stone — الحجر الأحمر',
        color: '#FF2030',
        effect: 'Regeneration II',
        detail: 'تجديد صحة مستمر طالما الحجر داخل خانات المخزون 9–35.',
        customModelData: 1001,
        image: stoneRedImg,
      },
      {
        name: 'Black Stone — الحجر الأسود',
        color: '#CBD5E1',
        effect: 'Resistance III',
        detail: 'مقاومة عالية للضرر تجعل اللاعب صامداً في المواجهات الصعبة.',
        customModelData: 1002,
        image: stoneBlackImg,
      },
      {
        name: 'Blue Stone — الحجر الأزرق',
        color: '#20C0FF',
        effect: 'Speed II',
        detail: 'سرعة حركة محسّنة عبر الخريطة مع لون فريق متوهج سماوي.',
        customModelData: 1003,
        image: stoneBlueImg,
      },
      {
        name: 'Yellow Stone — الحجر الأصفر',
        color: '#FFC020',
        effect: 'Strength III',
        detail: 'قوة هجومية عالية للقتال مع أولوية توهج ذهبية.',
        customModelData: 1004,
        image: stoneYellowImg,
      },
      {
        name: 'Green Stone — الحجر الأخضر',
        color: '#20D040',
        effect: 'Hunger Free',
        detail: 'يثبّت مستوى الجوع والتشبع عند 20 تلقائياً عبر FoodLevelChangeEvent.',
        customModelData: 1005,
        image: stoneGreenImg,
      },
    ],
    commands: [
      { syntax: '/lizak', description: 'إسقاط دفعة نيازك افتراضية حول موقع اللاعب.', permission: 'infinitycraft.admin' },
      { syntax: '/lizak <1-100> stone [red|black|blue|yellow|green]', description: 'إسقاط نيازك تحمل حجراً محدداً أو عشوائياً.', permission: 'infinitycraft.admin' },
      { syntax: '/lizak give <player> <color>', description: 'منح حجر إنفينيتي مباشرة إلى لاعب محدد.', permission: 'infinitycraft.admin' },
      { syntax: '/lizak list', description: 'عرض قائمة الأحجار الخمسة وقدراتها داخل اللعبة.', permission: 'infinitycraft.admin' },
    ],
    permissions: [
      { node: 'infinitycraft.admin', description: 'يتيح إسقاط النيازك ومنح الأحجار وعرض القائمة.', defaultAccess: 'OP' },
    ],
    highlights: [
      'متوافق 100% من جهة السيرفر مع لاعبي الفانيليا دون الحاجة لتنزيل مودات.',
      'تنظيف تلقائي للتأثيرات والفرق عند خروج اللاعب أو موته أو إعادة تحميل الإضافة.',
      'ملف config.yml مخصص للتحكم في خانات المخزون والتوهج والانفجار ونصف القطر.',
      'يتضمن CustomModelData من 1001 إلى 1005 لدعم حزم الموارد الاختيارية.',
    ],
    filesCount: 6,
  },
  {
    slug: 'lizak-meteor-system',
    name: 'Lizak Meteor System — نظام النيازك الساقطة',
    tagline: 'أمطار نيزكية قابلة للتخصيص تُسقط حفراً بركانية وأحجار إنفينيتي نادرة.',
    description:
      'نظام أحداث جوي متكامل داخل إضافة Infinity Craft يُطلق نيازك متوهجة بجزيئات Flame وDust البرتقالية وأصوات الإطلاق والانفجار، ويشكّل حفراً عشوائية من Obsidian وCrying Obsidian وMagma Block وBlackstone وPacked Ice.',
    image: lizakMeteorImg,
    version: '1.0.0',
    minecraftVersion: '1.21.11',
    platform: 'Paper / Purpur (Java 21)',
    category: 'نظام نيازك وأحداث',
    availability: 'included-in-core',
    downloadUrl: './downloads/infinity-craft-1.0.0-source.zip',
    downloadLabel: 'تنزيل الحزمة المصدريّة الكاملة (ZIP)',
    downloadSizeLabel: 'مضمّن داخل مشروع Infinity Craft',
    sourceNote: 'هذا النظام جزء أساسي من ملف InfinityCraftPlugin.java داخل الحزمة المصدرية المتاحة للتنزيل.',
    abilities: [
      {
        name: 'تسلسل سقوط متدرّج',
        color: '#FF7A18',
        effect: 'Dynamic Rain',
        detail: 'يُسقط بين 1 و100 نيزك بتأخير عشوائي وسرعة قابلة للتعديل في config.yml.',
      },
      {
        name: 'تشكيل الحفرة التلقائي',
        color: '#A855F7',
        effect: 'Crater Blocks',
        detail: 'يضع بلوكات Obsidian وCrying Obsidian وMagma وBlackstone وSnow وPacked Ice.',
      },
      {
        name: 'حامل الحجر النادر',
        color: '#34D399',
        effect: 'Stone Drop',
        detail: 'يمكن تحديد نيزك واحد يحمل حجراً معيناً أو عشوائياً ليسقط عند لحظة الاصطدام.',
      },
    ],
    commands: [
      { syntax: '/lizak 10 stone green', description: 'إسقاط 10 نيازك أحدها يحمل الحجر الأخضر.', permission: 'infinitycraft.admin' },
      { syntax: '/lizak 30', description: 'إسقاط 30 نيزكاً عشوائياً في محيط اللاعب.', permission: 'infinitycraft.admin' },
    ],
    permissions: [
      { node: 'infinitycraft.admin', description: 'تشغيل وإدارة أمطار النيازك داخل السيرفر.', defaultAccess: 'OP' },
    ],
    highlights: [
      'التحقق من تحميل الـ Chunk قبل تحديث مسار النيزك لمنع أي هبوط في أداء السيرفر.',
      'خيار تفعيل أو إيقاف تدمير البلوكات والنيران عبر config.yml.',
      'جزيئات وأصوات متوافقة كلياً مع Paper وPurpur بدون أي مودات عميل.',
    ],
    filesCount: 1,
  },
  {
    slug: 'emerald-hunger-core',
    name: 'Green Stone — جوهر الزمرد الأبدي',
    tagline: 'الحجر الأخضر المخصص لتثبيت الجوع والتشبع بالكامل وحفظ نشاط اللاعب.',
    description:
      'وحدة الحجر الأخضر داخل Infinity Craft تعتمد على مراقبة المخزون بالإضافة إلى معالجة حدث FoodLevelChangeEvent لإلغاء نقص الجوع فوراً وإبقاء التشبع عند الحد الأقصى 20 طوال مدة حمل الحجر.',
    image: stoneGreenImg,
    version: '1.0.0',
    minecraftVersion: '1.21.11',
    platform: 'Paper / Purpur (Java 21)',
    category: 'نظام أحجار وقدرات',
    availability: 'included-in-core',
    downloadUrl: './downloads/infinity-craft-1.0.0-source.zip',
    downloadLabel: 'تنزيل الحزمة المصدريّة الكاملة (ZIP)',
    downloadSizeLabel: 'مضمّن داخل مشروع Infinity Craft',
    sourceNote: 'يتوفر منطق الحجر الأخضر وإعدادات CustomModelData: 1005 ضمن الكود المصدري الحقيقي للمشروع.',
    abilities: [
      {
        name: 'منع الجوع التام',
        color: '#20D040',
        effect: 'Hunger Free',
        detail: 'إلغاء FoodLevelChangeEvent وتثبيت الجوع والتشبع عند 20.',
        customModelData: 1005,
        image: stoneGreenImg,
      },
      {
        name: 'توهج الفريق الأخضر',
        color: '#34D399',
        effect: 'Glowing Outline',
        detail: 'تطبيق تأثير Glowing مع فريق ic_green داخل Main Scoreboard.',
        image: emeraldCoreImg,
      },
    ],
    commands: [
      { syntax: '/lizak give <player> green', description: 'إعطاء جوهر الزمرد الأخضر للاعب مباشرة.', permission: 'infinitycraft.admin' },
    ],
    permissions: [
      { node: 'infinitycraft.admin', description: 'منح الحجر الأخضر للاعبين.', defaultAccess: 'OP' },
    ],
    highlights: [
      'يُحفظ تعريف الحجر عبر PersistentDataContainer لمنع التزوير.',
      'متاح لخانات المخزون الأساسية 9 إلى 35 كما في المود الأصلي.',
    ],
  },
  {
    slug: 'guardian-relic-pack',
    name: 'Guardian Relics — حزمة دروع وأسلحة الظلام',
    tagline: 'نموذج توسعة قابل للإنشاء والتعديل مباشرة في استوديو الذكاء الاصطناعي.',
    description:
      'تصميم مقترح لتوسعة Infinity Craft تضيف درع وسيف الحارس من حجر البازلت والزمرد مع قدرات دفاعية وهجومية مخصصة. ملفاته غير منشورة بعد؛ يمكنك إنشاؤه وتخصيص كوده مباشرة عبر قسم الذكاء الاصطناعي.',
    image: guardianArtifactImg,
    version: 'قيد التصميم',
    minecraftVersion: '1.21.x',
    platform: 'Paper / Purpur (Server-Side)',
    category: 'حزمة ملفات جاهزة',
    availability: 'planned',
    sourceNote: 'لا يوجد ملف تنزيل لهذا المشروع بعد حتى لا نعرض أزراراً وهمية. افتح استوديو الذكاء الاصطناعي لإنشائه وتوليد ملفاته فعلياً.',
    abilities: [
      {
        name: 'درع الزمرد الأسود',
        color: '#10B981',
        effect: 'Shield Guard (مقترح)',
        detail: 'مخطط لصد الموجات وإرجاع ضرر محدود للمهاجمين عند التحصن.',
      },
      {
        name: 'سيف الرونية الخضراء',
        color: '#34D399',
        effect: 'Emerald Strike (مقترح)',
        detail: 'ضربات بجزيئات خضراء مع وقت تهدئة مخصص في الإعدادات.',
      },
    ],
    commands: [],
    permissions: [],
    highlights: [
      'مُدرج كفكرة توسعة واضحة بدون زر تنزيل وهمي.',
      'يمكنك توليده بالكامل في ثوانٍ داخل قسم «الذكاء الاصطناعي».',
    ],
  },
];
