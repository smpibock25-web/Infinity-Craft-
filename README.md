<div dir="rtl" align="center">

# Infinity Craft

**موقع ومشروع إضافة Minecraft Server-Side (Paper / Purpur 1.21.11 · Java 21)**

![صورة Infinity Craft الرئيسية](public/images/infinity-craft-hero.jpg)

</div>

<div dir="rtl">

## Infinity Craft Stones — الأحجار الخمسة

![عرض أحجار Infinity Craft الخمسة](public/images/infinity-craft-stones-showcase.jpg)

تعمل الأحجار الخمسة تلقائياً من جهة السيرفر بمجرد وجودها في خانات المخزون **9–35** دون حاجة اللاعبين لتثبيت أي مود على أجهزتهم.

<table>
  <thead>
    <tr>
      <th align="center">الصورة</th>
      <th align="center">اسم الحجر</th>
      <th align="center">القدرة</th>
      <th align="center">CustomModelData</th>
      <th align="right">وصف القدرة</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center"><img src="public/images/stones/red-stone.jpg" alt="الحجر الأحمر - Red Stone" width="120" /></td>
      <td align="center"><strong>الحجر الأحمر</strong><br/><code>Red Stone</code></td>
      <td align="center"><code>Regeneration II</code></td>
      <td align="center"><code>1001</code></td>
      <td align="right">تجديد صحة مستمر طالما الحجر داخل خانات المخزون 9–35.</td>
    </tr>
    <tr>
      <td align="center"><img src="public/images/stones/blue-stone.jpg" alt="الحجر الأزرق - Blue Stone" width="120" /></td>
      <td align="center"><strong>الحجر الأزرق</strong><br/><code>Blue Stone</code></td>
      <td align="center"><code>Speed II</code></td>
      <td align="center"><code>1003</code></td>
      <td align="right">سرعة حركة فائقة مع هالة وتوهج سماوي حول اللاعب.</td>
    </tr>
    <tr>
      <td align="center"><img src="public/images/stones/black-stone.jpg" alt="الحجر الأسود - Black Stone" width="120" /></td>
      <td align="center"><strong>الحجر الأسود</strong><br/><code>Black Stone</code></td>
      <td align="center"><code>Resistance III</code></td>
      <td align="center"><code>1002</code></td>
      <td align="right">مقاومة عالية للضرر تحمي اللاعب في أقوى المواجهات.</td>
    </tr>
    <tr>
      <td align="center"><img src="public/images/stones/yellow-stone.jpg" alt="الحجر الأصفر - Yellow Stone" width="120" /></td>
      <td align="center"><strong>الحجر الأصفر</strong><br/><code>Yellow Stone</code></td>
      <td align="center"><code>Strength III</code></td>
      <td align="center"><code>1004</code></td>
      <td align="right">قوة هجومية مضاعفة مع أولوية توهج ذهبية.</td>
    </tr>
    <tr>
      <td align="center"><img src="public/images/stones/green-stone.jpg" alt="الحجر الأخضر - Green Stone" width="120" /></td>
      <td align="center"><strong>الحجر الأخضر</strong><br/><code>Green Stone</code></td>
      <td align="center"><code>Hunger Free</code></td>
      <td align="center"><code>1005</code></td>
      <td align="right">يمنع نقص الجوع تماماً ويثبّت التشبع عند الحد الأقصى 20.</td>
    </tr>
  </tbody>
</table>

## صور المشروع والمودات

<table>
  <tr>
    <td align="center" width="25%">
      <img src="public/images/mods/lizak-meteor.jpg" alt="نظام النيازك Lizak" width="220" /><br/>
      <strong>نظام النيازك</strong><br/>
      <code>public/images/mods/lizak-meteor.jpg</code>
    </td>
    <td align="center" width="25%">
      <img src="public/images/mods/emerald-core.jpg" alt="نواة الزمرد" width="220" /><br/>
      <strong>نواة الزمرد</strong><br/>
      <code>public/images/mods/emerald-core.jpg</code>
    </td>
    <td align="center" width="25%">
      <img src="public/images/mods/obsidian-guardian.jpg" alt="حارس الأوبسيديان" width="220" /><br/>
      <strong>حارس الأوبسيديان</strong><br/>
      <code>public/images/mods/obsidian-guardian.jpg</code>
    </td>
    <td align="center" width="25%">
      <img src="public/images/mods/ai-forge-studio.jpg" alt="استوديو الذكاء الاصطناعي" width="220" /><br/>
      <strong>استوديو التطوير</strong><br/>
      <code>public/images/mods/ai-forge-studio.jpg</code>
    </td>
  </tr>
</table>

## هيكل ملفات المستودع

```text
.
├── README.md                                  # الصفحة الرئيسية للمستودع مع الصور ووصف الأحجار
├── index.html                                 # صفحة الدخول للموقع
├── package.json & package-lock.json           # الاعتماديات وأوامر البناء
├── vite.config.ts                             # إعدادات Vite للنشر على GitHub Pages (base: './')
├── public/
│   ├── downloads/
│   │   └── infinity-craft-1.0.0-source.zip    # حزمة ملفات المصدر الجاهزة للتنزيل
│   └── images/
│       ├── infinity-craft-hero.jpg            # الصورة الرئيسية للمشروع
│       ├── infinity-craft-stones-showcase.jpg # صورة عرض الأحجار الخمسة
│       ├── stones/
│       │   ├── stones.json                    # بيانات الأحجار (الأسماء، القدرات، CustomModelData)
│       │   ├── red-stone.jpg                  # الحجر الأحمر
│       │   ├── blue-stone.jpg                 # الحجر الأزرق
│       │   ├── black-stone.jpg                # الحجر الأسود
│       │   ├── yellow-stone.jpg               # الحجر الأصفر
│       │   └── green-stone.jpg                # الحجر الأخضر
│       └── mods/
│           ├── lizak-meteor.jpg
│           ├── emerald-core.jpg
│           ├── obsidian-guardian.jpg
│           └── ai-forge-studio.jpg
├── src/
│   ├── App.tsx                                # واجهة موقع Infinity Craft وقسم Infinity Craft Stones
│   ├── index.css                              # أنماط التصميم الداكن الأخضر (Tailwind CSS)
│   ├── assets/images/                         # نسخ الصور المربوطة مباشرة بحزمة Vite
│   ├── data/
│   │   ├── infinityCraftData.ts               # بيانات الأحجار والمودات والوسائط
│   │   └── infinityCraftFiles.ts              # لقطات ملفات الإضافة وworkflows للعرض داخل الموقع
│   └── components/                            # صفحات المودات، الرفع، المشاريع، والاستوديو
├── infinity-craft-plugin/                     # كود إضافة Paper / Purpur (Java 21 + Maven)
│   ├── pom.xml
│   ├── README.md
│   └── src/main/
│       ├── java/lizak/InfinityCraftPlugin.java
│       └── resources/ (plugin.yml, config.yml)
└── .github/workflows/
    ├── deploy-pages.yml                       # نشر الموقع تلقائياً على GitHub Pages
    └── build-infinity-craft.yml               # بناء ملف JAR للإضافة عبر Maven
```

## التشغيل والبناء المحلي

```bash
npm ci
npm run build
```

## بناء إضافة Paper / Purpur

```bash
cd infinity-craft-plugin
mvn -B -DskipTests package
```

الناتج: `infinity-craft-plugin/target/infinity-craft-1.0.0.jar`

</div>
