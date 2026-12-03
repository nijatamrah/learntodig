'use client';

import { useEffect, useMemo, useState } from 'react';
import { Eye, Check, X } from 'lucide-react';
import { DataOption, STRUCTURE_OPTIONS, WELL_OPTIONS } from '@/lib/petrel/catalog';
import { generateStructure, StructureId } from '@/lib/petrel/structure';
import { generateWells, WellSetId } from '@/lib/petrel/wells';
import { intersectTop } from '@/lib/petrel/combine';
import MapView from './MapView';

const C = { bg: '#080C18', panel: '#0F1426', line: '#1E2744', text: '#F0F4FF', mute: '#94A3B8', orange: '#FF6B2B', cyan: '#00D4FF', green: '#34D399' };

type Inspecting = { cat: 'structure'; id: StructureId } | { cat: 'wells'; id: WellSetId } | null;

function Uncertainty({ n }: { n: number }) {
  return (
    <span title={`Qeyri-müəyyənlik: ${n}/5`} style={{ display: 'inline-flex', gap: 3, alignItems: 'center' }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} style={{ width: 8, height: 8, borderRadius: 4, background: i <= n ? C.orange : C.line }} />
      ))}
    </span>
  );
}

function Card<Id extends string>({
  opt, selected, onSelect, onInspect,
}: { opt: DataOption<Id>; selected: boolean; onSelect: () => void; onInspect: () => void }) {
  return (
    <div style={{ background: C.panel, border: `1px solid ${selected ? C.cyan : C.line}`, borderRadius: 10, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 600, fontSize: 16 }}>{opt.title}</div>
      <div style={{ fontSize: 13.5, lineHeight: 1.5, color: C.text }}>{opt.summary}</div>
      <div style={{ fontSize: 12.5, lineHeight: 1.5, color: C.mute }}>{opt.tradeoff}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: C.mute }}>
        Qeyri-müəyyənlik <Uncertainty n={opt.uncertainty} />
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
        <button onClick={onInspect} style={btn(false)}><Eye size={14} /> İçinə bax</button>
        <button onClick={onSelect} style={btn(selected)}>{selected ? <><Check size={14} /> Seçilib</> : 'Seç'}</button>
      </div>
    </div>
  );
}

const btn = (active: boolean): React.CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
  border: `1px solid ${active ? C.cyan : C.line}`, background: active ? 'rgba(0,212,255,0.12)' : 'transparent', color: active ? C.cyan : C.text,
});

export default function DataLibrary() {
  const [structureId, setStructureId] = useState<StructureId | null>(null);
  const [wellsId, setWellsId] = useState<WellSetId | null>(null);
  const [inspecting, setInspecting] = useState<Inspecting>(null);
  const [showContact, setShowContact] = useState(true);

  const structures = useMemo(() => Object.fromEntries(STRUCTURE_OPTIONS.map((o) => [o.id, generateStructure(o.id)])) as Record<StructureId, ReturnType<typeof generateStructure>>, []);
  const wellSets = useMemo(() => Object.fromEntries(WELL_OPTIONS.map((o) => [o.id, generateWells(o.id)])) as Record<WellSetId, ReturnType<typeof generateWells>>, []);

  useEffect(() => {
    if (!inspecting) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setInspecting(null);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [inspecting]);

  const combo = useMemo(() => {
    if (!structureId || !wellsId) return null;
    return wellSets[wellsId].map((w) => intersectTop(structures[structureId], w));
  }, [structureId, wellsId, structures, wellSets]);

  const modalStructureId: StructureId = inspecting?.cat === 'structure' ? inspecting.id : structureId ?? 'anticline';
  const modalStructure = structures[modalStructureId];
  const modalOpt = inspecting?.cat === 'structure' ? STRUCTURE_OPTIONS.find((o) => o.id === inspecting.id) : inspecting?.cat === 'wells' ? WELL_OPTIONS.find((o) => o.id === inspecting.id) : null;

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '28px 20px 120px', color: C.text, fontFamily: "'Space Grotesk', sans-serif" }}>
      <h1 style={{ fontSize: 28, margin: 0 }}>Data kitabxanası</h1>
      <p style={{ color: C.mute, maxWidth: 680, lineHeight: 1.6, margin: '8px 0 28px' }}>
        Hər input üçün 5 hazır data var. Seçməzdən əvvəl <b style={{ color: C.text }}>İçinə bax</b> ilə datanı aç və analiz et. Hər seçim sənin modelinin nəticəsini dəyişəcək.
      </p>

      <Section title="Struktur (top rezervuar)">
        {STRUCTURE_OPTIONS.map((o) => (
          <Card key={o.id} opt={o} selected={structureId === o.id} onSelect={() => setStructureId(o.id)} onInspect={() => setInspecting({ cat: 'structure', id: o.id })} />
        ))}
      </Section>

      <Section title="Quyular">
        {WELL_OPTIONS.map((o) => (
          <Card key={o.id} opt={o} selected={wellsId === o.id} onSelect={() => setWellsId(o.id)} onInspect={() => setInspecting({ cat: 'wells', id: o.id })} />
        ))}
      </Section>

      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, background: C.panel, borderTop: `1px solid ${C.line}`, padding: '12px 20px' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', fontSize: 13.5, lineHeight: 1.5 }}>
          <b>Seçilmiş kombinasiya:</b>{' '}
          {structureId ? STRUCTURE_OPTIONS.find((o) => o.id === structureId)!.title : 'struktur seçilməyib'} +{' '}
          {wellsId ? WELL_OPTIONS.find((o) => o.id === wellsId)!.title : 'quyular seçilməyib'}
          {combo && (
            <div style={{ color: C.mute, marginTop: 4 }}>
              {combo.filter((h) => h.zone === 'Neft zonası').length} quyu neft zonasında, {combo.filter((h) => h.zone === 'Su zonası').length} quyu su zonasında, {combo.filter((h) => !h.hit || h.zone === 'Rezervuar yoxdur').length} quyu rezervuarı kəsmir (cəmi {combo.length}).
            </div>
          )}
        </div>
      </div>

      {inspecting && modalOpt && (
        <div onClick={() => setInspecting(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(3,6,14,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 50 }}>
          <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" style={{ background: C.bg, border: `1px solid ${C.line}`, borderRadius: 12, width: '100%', maxWidth: 940, maxHeight: '92vh', overflowY: 'auto', padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ fontSize: 20, fontWeight: 600 }}>{modalOpt.title}</div>
              <button onClick={() => setInspecting(null)} aria-label="Bağla" style={{ ...btn(false), padding: 6 }}><X size={16} /></button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
              <div>
                <MapView structure={modalStructure} wells={inspecting?.cat === 'wells' ? wellSets[inspecting.id] : []} showContact={showContact} />
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, fontSize: 13, color: C.mute }}>
                  <input type="checkbox" checked={showContact} onChange={(e) => setShowContact(e.target.checked)} /> Kontaktdan yuxarı sahəni (neft) göstər
                </label>
                {inspecting?.cat === 'wells' && (
                  <div style={{ fontSize: 12, color: C.mute, marginTop: 6 }}>
                    Fon: {structureId ? 'seçdiyin struktur' : 'sadə antiklinal (struktur hələ seçilməyib)'}.
                  </div>
                )}
              </div>

              <div style={{ fontSize: 13.5, lineHeight: 1.55 }}>
                {inspecting?.cat === 'structure' ? <StructureFacts id={inspecting.id} structures={structures} /> : inspecting?.cat === 'wells' ? <WellFacts id={inspecting.id} wellSets={wellSets} structure={modalStructure} /> : null}
                <div style={{ marginTop: 16, fontWeight: 600 }}>Bu data nəyə çevrilə bilər</div>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, color: C.mute }}>
                  {modalOpt.leadsTo.map((t) => <li key={t}>{t}</li>)}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: 32 }}>
      <h2 style={{ fontSize: 18, margin: '0 0 12px' }}>{title}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>{children}</div>
    </section>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0', borderBottom: `1px solid ${C.line}` }}>
      <span style={{ color: C.mute }}>{k}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>
    </div>
  );
}

