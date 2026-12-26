export type SchemeId = 'orange' | 'black' | 'white' | 'blue' | 'green' | 'yellow' | 'pink' | 'purple';

/** The colour of the body and of the print on it. */
export interface Scheme { pro: boolean; body: string; print: string }

export const BLACK = '#161616';

export const schemes: Record<SchemeId, Scheme> = {
  orange: { pro: false, body: '#D64000', print: '#FFFFFF' },
  black: { pro: false, body: BLACK, print: '#FFFFFF' },
  white: { pro: true, body: '#E6E4DE', print: '#141414' },
  blue: { pro: true, body: '#1F4FC4', print: '#FFFFFF' },
  green: { pro: true, body: '#0B6B4A', print: '#FFFFFF' },
  yellow: { pro: true, body: '#F2BE00', print: '#141414' },
  pink: { pro: true, body: '#F0A9BB', print: '#141414' },
  purple: { pro: true, body: '#64307A', print: '#FFFFFF' },
};
