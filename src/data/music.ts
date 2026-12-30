export interface MusicTrack {
  id: string;
  title: string;
  artist?: string;
  note?: string;
  src: string;
  duration?: number;
  artwork?: 'violet' | 'blue' | 'rose' | 'amber';
  cover?: string;
  credit?: { label: string; href: string };
}

// Audio supplied by the owner, remuxed to M4A without re-encoding.
export const musicTracks: MusicTrack[] = [
  { id: 'zhong-jian-ren', title: '中间人', note: '暮色时分循环', src: '/music/zhong-jian-ren.m4a', duration: 201.10, artwork: 'violet' },
  { id: 'just-two-of-us', title: 'just two of us', note: '午后轻快节拍', src: '/music/just-two-of-us.m4a', duration: 213.25, artwork: 'blue' },
  { id: 'yan-wu-xie', title: '燕无歇', note: '清冷余韵', src: '/music/yan-wu-xie.m4a', duration: 175.66, artwork: 'rose' },
  { id: 'yan-fu', title: '眼福', note: '深夜写字常听', src: '/music/yan-fu.m4a', duration: 262.57, artwork: 'amber' },
];
