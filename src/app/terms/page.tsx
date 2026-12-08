import type { Metadata } from "next";
import LegalPage, { type LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = { title: "İstifadə qaydaları" };

const sections: LegalSection[] = [
  {
    title: "Xidmətin xarakteri",
    paragraphs: [
      "LearntoDig təhsil məqsədli platformadır. Dərslər, simulyatorlar və AI cavabları ümumi məlumat xarakteri daşıyır, sadələşdirilmiş modellərə əsaslanır və səhv ola bilər.",
      "Burada öyrəndiklərinizi real qazma, hasilat və ya təhlükəsizlik qərarları üçün yeganə mənbə kimi istifadə etməyin. Real əməliyyatlarda şirkətin rəsmi prosedurlarına, standartlara və səlahiyyətli mütəxəssislərə əsaslanın.",
    ],
  },
  {
    title: "Hesab",
    bullets: [
      "Qeydiyyatda düzgün məlumat verin və şifrənizi qoruyun.",
      "Hesabınızdan edilən fəaliyyətə siz cavabdehsiniz.",
    ],
  },
  {
    title: "Davranış qaydaları",
    paragraphs: ["Aşağıdakılar qadağandır:"],
    bullets: [
      "Təhqir, təcavüz, ayrı-seçkilik, spam və qanunsuz məzmun.",
      "Başqasının adından çıxış etmək və ya saxta məlumat yaymaq.",
      "Platformanın sui-istifadəsi: botlar, AI limitlərini keçməyə cəhd, zəifliklərin istismarı, xidmətə həddindən artıq yük salmaq.",
    ],
  },
  {
    title: "İstifadəçi məzmunu",
    paragraphs: [
      "Mesajlar, debat yazıları və profil məlumatları kimi yazdığınız məzmuna görə siz cavabdehsiniz. Debat otaqlarındakı yazılar otağın üzvlərinə görünür.",
      "Qaydaları pozan məzmun silinə və hesab məhdudlaşdırıla və ya bağlana bilər.",
    ],
  },
  {
    title: "Platformanın məzmunu",
    paragraphs: [
      "Dərs materialları, dizayn və proqram təminatı LearntoDig-ə məxsusdur. Onlardan şəxsi təhsil məqsədi ilə istifadə edə bilərsiniz. İcazəsiz kütləvi kopyalama və yenidən yayım qadağandır.",
    ],
  },
  {
    title: "Xidmətin mövcudluğu",
    paragraphs: [
      "Platforma inkişaf mərhələsindədir. Xidmət olduğu kimi təqdim olunur, vaxtaşırı kəsilə, funksiyalar dəyişə və ya silinə bilər. Məlumatlarınızın necə emal olunduğunu Gizlilik siyasətində oxuya bilərsiniz.",
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="qaydalar"
      title="İstifadə qaydaları"
      intro="LearntoDig-dən istifadə etməklə aşağıdakı qaydalarla razılaşırsınız."
      sections={sections}
    />
  );
}
