import React from 'react';
import { Composition } from 'remotion';
import { Video } from './Video';
import type { PropsVideo } from './tipe';

// Props sebenarnya dikirim lewat alat (props.json). Bawaan ini hanya agar Studio bisa dibuka.
const bawaan: PropsVideo = {
  storyboard: { versi: 1, judul: '', fps: 30, ukuran: [1920, 1080], peta: [], tempat: {}, adegan: [] },
  subtitle: [],
  peta: {},
  durasi: 1,
};

export const Root: React.FC = () => (
  <Composition
    id="Video"
    component={Video}
    defaultProps={bawaan}
    durationInFrames={30}
    fps={30}
    width={1920}
    height={1080}
    calculateMetadata={({ props }) => {
      const fps = props.storyboard.fps || 30;
      const [width, height] = props.storyboard.ukuran ?? [1920, 1080];
      return { fps, width, height, durationInFrames: Math.max(1, Math.ceil(props.durasi * fps)) };
    }}
  />
);
