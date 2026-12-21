// Logo transparan di kanan bawah, di atas pita subtitle.
import React from 'react';
import { Img, staticFile } from 'remotion';

export const Logo: React.FC<{ src: string; pita: number }> = ({ src, pita }) => (
  <Img
    src={staticFile(src)}
    style={{
      position: 'absolute',
      right: 30,
      bottom: pita ? pita + 12 : 28,
      width: 150,
      height: 150,
      objectFit: 'contain',
      opacity: 0.6,
      filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))',
    }}
  />
);