function StructureFacts({ id, structures }: { id: StructureId; structures: Record<StructureId, ReturnType<typeof generateStructure>> }) {
  const s = structures[id];
  return (
    <div>
      <Row k="Ən dayaz nöqtə (crest)" v={`${s.stats.crest} m`} />
      <Row k="Ən dərin nöqtə" v={`${s.stats.maxDepth} m`} />
      <Row k="Neft-su kontaktı (OWC)" v={`${s.owc} m`} />
      <Row k="Kontaktdan yuxarı sahə" v={`${s.stats.hcAreaKm2} km²`} />
      <Row k="Ümumi süxur həcmi (GRV)" v={`${s.stats.grvMm3} mln m³`} />
      <Row k="Qapalı tələ" v={s.stats.closedTrap ? 'Bəli' : 'Xeyr, sərhəddən açıqdır'} />
      <Row k="Fayllar" v={s.faults.length ? s.faults.map((f) => `${f.name} (${f.throwM} m)`).join(', ') : 'Yoxdur'} />
    </div>
  );
}

function WellFacts({ id, wellSets, structure }: { id: WellSetId; wellSets: Record<WellSetId, ReturnType<typeof generateWells>>; structure: ReturnType<typeof generateStructure> }) {
  const wells = wellSets[id];
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}>
        <thead>
          <tr style={{ color: C.mute, textAlign: 'left' }}>
            {['Quyu', 'Tip', 'X', 'Y', 'TD (MD)', 'Maks. maillik', 'Rezervuar'].map((h) => <th key={h} style={{ padding: '4px 6px', fontWeight: 500 }}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {wells.map((w) => {
            const hit = intersectTop(structure, w);
            return (
              <tr key={w.name} style={{ borderTop: `1px solid ${C.line}` }}>
                <td style={{ padding: '5px 6px', fontWeight: 600 }}>{w.name}</td>
                <td style={{ padding: '5px 6px' }}>{w.kind}</td>
                <td style={{ padding: '5px 6px' }}>{w.x}</td>
                <td style={{ padding: '5px 6px' }}>{w.y}</td>
                <td style={{ padding: '5px 6px' }}>{w.td} m</td>
                <td style={{ padding: '5px 6px' }}>{w.maxIncl}°</td>
                <td style={{ padding: '5px 6px', color: hit.zone === 'Neft zonası' ? C.green : hit.zone === 'Su zonası' ? C.cyan : C.mute }}>{hit.hit ? `${hit.zone} (${hit.md} m MD)` : 'Kəsmir'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
