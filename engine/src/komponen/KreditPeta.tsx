// Kredit sumber peta, kecil di pojok kanan atas, selama peta itu tampil.
import React from 'react';
import { useVideoConfig } from 'remotion';
import { FONT } from '../tema';

/** Ukuran huruf kredit pada 1080p. Aturan: tidak boleh di bawah 18 px agar tetap terbaca. */
export const UKURAN_KREDIT = 20;

export const KreditPeta: React.FC<{ kredit: string[] }> = ({ kredit }) => {
  const { width } = useVideoConfig();
  return (
  <div
    style={{
      position: 'absolute',
      top: 18,
      right: 22,
      maxWidth: Math.min(900, width - 420), // layar sempit: jangan menabrak pita tanggal
      textAlign: 'right',
      fontFamily: FONT.teks,
      fontSize: Math.max(18, UKURAN_KREDIT),
      fontWeight: 500,
      lineHeight: 1.25,
      color: 'rgba(250, 244, 230, 0.85)',
      textShadow: '0 1px 3px rgba(0,0,0,0.85)',
    }}
  >
    Peta: {kredit.join(' · ')}
  </div>
  );
};
