# Lotten Furniture i18n Translation Glossary & Style Guide

This guide governs all `zh` (Simplified Chinese) and `my` (Bahasa Melayu) translations across the product catalog and CMS content. All terminology must stay consistent with `src/messages/zh.json` and `src/messages/my.json`.

---

## 1. Proper-Noun & Naming Policy

1. **Brand names MUST stay in English / Latin script**:
   - `Lotten`, `B2B Furniture Supply`, `NestHouZ`, `NestHouz`, `NestNordic`, `Luooma`
   - For `brands`: **do NOT translate `name`** (omit `name` from `translations`; only translate `description`).
2. **Collection / series & city proper nouns MUST stay in English / Latin script**:
   - Examples: `Alford`, `Breda`, `Brinhill`, `Castor`, `Dover`, `Malton`, `Lamar`, `Kyoto`, `Dudley`, `Ludlow`, `Loftus`, `Hutto`, `Royston`, `Oruro`, `Waldo`, `Hayton`, `Neath`, `Hampton`, `Noud`, `Nakula`, `Madrid`, `Toronto`, `Dallas`, `Denver`, `Oregon`, `Haru`, `Unity`, `Civic`, `Fortis`, `Mira`, `Clio`, `Kohana`, `Lowen`, `Veda`, `Moise`, `Ailin`, `Riku`, `Levea`, `Mercy`, `Adelia`, `Deniz`, `Hirado`, `Capri`, `Mando`, `Lome`, `Rhodes`, `Samos`, `Willingham`, `Olaine`.
   - For `collections`: **do NOT translate `name`** (omit `name` from `translations`; only translate `description`).
   - Do **not** translate place names like `Kyoto` → `京都` or `Madrid` → `马德里` when they are collection names.
3. **Product titles (`products.name`)**:
   - Keep the collection/series proper noun (in Title Case or matching clean casing) and all model codes / dimensions (`1802`, `1.5m`, `173`, `802/170`, `1600mm`, `1900mm`) intact.
   - Transform furniture types and descriptors naturally:
     - `ALFORD SIDE TABLE 1802 (SOLID)` →
       - `zh`: `Alford 1802 实木边几`
       - `my`: `Meja Sisi Alford 1802 (Kayu Padu)`
     - `BREDA 1.5M TV CABINET` →
       - `zh`: `Breda 1.5米电视柜`
       - `my`: `Kabinet TV Breda 1.5M`
     - `HIRADO SINGLE BED WITH STORAGE WITH 1900MM SIDE RAIL 173` →
       - `zh`: `Hirado 单人储物床 (配1900mm侧护栏) 173`
       - `my`: `Katil Bujang Hirado Dengan Storan & Rel Sisi 1900mm 173`
     - `CAPRI OPEN WARDROBE 802/170` →
       - `zh`: `Capri 开放式衣柜 802/170`
       - `my`: `Almari Pakaian Terbuka Capri 802/170`

---

## 2. Standard Furniture Types

| English | Simplified Chinese (`zh`) | Bahasa Melayu (`my`) |
| :--- | :--- | :--- |
| Dining Table | 餐桌 | Meja Makan |
| Coffee Table | 茶几 | Meja Kopi |
| Side Table | 边几 | Meja Sisi |
| Console Table | 玄关桌 | Meja Konsol |
| Counter Table / Bar Table | 吧台桌 / 高脚吧台 | Meja Kaunter / Meja Bar |
| Sideboard / Buffet | 餐边柜 | Almari Sisi |
| Tall Sideboard / Highboard | 高身餐边柜 / 高柜 | Almari Sisi Tinggi / Almari Tinggi |
| TV Cabinet / TV Stand | 电视柜 / 电视架 | Kabinet TV / Rak TV |
| Display Cabinet | 展示柜 | Kabinet Pameran |
| Multi Function Cabinet | 多功能收纳柜 | Kabinet Serbaguna |
| Shoe Cabinet | 鞋柜 | Kabinet Kasut |
| Dining Chair | 餐椅 | Kerusi Makan |
| Armchair | 扶手椅 | Kerusi Berlengan |
| Sofa | 沙发 | Sofa |
| Bench | 长凳 | Bangku |
| Working Desk / Writing Desk / Study Desk | 办公书桌 / 书桌 / 学习桌 | Meja Kerja / Meja Tulis / Meja Belajar |
| Bookcase / Bookshelf / Wall Shelf | 书柜 / 书架 / 墙面置物架 | Rak Buku / Rak Dinding |
| Wardrobe | 衣柜 | Almari Pakaian |
| Dresser | 梳妆台 | Meja Solek |
| Chest of Drawers | 斗柜 | Laci Berlaci |
| Nightstand / Bedside Table | 床头柜 | Meja Sisi Katil |
| Bed Frame / Queen Bed / King Bed / Single Bed | 床架 / 双人床 / 特大双人床 / 单人床 | Rangka Katil / Katil Queen / Katil King / Katil Bujang |
| Mirror / Wall Mirror | 镜子 / 挂镜 | Cermin / Cermin Dinding |

