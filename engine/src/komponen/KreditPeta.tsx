// Kredit sumber peta, kecil di pojok kanan atas, selama peta itu tampil.
import React from 'react';
import { FONT } from '../tema';

export const KreditPeta: React.FC<{ kredit: string[] }> = ({ kredit }) => (
  <div
    style={{
      position: 'absolute',
      top: 18,
      right: 22,
      maxWidth: 900,
      textAlign: 'right',
      fontFamily: FONT.teks,
      fontSize: 20,
      fontWeight: 500,
      lineHeight: 1.25,
      color: 'rgba(250, 244, 230, 0.85)',
      textShadow: '0 1px 3px rgba(0,0,0,0.85)',
    }}
  >
    Peta: {kredit.join(' · ')}
  </div>
);
