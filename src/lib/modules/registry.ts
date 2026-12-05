import type { ModuleDef } from "./types";

// TƏK HƏQİQƏT MƏNBƏYİ: modul siyahısı yalnız burada saxlanır.
// /modules, dashboard, Navbar və ModuleBridge bu faylı oxumalıdır.

export const MODULES: ModuleDef[] = [
  {
    id: "drilling",
    href: "/modules/drilling",
    title: "Qazma mühəndisliyi",
    realTool: "WellPlan · COMPASS · Drilling Office",
    icon: "⛏",
    accent: "#FBBF24",
    tag: "Flaqman",
    status: "live",
    level: "Başlanğıc → Orta",
    hours: 40,
    desc: "Təzyiqlər, hidravlika, T&D, casing, well control — real hesablamalar və missiyalarla.",
    skills: [
      "Mud window və casing seat seçimi",
      "ECD və hidravlika hesablamaları",
      "Torque & Drag təhlili",
      "Kick aşkarlanması və kill sheet",
      "Trayektoriya (minimum curvature)",
    ],
    aiScope:
      "qazma mühəndisliyi (rig sistemləri, qazma məhlulu, təzyiqlər, hidravlika, drill string/BHA, torque & drag, bit və ROP, casing və sementləmə, directional drilling, well control, qazma problemləri, qazma iqtisadiyyatı)",
  },
  {
    id: "prosper",
    href: "/modules/prosper",
    title: "Hasilat və nodal analiz",
    realTool: "PROSPER",
    icon: "🛢️",
    accent: "#FF6B2B",
    tag: "Simulyator",
    status: "planned",
    level: "Orta",
    hours: 20,
    desc: "Quyu parametrlərini dəyişdir, məhsuldarlıq və axın rejimini izlə.",
    skills: ["IPR/VLP kəsişməsinin şərhi", "Su kəsimi və GOR təsiri", "Quyu performansının diaqnostikası"],
    aiScope: "hasilat mühəndisliyi (IPR, VLP, nodal analiz, süni qaldırma, quyu performansı)",
  },
  {
    id: "well-log",
    href: "/modules/well-log",
    title: "Loq analizi (WellLogAI)",
    realTool: "Techlog · Interactive Petrophysics",
    icon: "📋",
    accent: "#F59E0B",
    tag: "AI · LAS",
    status: "live",
    level: "Orta",
    hours: 15,
    desc: "LAS faylı yüklə, quyu loqlarını vizuallaşdır və AI ilə analiz et.",
    skills: ["LAS QC", "Vsh və effektiv məsaməlilik", "Sw (Archie)", "Net pay cutoff"],
    aiScope: "petrofizika və quyu loqları (GR, resistivity, neutron-density, Archie, Vsh, porosity)",
  },
  {
    id: "eclipse",
    href: "/modules/eclipse",
    title: "Rezervuar simulyasiyası",
    realTool: "Eclipse · Intersect",
    icon: "⚡",
    accent: "#A78BFA",
    tag: "Ssenari",
    status: "planned",
    level: "Orta → İrəli",
    hours: 25,
    desc: "Rezervuar simulyasiyası, hasilat proqnozu, ssenari müqayisəsi.",
    skills: ["Input deck strukturu", "Decline və material balance", "History match əsasları"],
    aiScope: "rezervuar simulyasiyası (Eclipse, hasilat proqnozu, recovery factor, decline curve, material balance)",
  },
  {
    id: "petrel",
    href: "/modules/petrel",
    title: "Rezervuar modelləməsi",
    realTool: "Petrel",
    icon: "🗺️",
    accent: "#3B82F6",
    tag: "AI · 3D",
    status: "planned",
    level: "Orta",
    hours: 25,
    desc: "Rezervuar modelləməsi, məsaməlilik, keçiricilik.",
    skills: ["Well tops və qrid", "Property modeling", "OOIP hesablaması"],
    aiScope: "rezervuar modelləməsi (Petrel, qrid, petrofiziki xassələr, OOIP/OGIP)",
  },
  {
    id: "geology",
    href: "/modules/geology",
    title: "Neft-qaz geologiyası",
    realTool: "Petrel Geology",
    icon: "🪨",
    accent: "#22C55E",
    tag: "AI · Quiz",
    status: "planned",
    level: "Başlanğıc",
    hours: 15,
    desc: "Litologiya, stratigrafiya, neft tələsi.",
    skills: ["Korrelyasiya", "Tələ tipləri və risk", "Neft sistemi analizi"],
    aiScope: "neft-qaz geologiyası (litologiya, stratigrafiya, neft sistemi, tələ tipləri, seysmik)",
  },
];

export function getModule(id: string): ModuleDef | undefined {
  return MODULES.find((m) => m.id === id);
}

/** Modul istifadəçiyə açıqdır (planned = "Tezliklə", açılmır). */
export function isModuleAvailable(id: string): boolean {
  const m = getModule(id);
  return !!m && m.status !== "planned";
}

export function moduleCounts(): { available: number; soon: number; total: number } {
  const available = MODULES.filter((m) => m.status !== "planned").length;
  return { available, soon: MODULES.length - available, total: MODULES.length };
}
