// AVTOMATİK YARADILIB: /learn/<track>/page.tsx fayllarındakı dərs siyahısından.
// Yeni dərs əlavə edəndə burada da əlavə et (slug qovluq adı ilə eyni olmalıdır).

export interface TrackLesson { slug: string; title: string }
export interface TrackDef { slug: string; name: string; icon: string; color: string; lessons: TrackLesson[] }

export const TRACKS: TrackDef[] = [
  { slug: "geology", name: "Geologiya", icon: "🪨", color: "#8B6F47", lessons: [
    { slug: "origin-of-petroleum", title: "Neft və Qazın Mənşəyi" },
    { slug: "rock-types", title: "Süxur Növləri" },
    { slug: "source-rock", title: "Source Rock (Mənbə Süxur)" },
    { slug: "reservoir-rock", title: "Reservoir Rock (Kollektor Süxur)" },
    { slug: "seal-rock", title: "Seal / Cap Rock (Örtük Süxur)" },
    { slug: "trap-types", title: "Trap Types (Tələ Növləri)" },
    { slug: "sedimentary-basins", title: "Çökmə Hövzələri" },
    { slug: "migration", title: "Miqrasiya (Primary & Secondary)" },
    { slug: "petroleum-system", title: "Petroleum System Konsepti" },
    { slug: "surface-geology", title: "Səth Geologiyası" },
    { slug: "seismic-survey", title: "Seysmik Kəşfiyyat" },
    { slug: "exploration-wells", title: "Kəşfiyyat Quyuları" },
    { slug: "volumetric-estimation", title: "Ehtiyatların İlkin Qiymətləndirilməsi" },
    { slug: "risk-analysis", title: "Risk Analizi" },
    { slug: "drilling-decision", title: "Qazımaya Keçid Qərarı" },
  ] },
  { slug: "drilling", name: "Qazma", icon: "⛏", color: "#FF6B2B", lessons: [
    { slug: "rotary-drilling-system", title: "Rotary Drilling Sisteminə Giriş" },
    { slug: "rig-components", title: "Qazma Qurğusu Komponentləri" },
    { slug: "drill-string-bha", title: "Drill String və BHA" },
    { slug: "bit-selection-rop", title: "Bit Seçimi və ROP Optimallaşdırması" },
    { slug: "casing-design", title: "Casing Dizaynı və Növləri" },
    { slug: "cementing", title: "Sementləmə (Cementing)" },
    { slug: "wellhead-bop", title: "Wellhead və BOP" },
    { slug: "drilling-fluid", title: "Drilling Fluid (Mud)" },
    { slug: "drilling-hydraulics", title: "Hidravlika Hesablamaları" },
    { slug: "directional-drilling-basics", title: "Directional Drilling Əsasları" },
    { slug: "torque-and-drag", title: "Torque & Drag" },
    { slug: "drilling-problems", title: "Qazma Problemləri (Stuck Pipe, Kick, Lost Circulation)" },
    { slug: "well-control", title: "Quyu Nəzarəti (Well Control)" },
    { slug: "drilling-economics", title: "Qazıma İqtisadiyyatı (Cost per Foot, AFE)" },
  ] },
  { slug: "well-log", name: "Quyu Logging", icon: "📊", color: "#3B9BD8", lessons: [
    { slug: "intro-to-well-logging", title: "Well Logging-ə Giriş" },
    { slug: "logging-tools-wireline-lwd", title: "Log Alətləri (Wireline vs LWD)" },
    { slug: "gamma-ray-resistivity-logs", title: "Gamma Ray və Resistivity Logs" },
    { slug: "density-neutron-sonic-logs", title: "Density, Neutron və Sonic Logs" },
    { slug: "shale-volume-effective-porosity", title: "Şist Həcmi və Effektiv Məsaməlilik" },
    { slug: "water-saturation-archie", title: "Su Doyma Dərəcəsi (Archie Tənliyi)" },
    { slug: "log-correlation-reservoir-evaluation", title: "Log Korrelyasiyası və Kollektor Qiymətləndirməsi" },
  ] },
  { slug: "reservoir", name: "Rezervuar", icon: "🛢️", color: "#2DBE8C", lessons: [
    { slug: "intro-to-reservoir-fluids-pvt", title: "Reservoir Fluidlərinə Giriş (PVT Əsasları)" },
    { slug: "reservoir-pressure-temperature", title: "Reservoir Təzyiqi və Temperatur" },
    { slug: "volumetric-method-ooip-ogip", title: "OOIP/OGIP Hesablamaları (Volumetric Method)" },
    { slug: "material-balance-equation", title: "Material Balance Tənliyi" },
    { slug: "darcy-law-reservoir-flow", title: "Darcy Qanunu və Reservoir Axını" },
    { slug: "well-testing-productivity-index", title: "Quyu Testi və Productivity Index" },
    { slug: "relative-permeability-saturation", title: "Relative Permeability və Flüid Doyma" },
    { slug: "decline-curve-analysis", title: "Decline Curve Analizi" },
    { slug: "recovery-factor-eor", title: "Recovery Factor və Enhanced Oil Recovery (EOR)" },
    { slug: "intro-to-reservoir-simulation", title: "Reservoir Simulyasiyasına Giriş" },
  ] },
  { slug: "production", name: "Hasilat", icon: "⚡", color: "#E8B33D", lessons: [
    { slug: "completion-design", title: "Completion Dizaynı" },
    { slug: "perforation", title: "Perforasiya" },
    { slug: "sand-control", title: "Sand Control" },
    { slug: "intro-to-artificial-lift", title: "Artificial Lift-ə Giriş" },
    { slug: "sucker-rod-pumping", title: "Sucker Rod Pumping" },
    { slug: "electrical-submersible-pump-esp", title: "Electrical Submersible Pump (ESP)" },
    { slug: "gas-lift", title: "Gas Lift" },
    { slug: "inflow-performance-relationship-ipr", title: "Inflow Performance Relationship (IPR)" },
    { slug: "nodal-analysis", title: "Nodal Analysis" },
    { slug: "flow-assurance", title: "Flow Assurance" },
    { slug: "workover-operations", title: "Workover Əməliyyatları" },
    { slug: "corrosion-materials-management", title: "Korroziya və Materialların İdarəsi" },
  ] },
];

export function getTrack(slug: string): TrackDef | undefined {
  return TRACKS.find((t) => t.slug === slug);
}

export function lessonTitle(track: string, lesson: string): string {
  return getTrack(track)?.lessons.find((l) => l.slug === lesson)?.title ?? lesson;
}

export const TOTAL_LESSONS = TRACKS.reduce((a, t) => a + t.lessons.length, 0);
