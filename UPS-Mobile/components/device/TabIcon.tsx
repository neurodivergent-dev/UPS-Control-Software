import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Each tab shows a part of the device: dial, recorder paper, dial with keys, voice level and faders. */
const parts: Record<string, (color: string) => React.ReactNode> = {
  index: (c) => (
    <>
      <Path d="M14 3A11 11 0 1 1 3.5 17.4" fill="none" stroke={c} strokeWidth={3} />
      <Circle cx={14} cy={14} r={5.5} fill={c} />
    </>
  ),
  logs: (c) => (
    <>
      <Path d="M2.5 4.5H25.5" stroke={c} strokeWidth={3} />
      <Path fillRule="evenodd" d="M6 7.5H22V25.5L19.33 22.5L16.67 25.5L14 22.5L11.33 25.5L8.67 22.5L6 25.5ZM9 10.5V12.7H19V10.5ZM9 15.5V17.7H15.5V15.5Z" fill={c} />
    </>
  ),
  hardware: (c) => (
    <>
      <Path d="M4 15.5A10 10 0 0 1 24 15.5" fill="none" stroke={c} strokeWidth={3} />
      <Path d="M14 15.5L18.5 8.5" stroke={c} strokeWidth={3} />
      <Rect x={2.5} y={19} width={6} height={6} fill={c} />
      <Rect x={11} y={19} width={6} height={6} fill={c} />
      <Rect x={19.5} y={19} width={6} height={6} fill={c} />
    </>
  ),
  'ai-audit': (c) => <Path d="M4 11V17M9 6V22M14 10V18M19 3V25M24 11V17" stroke={c} strokeWidth={3} />,
  settings: (c) => (
    <>
      <Path d="M6 3V25M14 3V25M22 3V25" stroke={c} strokeWidth={2} />
      <Rect x={2.5} y={14} width={7} height={5} fill={c} />
      <Rect x={10.5} y={6} width={7} height={5} fill={c} />
      <Rect x={18.5} y={17} width={7} height={5} fill={c} />
    </>
  ),
};

export const TabIcon: React.FC<{ route: string; color: string; size?: number }> = ({ route, color, size = 28 }) => (
  <Svg width={size} height={size} viewBox="0 0 28 28">{parts[route]?.(color)}</Svg>
);