---

## 3. Materials & Finishes Terminology

| English | Simplified Chinese (`zh`) | Bahasa Melayu (`my`) |
| :--- | :--- | :--- |
| Malaysian Oak | 马来西亚橡木 | Kayu Oak Malaysia |
| Solid Malaysian Oak | 实木马来西亚橡木 | Kayu Oak Malaysia Padu |
| Solid Wood | 实木 | Kayu Padu |
| Mindy Veneer | 明迪木饰面 | Venir Mindy |
| Ash Veneer | 白蜡木饰面 | Venir Ash |
| Oak Veneer | 橡木饰面 | Venir Oak |
| Walnut Veneer | 胡桃木饰面 | Venir Walnut |
| Acacia Solid Wood | 相思木实木 | Kayu Akasia Padu |
| Acacia Veneer | 相思木饰面 | Venir Akasia |
| MDF | 中纤板 (MDF) | MDF |
| Plywood | 多层胶合板 | Papan Lapis |
| Melamine / Melamine Laminated Board | 三聚氰胺饰面板 / 三聚氰胺层压板 | Melamina / Papan Berlamina Melamina |
| High Pressure Laminate (HPL) | 高压防火板 (HPL) | Laminat Tekanan Tinggi (HPL) |
| Rattan / Synthetic Rattan | 藤编 / 仿藤编 | Rotan / Rotan Sintetik |
| Tempered Glass | 钢化玻璃 | Kaca Terbaja |
| Brushed Brass | 拉丝黄铜 | Loyang Berus |
| Matt Black Epoxy | 哑光黑环氧漆 | Epoksi Hitam Matte |
| Light Tennessee Walnut | 浅田纳西胡桃木色 | Walnut Tennessee Cerah |
| Cocoa | 可可色 | Koko |
| Natural | 原木色 | Semula Jadi |
| Cream White | 奶白色 | Putih Krim |
| Gunmetal Grey | 枪灰色 | Kelabu Gunmetal |
| White Marble / Grey Marble | 白色大理石纹 / 灰色大理石纹 | Marmar Putih / Marmar Kelabu |

---

## 4. Formatting & Quality Rules

1. **Preserve technical details verbatim**: Keep dimensions (`W600mm`, `1600mm`, `40mm`, `925mm`), model codes (`#1802`, `102/173`), URLs, and SKUs untouched.
2. **Preserve HTML & MDX/Markdown structure**: Keep all tags (`<p>`, `<ul>`, `<li>`, `<strong>`, `<a>`), headings (`#`, `##`), blockquotes (`>`), lists, and link targets intact. Translate only human-readable prose and link anchor text.
3. **No untranslated English prose**: Every sentence in `description`, `excerpt`, `body_mdx`, and `seo_description` must be natural Simplified Chinese (`zh`) or Bahasa Melayu (`my`), never left in English.
4. **Descriptive modifiers**: Translate descriptors inside titles like `(SOLID)` → `(实木)` / `(Kayu Padu)`, `2 DOOR` → `双门` / `2 Pintu`, `6 DRAWER` → `六抽屉` / `6 Laci`, `EXTENDABLE` / `EXT` → `可伸缩` / `Boleh Dipanjangkan`.
