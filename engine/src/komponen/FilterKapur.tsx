// Filter SVG "kapur": tepi huruf sedikit kasar dan berbintik, seperti tulisan kapur.
// Dipasang sekali di akar video; dipakai lewat CSS `filter: url(#kapur)`.
import React from 'react';

export const FilterKapur: React.FC = () => (
  <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden>
    <defs>
      <filter id="kapur" x="-5%" y="-20%" width="110%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={7} result="derau" />
        <feDisplacementMap in="SourceGraphic" in2="derau" scale={3} xChannelSelector="R" yChannelSelector="G" result="kasar" />
        <feColorMatrix
          in="derau"
          type="matrix"
          values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.55"
          result="bintik"
        />
        <feComposite in="kasar" in2="bintik" operator="in" />
      </filter>
    </defs>
  </svg>
);
