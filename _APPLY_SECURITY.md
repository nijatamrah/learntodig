# LearntoDig — təhlükəsizlik düzəlişləri (necə tətbiq etməli)

## 1. Faylları köçür
Bu zip-in içindəki bütün qovluq/faylları layihənin KÖK qovluğuna köçür (üstünə yaz).
Bu faylı (`_APPLY_SECURITY.md`) və `security.patch`-i köçürmək lazım deyil.

## 2. Repodan silinməli fayllar (CMD / terminal)
    git rm --cached services/welllog-api/__pycache__/main.cpython-313.pyc
    git rm --cached .mcp.json
(`.mcp.json` lokal diskdə qalır, sadəcə Git-dən çıxır. `.gitignore` artıq hər ikisini əhatə edir.)

## 3. Gizli açarlar (commit-dən ƏVVƏL, hər iki platformada)
Təsadüfi açar yarat (2 dəfə — biri WELLLOG, biri CRON üçün):
    node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

| Platforma | Dəyişən | Dəyər |
|---|---|---|
| Vercel | `WELLLOG_API_SECRET` | yaratdığın açar #1 |
| Vercel | `CRON_SECRET` | yaratdığın açar #2 |
| Vercel | `WELLLOG_API_URL` | Render ünvanı (artıq var) |
| Vercel | `NEXT_PUBLIC_WELLLOG_API_URL` | VARSA SİL |
| Render | `WELLLOG_API_SECRET` | açar #1 (Vercel ilə EYNİ) |

Ardınca commit + push et. (Env-ləri əvvəl əlavə et ki, deploy zamanı Well Log bir neçə dəqiqə sınmasın.)

## 4. Supabase
`supabase/002_security_audit.sql` faylını SQL Editor-da blok-blok işlət (yalnız oxuyur, heç nə dəyişmir) və nəticələri mənə göndər.

## 5. Dashboard ayarları (kodla olmur)
- Anthropic Console → Limits: aylıq xərc limiti qoy. Groq-da da eyni.
- Supabase → Authentication: Email confirmation AÇIQ, Attack Protection → CAPTCHA aç.
- Vercel → Settings → Environment Variables: açarlar yalnız Production/Preview-da lazım olan yerdə olsun.

## 6. Yoxlama (deploy-dan sonra)
- `https://SAYT/login?redirect=//evil.com` → giriş sonrası `evil.com`-a getməməlidir.
- Çıxış edib Well Log-da AI xülasə istə → "daxil olun" mesajı gəlməlidir.
- `curl https://RENDER-ÜNVANI/history` → 404; `curl -X POST https://RENDER-ÜNVANI/summary` → 401.
- `curl https://SAYT/api/cron/generate-facts` → 401.

## Nə dəyişdi (qısa)
- Well Log backend: gizli açar, 5 MB upload limiti, /history silindi, /docs bağlı, xəta mesajları təmizləndi.
- /api/welllog/*: rewrite əvəzinə login + limit yoxlayan proxy.
- Cron: CRON_SECRET yoxdursa rədd edir.
- daily-fact: userId artıq URL-dən yox, sessiyadan.
- AI route-lar: sorğu ölçüsü və mətn uzunluğu limiti; gündəlik limit (150) əlavə olundu.
- Login: open redirect bağlandı.
- Təhlükəsizlik header-ləri, .gitignore, .env nümunələri.

## Avtomatik DÜZƏLDİLMƏYƏNLƏR (qərar sənindir)
1. `vercel.json`-dakı aylıq cron `daily_facts` cədvəlinin BÜTÜN sətirlərini silib 28 faktla əvəz edir.
   Əgər SQL ilə 350 fakt yükləmisənsə, cron onları silə bilər. Lazım deyilsə `crons`-dan `/api/cron/generate-facts` bəndini sil.
2. `src/app/api/daily-fact/route.tsx` heç yerdən çağırılmır (DailyDrill.tsx streak-i brauzerdən birbaşa yazır). Silə bilərsən.
3. `user_streaks` brauzerdən yazıldığı üçün onun RLS-i düzgün olmalıdır (auth.uid() = user_id). Audit SQL-i bunu göstərəcək.
4. `DailyDrill.tsx`-də brauzer konsoluna debug `console.log` var (istifadəçi id-si çıxır). Publish-dən əvvəl silmək məsləhətdir.
5. `package-lock.json` sinxron deyil (`npm ci` işləmir). `npm install` işlədib yeni lock faylını commit et.
6. Content-Security-Policy əlavə olunmadı (Three.js/inline stil sındıra bilər). Publish-dən sonra "report-only" rejimdə sına.
