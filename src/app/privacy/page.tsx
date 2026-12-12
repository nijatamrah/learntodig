import type { Metadata } from "next";
import LegalPage, { type LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Gizlilik siyasəti" };

const sections: LegalSection[] = [
  {
    title: "Hansı məlumatları toplayırıq",
    bullets: [
      "Hesab: ad, email və şifrə. Şifrə şifrələnmiş formada saxlanılır, bizə açıq görünmür.",
      "Profil (könüllü): universitet, ixtisas, təhsil ili, məqsəd və qısa bio. Profil məlumatlarınız daxil olmuş digər istifadəçilərə görünə bilər. Öz irəliləyişinizi başqalarından gizlətmək üçün profil səhifəsində seçim var.",
      "Öyrənmə fəaliyyəti: tamamlanan dərslər və modullar, oyun nəticələri, gündəlik streak, platformada keçirdiyiniz vaxt (hansı səhifədə nə qədər) və AI istifadəsinin sayı (limit tətbiq etmək üçün).",
      "İstifadə statistikası: giriş etdiyiniz zaman saytı nə vaxt ziyarət etdiyiniz, hansı oyunu və ssenarini başladıb bitirdiyiniz qeyd olunur. Bu məlumat platformanın hansı hissələrinin faydalı olduğunu anlamaq üçündür, yalnız platforma administratoruna görünür və başqa istifadəçilərə göstərilmir. Məzmununuz (yazdığınız mətnlər, mesajlar) bu statistikaya daxil deyil.",
      "Rəy və xəta bildirişləri: “Fikrini yaz” düyməsi ilə göndərdiyiniz mətn, növ (xəta, təklif, digər), səhifə ünvanı, cihaz və brauzer məlumatı və əlavə etdiyiniz ekran görüntüsü saxlanılır. Yalnız administrator görür və problemi həll etmək üçün istifadə olunur. Ekran görüntüsünə şəxsi və həssas məlumat düşməməsinə diqqət edin.",
      "Mesajlar: şəxsi mesajlar yalnız söhbətin iki iştirakçısına görünür. Debat otaqlarındakı mesajlar otağın üzvlərinə görünür. Otaqlara qoşulmaq açıq olduğu üçün orada yazdıqlarınızı ictimai hesab edin.",
      "AI sualları: AI müəllimə yazdığınız suallar və Well Log xülasəsi üçün göndərilən quyu məlumatları cavab yaratmaq üçün üçüncü tərəf AI xidmətlərinə ötürülür. AI-yə şəxsi və həssas məlumat yazmayın.",
      "LAS faylları: fayl analiz üçün emal olunur və özü saxlanılmır. Analiz qeydi (quyu adı, fayl adı, əyri adları) saxlana bilər.",
      "Texniki statistika: Vercel Web Analytics vasitəsilə ümumi göstəricilər (səhifə baxışları, ölkə, cihaz və brauzer növü). Bu alət kuki istifadə etmir və fərdi profil yaratmır.",
    ],
  },
  {
    title: "Kukilər",
    paragraphs: [
      "Yalnız giriş sessiyasını saxlamaq üçün zəruri kukilərdən istifadə edirik. Reklam və izləmə kukiləri yoxdur.",
    ],
  },
  {
    title: "Məlumatdan necə istifadə edirik",
    bullets: [
      "Platformanı işlətmək, irəliləyişinizi və nəticələrinizi göstərmək.",
      "AI xidmətlərinin sui-istifadəsinin və xərcinin qarşısını almaq üçün limitlər tətbiq etmək.",
      "Təhlükəsizliyi qorumaq və platformanı yaxşılaşdırmaq.",
    ],
    paragraphs: ["Məlumatlarınızı satmırıq və reklam məqsədi ilə istifadə etmirik."],
  },
  {
    title: "Xidmət təminatçıları",
    paragraphs: [
      "Platforma aşağıdakı xidmətlərdən istifadə edir: Vercel (saytın yerləşdirilməsi və statistika), Supabase (verilənlər bazası və giriş sistemi), Render (Well Log analiz servisi), Google Gemini, Groq və ya Anthropic (AI cavabları; hansı provayderin aktiv olması konfiqurasiyadan asılıdır). Bu təminatçılar məlumatları Azərbaycandan kənarda yerləşən serverlərdə emal edə bilər.",
    ],
  },
  {
    title: "Saxlama müddəti və silmə",
    paragraphs: [
      "Məlumatlarınız hesabınız aktiv olduğu müddətdə saxlanılır. İstədiyiniz vaxt hesabınızın və əlaqəli məlumatların silinməsini tələb edə bilərsiniz.",
    ],
  },
  {
    title: "Hüquqlarınız",
    paragraphs: [
      "Məlumatlarınıza baxmaq, düzəltmək və silinməsini tələb etmək hüququnuz var. Profil məlumatlarını özünüz profil səhifəsindən dəyişə bilərsiniz.",
    ],
  },
  {
    title: "Yaş məhdudiyyəti",
    paragraphs: ["Platforma 16 yaşdan yuxarı istifadəçilər üçün nəzərdə tutulub."],
  },
  {
    title: "Dəyişikliklər",
    paragraphs: [
      "Bu siyasət zaman-zaman yenilənə bilər. Əhəmiyyətli dəyişikliklər olduqda yuxarıdakı tarix yenilənəcək.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="gizlilik"
      title="Gizlilik siyasəti"
      intro="LearntoDig neft-qaz sahəsi üçün interaktiv öyrənmə platformasıdır. Bu səhifə hansı məlumatların toplandığını və necə istifadə olunduğunu izah edir."
      sections={sections}
    />
  );
}
