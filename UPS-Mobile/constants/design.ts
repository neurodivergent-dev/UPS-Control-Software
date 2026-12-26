import { createContext, useContext } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { BLACK, Scheme, SchemeId, schemes } from './schemes';

export const font = { regular: 'InstrumentSans', bold: 'InstrumentSans-Bold' };
export const type = { small: 15, label: 17, body: 20, title: 34 };
export const space = { xs: 4, s: 8, m: 12, l: 24, xl: 32 };
/** Printed lines on the body. */
export const stroke = 1.5;
export const radius = 12;

const mix = (over: string, under: string, share: number) => {
  const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(part(over, i) * share + part(under, i) * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
};

/** Top and bottom of the moulded key, and the print on it. */
export interface KeyPaint { top: string; bottom: string; print: string }
export const cream: KeyPaint = { top: '#F3F1EC', bottom: '#DEDBD3', print: '#141414' };
const graphite: KeyPaint = { top: '#2F2F2F', bottom: '#1E1E1E', print: '#FFFFFF' };
/** The key of a reading that is not normal. */
export const alertKey: KeyPaint = { top: '#E04A08', bottom: '#C83B00', print: '#FFFFFF' };
const coloured = ({ body, print }: Scheme): KeyPaint => ({ top: mix('#FFFFFF', body, 0.07), bottom: mix('#000000', body, 0.07), print });

/**
 * In an outage the body goes dark and its colour moves to the one key that matters. The black body has no light to
 * lose, so it turns orange instead.
 */
export const paint = (scheme: SchemeId, outage: boolean) => {
  const own = schemes[scheme];
  const { body, print } = !outage ? own : scheme === 'black' ? schemes.orange : { body: BLACK, print: '#FFFFFF' };
  const dark = body === BLACK;
  const pale = body === schemes.white.body;
  return {
    paper: body,
    ink: print,
    /** Secondary text. Only the neutral bodies leave enough contrast for a softer print. */
    sub: dark || pale ? mix(print, body, 0.75) : print,
    /** Printed rules and scale marks that are not reached. */
    idle: mix(print, body, dark ? 0.3 : 0.45),
    /** Recesses such as text fields. */
    well: dark ? '#2A2A2A' : mix('#000000', body, print === '#FFFFFF' ? 0.24 : 0.1),
    /** The key of the main action, and the pressed one of a group. */
    main: dark && outage ? coloured(own) : dark || pale ? coloured(schemes.orange) : cream,
    plain: dark ? { ...graphite, top: '#3A3A3A', bottom: '#2B2B2B' } : graphite,
    /** The two control keys of the first screen. */
    control: dark && !outage ? cream : dark ? { ...graphite, top: '#3A3A3A', bottom: '#2B2B2B' } : cream,
  };
};

/** Lets the setup show what an outage looks like. */
export const OutagePreview = createContext(false);

export const useDesign = () => {
  const { scheme, onBattery: real } = useTheme();
  const preview = useContext(OutagePreview);
  const onBattery = real || preview;
  const colors = paint(scheme, onBattery);
  return { ...colors, onBattery, lightStatus: colors.ink === '#FFFFFF' };
};
