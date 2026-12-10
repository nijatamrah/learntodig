// Oyunların vahid siyahısı. Oyunu açmaq/bağlamaq üçün yalnız `live` dəyərini dəyiş.
// Bağlı (live: false) oyunun kodu qalır, səhifəsi isə hub-a yönləndirir.

export type GameIcon = "drill" | "route" | "mountain" | "waves" | "layers" | "activity" | "shield" | "gauge" | "flask" | "trending";

export interface GameInfo {
  id: string;
  href: string;
  title: string;
  tag: string;
  icon: GameIcon;
  color: string;
  live: boolean;
  text: string;
}

export const GAMES: GameInfo[] = [
  { id: "drilling", href: "/game/drilling", title: "Qazma Ustası", tag: "Drilling", icon: "drill", color: "#FF6B2B", live: true, text: "WOB, RPM və məhlul çəkisini idarə et, təzyiq pəncərəsində qal, casing endir, kick və ilişmə problemlərini həll et." },
  { id: "reservoir", href: "/game/reservoir", title: "Rezervuar Mühəndisi", tag: "Rezervuar", icon: "waves", color: "#00D4FF", live: true, text: "İnjektor və hasilat quyularını yerləşdir, təzyiqi saxla, suyun neftə çatmasını izlə və 20 ilin NPV-sini artır." },
  { id: "production", href: "/game/production", title: "Hasilat Komandiri", tag: "Production", icon: "layers", color: "#FBBF24", live: true, text: "Choke və qaz-lift tənzimlə, nodal analizi izlə, nasazlıqlara cavab ver və 30 gündə maksimum mənfəət əldə et." },

  { id: "geology", href: "/game/geology", title: "Kəşfiyyatçı", tag: "Geologiya", icon: "mountain", color: "#34D399", live: false, text: "Seysmik kəsimdə tələ axtar, quyu yerini seç, risk və ehtiyatı qiymətləndir." },
  { id: "black-gold", href: "/game/black-gold", title: "FETP: Kəşfiyyatdan hasilata", tag: "Tam layihə", icon: "route", color: "#A78BFA", live: false, text: "Bir layihənin kəşfiyyatdan tərk etməyə qədər bütün mərhələləri, seçimlər və nəticələr üzərində." },
  { id: "logs", href: "", title: "Log Dedektivi", tag: "Quyu geofizikası", icon: "activity", color: "#22D3EE", live: false, text: "Qamma, müqavimət və sıxlıq loqlarını oxu, litologiyanı və neft-su kontaktını tap." },
  { id: "well-control", href: "", title: "Quyu Nəzarəti", tag: "HSE", icon: "shield", color: "#F87171", live: false, text: "Kick-i erkən tanı, BOP-u bağla və quyunu Driller metodu ilə təhlükəsiz öldür." },
  { id: "pipeline", href: "", title: "Boru Kəməri Dispetçeri", tag: "Nəqliyyat", icon: "gauge", color: "#38BDF8", live: false, text: "Nasos stansiyalarını idarə et, təzyiq dalğasını və sızmanı idarə edərək neftin çatdırılmasını təmin et." },
  { id: "refinery", href: "", title: "Emal Zavodu Operatoru", tag: "Emal", icon: "flask", color: "#F472B6", live: false, text: "Distillasiya kolonunu tənzimlə, benzin, dizel və mazut çıxımını bazara görə optimallaşdır." },
  { id: "market", href: "", title: "Neft Bazarı", tag: "İqtisadiyyat", icon: "trending", color: "#A3E635", live: false, text: "Brent qiymətini, OPEC+ qərarlarını və hedcinqi idarə et, layihənin iqtisadi riskini azalt." },
];

export const isLive = (id: string) => GAMES.find((g) => g.id === id)?.live ?? false;
