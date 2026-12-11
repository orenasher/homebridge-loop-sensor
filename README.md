<p align="center"><img src="icon-512.png" width="120" alt=""></p>

# homebridge-loop-sensor

[![Donate](https://img.shields.io/badge/Donate-PayPal-blue?logo=paypal)](https://paypal.me/orenasher)

מתג + חיישן ל-HomeKit. **כשהמתג דלוק**, החיישן נדלק לרגע (ברירת מחדל 2 שניות) כל X זמן. **כשהמתג כבוי** – שום דבר לא רץ.

A HomeKit switch that pulses a sensor every X minutes while it's on. When the switch is off, nothing runs (no timers at all).

<!-- community-links:start -->
> [!TIP]
> **💬 Apple Home Israel · בית חכם – the smart-home community on WhatsApp**
> Get help with setup, ask questions, share ideas, and be the first to hear about new plugins and updates.
>
> [![Join the WhatsApp community](https://img.shields.io/badge/WhatsApp-Join%20the%20community-25D366?logo=whatsapp&logoColor=white&style=for-the-badge)](https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5) [![Follow the WhatsApp channel](https://img.shields.io/badge/WhatsApp-Follow%20the%20channel-128C7E?logo=whatsapp&logoColor=white&style=for-the-badge)](https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M)
>
> **💬 קהילת בית חכם – Apple Home Israel בוואטסאפ**
> עזרה בהתקנה, שאלות, רעיונות לאוטומציות – והכי חשוב: שומעים ראשונים על פלאגינים חדשים ועדכונים.
> 👥 **[הצטרפו לקהילה](https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5)** · 📢 **[עקבו אחרי הערוץ](https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M)**
<!-- community-links:end -->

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


> 💬 **צריכים עזרה?** שאלו ב[קהילת הוואטסאפ](https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5) · 📢 [עקבו אחרי הערוץ](https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M) לפלאגינים חדשים ועדכונים.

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
## 💬 Community · קהילה

**English** – Join **Apple Home Israel**, the smart-home community on WhatsApp: help with setup, questions, automation ideas, and news about new plugins and updates first.

- 👥 [Join the WhatsApp community](https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5)
- 📢 [Follow the WhatsApp channel](https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M)

**עברית** – הצטרפו לקהילת **בית חכם – Apple Home Israel** בוואטסאפ: עזרה בהתקנה, שאלות, רעיונות לאוטומציות, ושומעים ראשונים על פלאגינים חדשים ועדכונים.

- 👥 [הצטרפו לקהילה בוואטסאפ](https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5)
- 📢 [עקבו אחרי הערוץ בוואטסאפ](https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M)
<!-- community-links-footer:end -->
