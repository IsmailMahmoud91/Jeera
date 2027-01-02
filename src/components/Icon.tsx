import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { ColorValue } from 'react-native';

export type IconName =
  | 'mic'
  | 'send'
  | 'play'
  | 'pause'
  | 'image'
  | 'back'
  | 'close'
  | 'reply'
  | 'trash'
  | 'search'
  | 'filter'
  | 'upload'
  | 'building'
  | 'people'
  | 'check'
  | 'plus'
  | 'forward'
  | 'pin'
  | 'briefcase'
  | 'bell'
  | 'bellOff';

/**
 * The app's icon set, drawn on a 24-unit grid with one stroke weight so they sit together.
 * Icons are decoration: the control that holds one carries the spoken label.
 */
export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color: ColorValue }) {
  const line = {
    fill: 'none',
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      {name === 'mic' ? (
        <>
          <Rect x={9} y={3} width={6} height={11} rx={3} {...line} />
          <Path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" {...line} />
        </>
      ) : name === 'send' ? (
        // Points left: the direction a message travels in a right-to-left conversation.
        <Path d="M3.5 12l16-7.5-3 7.5 3 7.5zM16.5 12h-6" {...line} />
      ) : name === 'play' ? (
        <Path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 8 5.2z" fill={color} />
      ) : name === 'pause' ? (
        <>
          <Rect x={6.5} y={5} width={4} height={14} rx={1.2} fill={color} />
          <Rect x={13.5} y={5} width={4} height={14} rx={1.2} fill={color} />
        </>
      ) : name === 'image' ? (
        <>
          <Rect x={3} y={5} width={18} height={14} rx={3} {...line} />
          <Circle cx={8.5} cy={10} r={1.5} {...line} />
          <Path d="m21 15.5-4.5-4.5L8 19" {...line} />
        </>
      ) : name === 'back' ? (
        // "Back" points right in a right-to-left layout.
        <Path d="m9 5 7 7-7 7" {...line} />
      ) : name === 'close' ? (
        <Path d="M6 6l12 12M18 6 6 18" {...line} />
      ) : name === 'reply' ? (
        <Path d="M9 14 4 9l5-5M4 9h9a7 7 0 0 1 7 7v3" {...line} />
      ) : name === 'trash' ? (
        <Path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5" {...line} />
      ) : name === 'search' ? (
        <>
          <Circle cx={11} cy={11} r={6.5} {...line} />
          <Path d="m20 20-4.2-4.2" {...line} />
        </>
      ) : name === 'filter' ? (
        <Path d="M4 6.5h16M7 12h10M10 17.5h4" {...line} />
      ) : name === 'upload' ? (
        <Path d="M12 16V4.5M7 9.5l5-5 5 5M5 19.5h14" {...line} />
      ) : name === 'building' ? (
        <Path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3" {...line} />
      ) : name === 'people' ? (
        <>
          <Circle cx={9} cy={8} r={3.2} {...line} />
          <Path d="M3 20a6 6 0 0 1 12 0M16 5.2a3.2 3.2 0 0 1 0 5.8M17.5 14.3A6 6 0 0 1 21 20" {...line} />
        </>
      ) : name === 'forward' ? (
        <Path d="m15 5-7 7 7 7" {...line} />
      ) : name === 'pin' ? (
        <>
          <Path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" {...line} />
          <Circle cx={12} cy={9.5} r={2.5} {...line} />
        </>
      ) : name === 'briefcase' ? (
        <>
          <Rect x={3} y={8} width={18} height={12} rx={2.5} {...line} />
          <Path d="M9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8M3 13h18" {...line} />
        </>
      ) : name === 'bell' ? (
        <Path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4" {...line} />
      ) : name === 'bellOff' ? (
        <Path d="M9 5.8A6 6 0 0 1 18 11v4M6.2 9.5A6 6 0 0 0 6 11v5.5l-1.5 2H17M10 21h4M4 4l16 16" {...line} />
      ) : name === 'check' ? (
        <Path d="m5 12.5 4.5 4.5L19 7.5" {...line} />
      ) : (
        <Path d="M12 5v14M5 12h14" {...line} />
      )}
    </Svg>
  );
}
