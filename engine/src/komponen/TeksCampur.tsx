// Teks Latin yang mungkin memuat huruf Arab (mis. ﷺ, nama Arab, potongan ayat).
// Setiap potongan Arab diberi font Amiri secara eksplisit (tidak bergantung pada
// fallback sistem, supaya hasil sama di semua komputer) dan sedikit diperbesar,
// karena huruf Arab pada ukuran yang sama tampak lebih kecil dari huruf Latin.
import React from 'react';
import { FONT } from '../tema';

// Blok Unicode Arab: dasar, suplemen, extended-A, bentuk presentasi A & B.
const ARAB = /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:[\s\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]*[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF])?)/;

/** ﷺ (U+FDFA) dan ligatur sejenis adalah satu glif kaligrafi yang rapat: perlu lebih besar lagi. */
const LIGATUR_PANJANG = /^[\uFDF0-\uFDFD]$/;

export const TeksCampur: React.FC<{ teks: string }> = ({ teks }) => {
  const potong = teks.split(ARAB);
  return (
    <>
      {potong.map((p, i) =>
        i % 2 === 1 ? (
          <span
            key={i}
            dir="rtl"
            style={{
              fontFamily: FONT.arab,
              fontWeight: 400,
              fontSize: LIGATUR_PANJANG.test(p) ? '1.45em' : '1.15em',
              lineHeight: 1,
              verticalAlign: LIGATUR_PANJANG.test(p) ? '-0.12em' : '-0.05em',
              unicodeBidi: 'isolate',
            }}
          >
            {p}
          </span>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </>
  );
};

/** Lebar relatif potongan Arab untuk perkiraan lebar teks (dalam "karakter Latin"). */
export const panjangSetara = (teks: string) =>
  teks.split(ARAB).reduce((n, p, i) => n + (i % 2 === 1 ? (LIGATUR_PANJANG.test(p) ? 2.6 : p.length * 1.1) : p.length), 0);
