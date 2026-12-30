<p align="center"><img src="icon-512.png" width="120" alt=""></p>

# homebridge-loop-sensor

[![Donate](https://img.shields.io/badge/Donate-PayPal-blue?logo=paypal)](https://paypal.me/orenasher)

מתג + חיישן ל-HomeKit. **כשהמתג דלוק**, החיישן נדלק לרגע (ברירת מחדל 2 שניות) כל X זמן. **כשהמתג כבוי** – שום דבר לא רץ.

A HomeKit switch that pulses a sensor every X minutes while it's on. When the switch is off, nothing runs (no timers at all).

<!-- community-links:start -->
<div align="center">

<a href="https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M"><img alt="Follow the WhatsApp channel" src="https://img.shields.io/badge/Follow%20the%20WhatsApp%20channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" height="64"></a>

<h3>Apple Home Israel · בית חכם</h3>

<b>New plugins, updates and smart-home tips – first on the WhatsApp channel</b><br>
<b>פלאגינים חדשים, עדכונים וטיפים לבית החכם – קודם כל בערוץ הוואטסאפ</b>

<a href="https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M"><b>👈 לחצו כאן ועקבו אחרי הערוץ בוואטסאפ 👉</b></a>

<a href="https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5"><img alt="WhatsApp community" src="https://img.shields.io/badge/WhatsApp%20community-128C7E?style=for-the-badge&logo=whatsapp&logoColor=white"></a>
<a href="https://www.facebook.com/share/g/1DbzBW7MWB/"><img alt="Facebook group" src="https://img.shields.io/badge/Facebook%20group-1877F2?style=for-the-badge&logo=facebook&logoColor=white"></a>
<a href="https://www.facebook.com/share/18DkzAx47R/"><img alt="Facebook page" src="https://img.shields.io/badge/Facebook%20page-0866FF?style=for-the-badge&logo=facebook&logoColor=white"></a>
<a href="https://t.me/homekitisrael"><img alt="Telegram" src="https://img.shields.io/badge/Telegram-229ED9?style=for-the-badge&logo=telegram&logoColor=white"></a>
<a href="https://www.instagram.com/homekitisrael"><img alt="Instagram" src="https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white"></a>
<a href="https://www.tiktok.com/@homekitisrael"><img alt="TikTok" src="https://img.shields.io/badge/TikTok-000000?style=for-the-badge&logo=tiktok&logoColor=white"></a>

</div>
<!-- community-links:end -->

## ⚙️ Settings screen · מסך ההגדרות

**English** – The settings screen looks like iPhone Settings:

1. Open **Plugins → Loop Sensor → Settings** in Homebridge UI.
2. Pick the language at the top (🌐 **Language**). English is the default. You can choose 🇺🇸 English, 🇮🇱 עברית, 🇸🇦 العربية, 🇫🇷 Français, 🇩🇪 Deutsch, 🇪🇸 Español, 🇧🇷 Português, 🇷🇺 Русский, 🇺🇦 Українська, 🇬🇷 Ελληνικά, 🇬🇪 ქართული, 🇮🇳 हिन्दी, 🇨🇳 中文 or 🇯🇵 日本語. Only the settings screen changes.
3. Every loop and guard has an **on/off toggle**. Off = it stays in HomeKit and your automations are kept, but it does nothing until you turn it back on.
4. Tap the **▾** arrow to edit an item: name, mode, times, sensor type and more options.
   - **▶︎ Test now** – triggers the sensor once right away, so you can check your Home automation without waiting (works after the item is saved and Homebridge was restarted).
   - **⧉ Duplicate** – a copy with the same settings, just give it a new name.
5. Tap **Save**, then restart Homebridge (or the plugin's child bridge).

**עברית** – מסך ההגדרות נראה כמו ההגדרות באייפון:

1. ב‑Homebridge UI פותחים **Plugins ← Loop Sensor ← Settings**.
2. בוחרים שפה למעלה (🌐 **שפה**). ברירת המחדל היא אנגלית, ויש 14 שפות, כולל עברית. רק מסך ההגדרות משתנה.
3. לכל לופ ושומר יש **מתג הפעלה/כיבוי**. כבוי = נשאר ב‑HomeKit והאוטומציות נשמרות, אבל לא עושה כלום עד שמדליקים שוב.
4. לוחצים על החץ **▾** כדי לערוך: שם, מצב, זמנים, סוג חיישן ואפשרויות נוספות.
   - **▶︎ בדיקה עכשיו** – מפעיל את החיישן פעם אחת מיד, כדי לבדוק את האוטומציה בבית בלי לחכות (עובד אחרי שהפריט נשמר ו‑Homebridge הופעל מחדש).
   - **⧉ שכפול** – עותק עם אותן הגדרות, רק נותנים לו שם חדש.
5. לוחצים **Save** ועושים הפעלה מחדש ל‑Homebridge (או ל‑Child Bridge של הפלאגין).

## 🧩 Dummy accessories · אביזרי דמה

**English** – Any kind of Apple Home accessory, without a real device: for automations, scenes and tests. What you set in the Home app shows right away and is remembered after a restart.

1. In the settings screen, scroll to **Dummy accessories** and tap **＋ Add accessory**.
2. Give it a name and pick the **Type**:
   - **Controls:** switch, outlet, light bulb, fan, lock, garage door, blinds, door, window, faucet / sprinkler, security system, button
   - **Climate:** air conditioner, thermostat, air purifier, humidifier
   - **Sensors:** contact, motion, occupancy, leak, smoke, carbon monoxide, carbon dioxide, temperature, humidity, light, air quality
3. Sensors get a **switch that triggers them** (on = the sensor is triggered) – use it in automations. You can turn that switch off.
4. Optional: **Turns off by itself after X seconds**, a fixed value for number sensors (temperature, humidity, light, air quality), and **▶︎ Test now** for sensors and buttons.
5. Tap **Save** and restart Homebridge.

**עברית** – כל סוג של אביזר ב‑Apple Home, בלי מכשיר אמיתי: לאוטומציות, תרחישים ובדיקות. מה שמגדירים באפליקציית הבית מוצג מיד ונשמר גם אחרי הפעלה מחדש.

1. במסך ההגדרות גוללים ל**אביזרי דמה** ולוחצים **＋ הוספת אביזר**.
2. נותנים שם ובוחרים **סוג**:
   - **שליטה:** מתג, שקע, נורה, מאוורר, מנעול, דלת חניה, תריס, דלת, חלון, ברז / ממטרה, מערכת אזעקה, כפתור
   - **אקלים:** מזגן, תרמוסטט, מטהר אוויר, מכשיר אדים
   - **חיישנים:** מגע, תנועה, נוכחות, נזילה, עשן, פחמן חד־חמצני, פחמן דו־חמצני, טמפרטורה, לחות, אור, איכות אוויר
3. לחיישנים יש **מתג שמפעיל אותם** (דלוק = החיישן מופעל) – משתמשים בו באוטומציות. אפשר לכבות את המתג הזה.
4. לא חובה: **נכבה לבד אחרי X שניות**, ערך קבוע לחיישני מספרים (טמפרטורה, לחות, אור, איכות אוויר), ו**▶︎ בדיקה עכשיו** לחיישנים ולכפתורים.
5. לוחצים **Save** ומפעילים מחדש את Homebridge.

## למה זה טוב
אוטומציות שחוזרות על עצמן, למשל: "כל 2 דקות, אם המזגן דלוק והחלון בחדר פתוח – ההומפוד מכריז".

## תכונות
- כמה לופים שרוצים, לכל אחד זמן משלו (שניות / דקות / שעות)
- שלושה מצבים: **לופ** (חוזר כל X זמן), **פעם אחת** (ספירה לאחור – החיישן נדלק פעם אחת והמתג נכבה לבד), או **מתג דמה** (רק מתג, בלי חיישן ובלי תזמון)
- סוג חיישן לבחירה: Contact, Motion, Occupancy, Leak (התראה קריטית)
- סוג מתג לבחירה: Switch, Outlet, Lightbulb
- משך "הדלקה" של החיישן (שניות)
- בחירה מתי הלופ מתחיל: מיד כשהמתג נדלק, או רק אחרי הזמן שנבחר
- כיבוי אוטומטי של המתג אחרי X דקות (אופציונלי)
- זוכר את מצב המתג אחרי הפעלה מחדש של Homebridge
- קל: טיימר אחד לכל לופ, ורק כשהמתג דלוק. בלי לוג על כל הפעלה (אלא אם מסמנים Debug)

## הגדרה

```json
{
  "platform": "LoopSensor",
  "name": "Loop Sensor",
  "loops": [
    {
      "name": "לופ מזגן",
      "switchType": "switch",
      "sensorType": "contact",
      "interval": 2,
      "intervalUnit": "minutes",
      "pulseSeconds": 2
    }
  ]
}
```

| שדה | ברירת מחדל | הסבר |
|---|---|---|
| `name` | – | שם הלופ (חובה) |
| `enabled` | `true` | `false` = כבוי: נשאר ב‑HomeKit והאוטומציות נשמרות, אבל לא עושה כלום · Off: stays in HomeKit, does nothing |
| `mode` | `loop` | `loop` = חוזר כל X זמן, `once` = ספירה לאחור, החיישן נדלק פעם אחת והמתג נכבה, `switch` = מתג דמה בלבד |
| `switchType` | `switch` | `switch` / `outlet` / `lightbulb` |
| `sensorType` | `contact` | `contact` / `motion` / `occupancy` / `leak` |
| `interval` + `intervalUnit` | `2` `minutes` | כל כמה זמן החיישן נדלק (מינימום 10 שניות) |
| `pulseSeconds` | `2` | כמה זמן החיישן נשאר דלוק |
| `startMode` | `immediate` | `immediate` = החיישן נדלק מיד עם המתג, `afterInterval` = ההפעלה הראשונה רק אחרי הזמן שנבחר |
| `autoOffMinutes` | `0` | כיבוי אוטומטי של המתג (0 = אף פעם) |
| `rememberState` | `true` | לשחזר את מצב המתג אחרי ריסטארט |
| `switchName` / `sensorName` | – | שמות מותאמים |
| `debug` | `false` | שורת לוג על כל הפעלה של החיישן |
| `language` (ברמת הפלטפורמה) | `en` | שפת מסך ההגדרות בלבד · Settings screen language only: `en` `he` `ar` `fr` `de` `es` `pt` `ru` `uk` `el` `ka` `hi` `zh` `ja` |


> 📢 **רוצים להתעדכן?** [עקבו אחרי ערוץ הוואטסאפ](https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M) – פלאגינים חדשים ועדכונים קודם כל שם. צריכים עזרה? שאלו ב[קהילת הוואטסאפ](https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5), ב[קבוצת הפייסבוק](https://www.facebook.com/share/g/1DbzBW7MWB/) או ב[טלגרם](https://t.me/homekitisrael). עקבו גם ב[אינסטגרם](https://www.instagram.com/homekitisrael) וב[טיקטוק](https://www.tiktok.com/@homekitisrael).

## דוגמה לאוטומציה
1. אוטומציה: כשהמזגן נדלק → להדליק "לופ מזגן". כשהמזגן כבה → לכבות.
2. אוטומציה: כשחיישן "לופ מזגן" נפתח → המרה לקיצור דרך → **אם** החלון פתוח → לנגן בהומפוד.

## License
MIT © Oren Asher

## שומר חלונות (Guard)
מזגן דלוק **וגם** לפחות חלון/דלת אחת פתוחה במשך X זמן ← חיישן היציאה נדלק פעם אחת (למשל כדי לכבות את המזגן).
כל החלונות נסגרו או המזגן כבה ← הספירה מתבטלת. פתיחה מחדש ← הספירה מתחילה מאפס.

הפלאגין יוצר מתג "מזגן", מתג לכל חלון/דלת, וחיישן יציאה. אוטומציות (כל אחת שורה אחת):
- כל חלון: נפתח ← להדליק "חלון X", נסגר ← לכבות "חלון X"
- מזגן נדלק/כבה ← להדליק/לכבות "מזגן"
- חיישן היציאה נפתח ← לכבות את המזגן

```json
"guards": [
  {
    "name": "כיבוי מזגן - חלון פתוח",
    "conditionName": "מזגן",
    "inputs": ["חלון סלון", "דלת מרפסת", "חלון תומר"],
    "delay": 30,
    "delayUnit": "minutes"
  }
]
```

## Support

If this plugin saves you time, you can buy me a coffee: [paypal.me/orenasher](https://paypal.me/orenasher). Thank you!

<!-- community-links-footer:start -->
## 📢 Community · קהילה

<div align="center">

<a href="https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M"><img alt="Follow the WhatsApp channel" src="https://img.shields.io/badge/Follow%20the%20WhatsApp%20channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" height="64"></a>

</div>

**English** – Join **Apple Home Israel**, Israel's Apple Home community. The best way to stay in the loop is the **WhatsApp channel**: new plugins, updates and smart-home tips are posted there first.

| | Where | |
|:--:|---|---|
| ![](https://img.shields.io/badge/WhatsApp-25D366?style=flat-square&logo=whatsapp&logoColor=white) | **WhatsApp channel** – news first ⭐ | **[Follow](https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M)** |
| ![](https://img.shields.io/badge/WhatsApp-128C7E?style=flat-square&logo=whatsapp&logoColor=white) | WhatsApp community – questions and help | [Join](https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5) |
| ![](https://img.shields.io/badge/Facebook-1877F2?style=flat-square&logo=facebook&logoColor=white) | Facebook group – Apple HomeKit Israel | [Join](https://www.facebook.com/share/g/1DbzBW7MWB/) |
| ![](https://img.shields.io/badge/Facebook-0866FF?style=flat-square&logo=facebook&logoColor=white) | Facebook page | [Like](https://www.facebook.com/share/18DkzAx47R/) |
| ![](https://img.shields.io/badge/Telegram-229ED9?style=flat-square&logo=telegram&logoColor=white) | Telegram channel | [Join](https://t.me/homekitisrael) |
| ![](https://img.shields.io/badge/Instagram-E4405F?style=flat-square&logo=instagram&logoColor=white) | Instagram | [Follow](https://www.instagram.com/homekitisrael) |
| ![](https://img.shields.io/badge/TikTok-000000?style=flat-square&logo=tiktok&logoColor=white) | TikTok | [Follow](https://www.tiktok.com/@homekitisrael) |

**עברית** – הצטרפו ל‑**בית חכם – Apple Home Israel**, קהילת הבית החכם של אפל בישראל. הדרך הכי טובה להתעדכן היא **ערוץ הוואטסאפ**: פלאגינים חדשים, עדכונים וטיפים מתפרסמים שם קודם.

| | איפה | |
|:--:|---|---|
| ![](https://img.shields.io/badge/WhatsApp-25D366?style=flat-square&logo=whatsapp&logoColor=white) | **ערוץ הוואטסאפ** – החדשות קודם כל ⭐ | **[עקבו](https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M)** |
| ![](https://img.shields.io/badge/WhatsApp-128C7E?style=flat-square&logo=whatsapp&logoColor=white) | הקהילה בוואטסאפ – שאלות ועזרה | [הצטרפו](https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5) |
| ![](https://img.shields.io/badge/Facebook-1877F2?style=flat-square&logo=facebook&logoColor=white) | הקבוצה בפייסבוק – Apple HomeKit ישראל | [הצטרפו](https://www.facebook.com/share/g/1DbzBW7MWB/) |
| ![](https://img.shields.io/badge/Facebook-0866FF?style=flat-square&logo=facebook&logoColor=white) | הדף בפייסבוק | [לייק](https://www.facebook.com/share/18DkzAx47R/) |
| ![](https://img.shields.io/badge/Telegram-229ED9?style=flat-square&logo=telegram&logoColor=white) | ערוץ הטלגרם | [הצטרפו](https://t.me/homekitisrael) |
| ![](https://img.shields.io/badge/Instagram-E4405F?style=flat-square&logo=instagram&logoColor=white) | אינסטגרם | [עקבו](https://www.instagram.com/homekitisrael) |
| ![](https://img.shields.io/badge/TikTok-000000?style=flat-square&logo=tiktok&logoColor=white) | טיקטוק | [עקבו](https://www.tiktok.com/@homekitisrael) |
<!-- community-links-footer:end -->
