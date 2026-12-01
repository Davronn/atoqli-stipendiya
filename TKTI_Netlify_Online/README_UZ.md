# TKTI Stipendiya — Netlify uchun online variant

Ushbu paket Netlify Functions va Netlify Database (PostgreSQL) bilan ishlaydi.
Talabalar saytga kirib ariza yuboradi. Arizalar kompyuteringizga emas,
Netlify'dagi bazaga yoziladi. Kompyuteringiz o'chirilganda ham sayt ishlaydi.

## Eng oson joylash: GitHub orqali

1. ZIP'ni oching. `TKTI_Netlify_Online` ichidagi fayllarni yangi **private GitHub repository**ga yuklang.
   `netlify.toml`, `package.json`, `lib`, `netlify`, `public`, `scripts` repository ildizida tursin.
   GitHub brauzeridan yuklashda `.gitignore` va `.env.example` ko'rinmasa, qolgan fayllar bilan ham deploy ishlaydi.
2. https://app.netlify.com/ da **Add new project → Import an existing project → GitHub** ni tanlang.
   Shu repository'ni tanlang. Netlify GitHub'ga ruxsat so'rashi mumkin.
3. Sozlamalar `netlify.toml` dan olinadi:

   | Sozlama | Qiymat |
   |---|---|
   | Build command | `npm run build` |
   | Publish directory | `public` |
   | Functions directory | `netlify/functions` |
   | Node | `22` |

4. **Environment variables** bo'limida `ADMIN_PASSWORD` nomli qiymat qo'shing.
   O'zingiz tanlagan **kamida 12 belgili** parolni yozing. Agar scope tanlansa,
   **Functions** scope'ini yoqing. Barcha kerakli deploy context'lariga qo'llang.
   `ADMIN_PASSWORD`ni HTML/JS fayliga yoki GitHub'ga yozmang.
5. **Deploy** ni bosing. Paketdagi `@netlify/database` va SQL migration orqali
   Netlify baza va jadvallarni yaratadi. Hisobingizda Netlify Database uchun
   mos kredit asosidagi tarif bo'lishi kerak. Tarifdagi kredit va limitlar Netlify'da ko'rinadi.
6. Deploy tugagach, berilgan `https://...netlify.app` havolasini oching.
   `Admin` tugmasini bosib o'zingiz kiritgan parol bilan kiring.

Agar environment variable qo'shish birinchi sahifada ko'rinmasa: avval saytni
yarating, keyin **Project configuration → Environment variables** da
`ADMIN_PASSWORD`ni qo'shing va **Deploys → Trigger deploy** qiling.

## Joylangandan keyin tekshirish

1. `https://SIZNING-SAYT.netlify.app/api/health` manzilida `{"ok":true}` chiqishi kerak.
2. Bitta sinov arizasini yuboring — ariza raqami chiqadi.
3. Admin panelida shu arizani ko'ring, qidiruv va CSV yuklashni sinang.
4. Saytni yopib qayta oching; ariza ro'yxatda qoladi. Sinov arizasini o'chiring.
5. Admin panelidagi **Chiqish**ni bosing.

## Nima ishlaydi?

- Arizani bulutdagi PostgreSQL bazasida saqlash.
- Bir telefon bilan bir stipendiyaga takroriy arizani to'xtatish.
- Telefonni +998 ko'rinishiga keltirish va maydonlarni serverda tekshirish.
- Admin paroli orqali kirish va chiqish. Sessiyalar bazada saqlanadi, 8 soat amal qiladi.
- Nomzodlarni qidirish, stipendiya bo'yicha filtrlash, CSV yuklash, o'chirish.
- Ariza yuborish va admin paroliga takroriy urinishlarni serverda cheklash.
- Amaldagi stipendiya sahifalari, kalkulyator va kurslar bo'yicha yo'l xaritasi.

## Bazani ko'rish va parolni o'zgartirish

