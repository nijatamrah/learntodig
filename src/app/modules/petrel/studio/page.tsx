'use client';

import Link from 'next/link';
import DataLibrary from '@/components/modules/petrel/DataLibrary';

export default function PetrelStudioPage() {
  return (
    <div style={{ minHeight: '100vh', background: '#080C18' }}>
      <div style={{ padding: '14px 20px', borderBottom: '1px solid #1E2744', fontFamily: "'Space Grotesk', sans-serif" }}>
        <Link href="/modules/petrel" style={{ color: '#94A3B8', textDecoration: 'none', fontSize: 14 }}>← Petrel modulu</Link>
      </div>
      <DataLibrary />
    </div>
  );
}
