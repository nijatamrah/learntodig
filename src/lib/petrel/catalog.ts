import { StructureId } from './structure';
import { WellSetId } from './wells';

export interface DataOption<Id extends string> {
  id: Id;
  title: string;
  summary: string;
  tradeoff: string;
  /** 1 (low) – 5 (high) subsurface uncertainty */
  uncertainty: number;
  leadsTo: string[];
}

export const STRUCTURE_OPTIONS: DataOption<StructureId>[] = [
  {
    id: 'anticline',
    title: 'Sadə antiklinal',
    summary: 'Dörd tərəfdən qapalı sadə günbəz. Fayl yoxdur, təmiz tələ.',
    tradeoff: 'Ən az risk, amma real sahələrdə nadir rast gəlinir.',
    uncertainty: 1,
    leadsTo: ['Ən sadə STOIIP hesabı', 'Make horizons üçün təmiz giriş', 'Kontakt səviyyəsinin həcmə təsirini öyrənmək'],
  },
  {
    id: 'faulted-anticline',
    title: 'Faylı antiklinal',
    summary: 'Günbəzi bir sealing fayl kəsir. Şərq qanad aşağı düşüb.',
    tradeoff: 'Fayl həcmi bölür; fayl modeli olmadan grid səhv qurulur.',
    uncertainty: 3,
    leadsTo: ['Fault modeling addımı', 'Pillar gridding-də fayl kənarları', 'Fayl bloklarında fərqli kontaktlar'],
  },
  {
    id: 'monocline',
    title: 'Monoklinal (açıq struktur)',
    summary: 'Tək istiqamətdə maili lay, qapalı günbəz yoxdur.',
    tradeoff: 'Tələ yoxdur: neft sərhəddən çıxır. Həcm hesabı yanıltıcı ola bilər.',
    uncertainty: 4,
    leadsTo: ['Niyə hər struktur tələ deyil sualı', 'Spill point və sərhəd riski', 'Aşağı etibarlı həcm nəticəsi'],
  },
  {
    id: 'graben',
    title: 'Qrabən (iki fayl)',
    summary: 'Mərkəzi blok iki sealing faylla aşağı düşüb.',
    tradeoff: 'Üç ayrı blok var; hər birində təmas və ya basınc fərqli ola bilər.',
    uncertainty: 4,
    leadsTo: ['Çoxfaylı grid qurmaq', 'Blokların bölünmüş həcmi', 'Quyuların hansı blokda olduğunu yoxlamaq'],
  },
  {
    id: 'stratigraphic',
    title: 'Stratiqrafik tələ',
    summary: 'Qum layı yuxarıda yoxa çıxır (pinch-out). Tələ qalınlıq dəyişməsi ilə yaranır.',
    tradeoff: 'Seysmikdə çətin görünür; qalınlıq xəritəsi olmadan həcm səhv çıxır.',
    uncertainty: 5,
    leadsTo: ['Zone thickness xəritəsi', 'Make zones addımı', 'Struktur xəritəsinin tək başına kifayət etmədiyini görmək'],
  },
];

export const WELL_OPTIONS: DataOption<WellSetId>[] = [
  {
    id: 'vertical-3',
    title: '3 şaquli quyu',
    summary: 'Günbəz ətrafında üç sadə şaquli kəşfiyyat quyusu.',
    tradeoff: 'Ucuz və asan, amma az data: sahənin böyük hissəsi quyusuz qalır.',
    uncertainty: 4,
    leadsTo: ['Well tops korrelyasiyası', 'Sadə log analizi', 'Az quyu ilə ekstrapolyasiya riski'],
  },
  {
    id: 'deviated-4',
    title: '4 əyri quyu',
    summary: 'Dörd künc platformasından mərkəzə doğru yönəlmiş maili quyular.',
    tradeoff: 'Geniş əhatə, amma MD və TVD fərqini başa düşmədən interpretasiya səhv olur.',
    uncertainty: 3,
    leadsTo: ['Deviation survey və TVDSS çevrilməsi', 'Əyri quyuda top kəsişməsi', 'Trajectory vizuallaşdırması'],
  },
  {
    id: 'horizontal-2',
    title: '2 horizontal quyu',
    summary: 'Rezervuar daxilində uzun yanal bölməsi olan iki quyu.',
    tradeoff: 'Yanal boyunca məlumat sıxdır, amma şaquli kəsiliş azdır (cəmi bir kəsişmə).',
    uncertainty: 4,
    leadsTo: ['Landing point və yanal bölmə', 'Rezervuar daxilində qalma (geosteering) fikri', 'Horizontal quyuda log şərhinin fərqi'],
  },
  {
    id: 'mixed-6',
    title: 'Qarışıq 6 quyu',
    summary: 'Şaquli, əyri, horizontal və uzaq kəşfiyyat quyusu birlikdə.',
    tradeoff: 'Real sahəyə ən yaxın; amma müxtəlif quyu tipləri üçün müxtəlif QC lazımdır.',
    uncertainty: 2,
    leadsTo: ['Real workflow-un tam təcrübəsi', 'Quyuların hansı zonada olduğunu müqayisə', 'Uzaq quyunun su zonasında olması (dry hole) təcrübəsi'],
  },
  {
    id: 'dense-9',
    title: 'Sıx şəbəkə (9 quyu)',
    summary: 'Üç sıra üç sütun şəklində şaquli quyular.',
    tradeoff: 'Ən az qeyri-müəyyənlik, amma real həyatda bu qədər datanı çox vaxt yalnız yetkin sahələrdə görürsən.',
    uncertainty: 1,
    leadsTo: ['Etibarlı interpolyasiya', 'Property modeling üçün yaxşı trend', 'Az və çox data ilə nəticə fərqini müqayisə'],
  },
];