Netlify loyihasida **Data & Storage → Database** orqali jadvallar ko'rinadi:
`tkti_registrations`, `tkti_sessions`, `tkti_rate_limits`.

Admin parolini yangilash uchun `ADMIN_PASSWORD`ni o'zgartirib, yangi deploy qiling.
Eski parol bilan ochilgan sessiyalar yangi parolda ishlamaydi. Parolning o'zi
talaba brauzeriga yoki bazaga yozilmaydi; u Netlify server sozlamasida qoladi.

## GitHub'siz: kompyuterdan deploy

Node.js 22 yoki yangiroq versiya kerak: https://nodejs.org/

Terminalni shu papkada ochib:

```powershell
npm install
npx --yes netlify-cli login
npx --yes netlify-cli sites:create
npx --yes netlify-cli link
```

Saytni yaratgandan so'ng Netlify UI'da `ADMIN_PASSWORD`ni kiriting.
Keyin terminalda:

```powershell
npx --yes netlify-cli deploy --build --prod
```

Yoki `DEPLOY.bat` yordamchisidan foydalaning. Yangi sayt yaratilganda parolni
UI'da qo'shib, deploy buyrug'ini yana bajaring. **Netlify Drop'ga `public`
papkasini sudrab tashlash server va bazani joylamaydi.** Git deploy yoki
yuqoridagi `--build` bilan CLI deploydan foydalaning.

## Muammo bo'lsa

| Holat | Amal |
|---|---|
| Ariza yuborganda 404 yoki HTML javob | Faqat `public` yuklangan. Butun loyihani Git yoki CLI orqali build bilan deploy qiling. |
| Administrator sozlamani yakunlashi kerak | `ADMIN_PASSWORD` kamida 12 belgi ekanini va Functions scope'ida ekanini tekshiring, redeploy qiling. |
| Baza hali tayyor emas / 503 | Database borligini, kredit/tarif holatini va migrations logini tekshiring. |
| Ko'p urinish / 429 | Login uchun 5 daqiqa kuting. Bir IP'dan soatiga 20 tagacha ariza qabul qilinadi. |
| Parol noto'g'ri | Netlify'dagi qiymatni tekshiring yoki almashtirib redeploy qiling. |

Yangi loyiha tanlang: eski SQLite fayli bu PostgreSQL bazasiga avtomatik
ko'chirilmaydi. Eski arizalar bo'lsa ularni alohida ko'chirish kerak.

## Ishlab chiqish va tekshiruv

```powershell
npm test
npm run build
npx --yes netlify-cli dev
```

Mahalliy `netlify dev` uchun `.env.example`dan `.env` nusxa yaratib parol
kiriting; Netlify Database'ning mahalliy emulyatori kerak bo'ladi. Oddiy
HTML faylini ikki marta bosish online API'ni ishga tushirmaydi.

Testlar serverning ariza, autentifikatsiya, sessiya, cheklov, o'chirish va
frontend xavfsiz chiqarish oqimlarini tekshiradi. Test bazasi SQLite adapteri;
haqiqiy Netlify/PostgreSQL deployini almashtirmaydi. Tayyorlash muhitida
Netlify akkauntiga kirilmagan, shu sababli jonli deploy va haqiqiy bulut
bazasi bilan tekshiruv bajarilmagan. Birinchi deploydan keyin yuqoridagi
tekshirish tartibini bajaring.

Uslublar Tailwind CDN va Google Fonts orqali yuklanadi. Stipendiya talablari
va muddatlari yuborilgan HTMLdan olingan; ushbu ishda qayta tasdiqlanmagan.

Rasmiy manbalar (2026-12-01):
- https://docs.netlify.com/build/data-and-storage/netlify-database/getting-started/
- https://docs.netlify.com/build/data-and-storage/netlify-database/migrations/
- https://docs.netlify.com/build/data-and-storage/netlify-database/api/
- https://docs.netlify.com/build/functions/configuration/
