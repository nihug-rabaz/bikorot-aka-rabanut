# ביקורת אכ"א — אפליקציית מובייל (Android / iOS)

אפליקציית Expo (SDK 58, Expo Router) שמתחברת לשרת של האתר (`https://bikorot-aka.rabaz.co.il`) דרך ה-API ב-`app/api/mobile`.

## מסכים
- **בית** — ברכה, ביקורת חדשה, סטטיסטיקות, ביקורות פתוחות ופעילות אחרונה.
- **הביקורות שלי** — טיוטות / נשלחו / הכל, עם חיפוש.
- **היסטוריה** — כל הביקורות (מנהל) או הביקורות שלך (מבקר).
- **הגדרות** — עריכת פרופיל (שם, מספר אישי), מצב בהיר/כהה, התנתקות.
- **טופס ביקורת** — פרטים כלליים + קטגוריות, שמירה, נעילה/פתיחה, החזרה לטיוטה, ייצוא ל-Word ושיתוף, מחיקה.

## התחברות
האפליקציה פותחת את דף ההתחברות של האתר בדפדפן המערכת (Google, כמו באתר), ומקבלת חזרה קוד חד-פעמי
(PKCE) שמוחלף בטוקן לאפליקציה. אין צורך בהגדרות Google נוספות. מבקר שלא קיים במערכת יקבל הודעת "לא מורשה".
הלוגיקה בשרת: `lib/mobile/auth.ts`.

## פיתוח
```bash
cd apps/mobile
npm install
npx expo start            # סרוק את ה-QR עם Expo Go (גרסה 58)
```

בדיקה מול שרת מקומי (במקום הפרודקשן):
```bash
# אנדרואיד מחובר ב-USB
adb reverse tcp:3000 tcp:3000
EXPO_PUBLIC_API_URL=http://localhost:3000 npx expo start --localhost --android
```
בשרת מקומי ההתחברות עם Google לא עובדת, אז אפשר להעביר טוקן בדיקה ב-`EXPO_PUBLIC_DEV_TOKEN`
(עובד רק במצב פיתוח, `__DEV__`, ולא נכנס לבילד שמגיע למשתמשים).

## בילד והפצה (EAS)
הפרויקט מקושר ל-EAS (`extra.eas.projectId` ב-`app.json`, חשבון `chk123ff`).
```bash
npm install -g eas-cli
eas login
eas build --platform android --profile preview     # APK להתקנה ישירה
eas build --platform android --profile production  # AAB ל-Google Play
eas build --platform ios --profile production      # דורש חשבון Apple Developer
eas submit --platform android|ios
```

## בדיקות
```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```
