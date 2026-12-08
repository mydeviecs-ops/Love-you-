import React from 'react';
import { View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from 'react-native-svg';

interface HasiIllustrationProps {
  size?: number;
}

/**
 * Cute anime-style girl illustration for Hasi Splash Screen ONLY:
 * - Long wavy dark-brown hair
 * - Pink flower hair clip
 * - Eyes closed with a happy smile
 * - Both hands resting on her cheeks
 * - Pink knit sweater whose lower body softly fades into clouds
 */
export const HasiIllustration: React.FC<HasiIllustrationProps> = ({
  size = 215,
}) => {
  return (
    <View style={{ width: size, height: size * 1.05, alignItems: 'center' }}>
      <Svg width={size} height={size * 1.05} viewBox="0 0 240 250">
        <Defs>
          <SvgLinearGradient id="hairGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#4A2B29" />
            <Stop offset="55%" stopColor="#381E1C" />
            <Stop offset="100%" stopColor="#2A1514" />
          </SvgLinearGradient>
          <SvgLinearGradient id="sweaterGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FF9ED2" />
            <Stop offset="65%" stopColor="#F577BC" />
            <Stop offset="100%" stopColor="#FCE4F6" stopOpacity="0.15" />
          </SvgLinearGradient>
          <SvgLinearGradient id="cloudFadeGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <Stop offset="65%" stopColor="#FCE4F6" stopOpacity="0.88" />
            <Stop offset="100%" stopColor="#F8B8E8" stopOpacity="0" />
          </SvgLinearGradient>
          <SvgLinearGradient id="skinGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FFE8DF" />
            <Stop offset="100%" stopColor="#FFD4C6" />
          </SvgLinearGradient>
        </Defs>

        {/* Soft aura behind Hasi */}
        <Circle cx="120" cy="108" r="88" fill="rgba(255,255,255,0.42)" />

        {/* Long wavy dark-brown back hair */}
        <Path
          d="M54 92 C42 128, 38 170, 52 204 C62 214, 78 212, 82 200 L158 200 C162 212, 178 214, 188 204 C202 170, 198 128, 186 92 C178 52, 152 30, 120 30 C88 30, 62 52, 54 92 Z"
          fill="url(#hairGrad)"
        />
        {/* Wavy side hair locks */}
        <Path
          d="M58 102 C44 134, 48 164, 62 188 C70 170, 72 142, 74 114 Z"
          fill="#543330"
          opacity={0.7}
        />
        <Path
          d="M182 102 C196 134, 192 164, 178 188 C170 170, 168 142, 166 114 Z"
          fill="#543330"
          opacity={0.7}
        />

        {/* Pink Knit Sweater Torso (fading softly at bottom) */}
        <Path
          d="M74 166 C74 152, 92 144, 120 144 C148 144, 166 152, 166 166 L176 220 L64 220 Z"
          fill="url(#sweaterGrad)"
        />
        {/* Ribbed turtleneck / collar */}
        <Path
          d="M96 144 C104 156, 136 156, 144 144 C140 136, 100 136, 96 144 Z"
          fill="#FFB5DF"
        />
        {/* Sweater knit texture lines */}
        <Path
          d="M96 162 L92 198 M120 160 L120 200 M144 162 L148 198"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth={2}
          strokeLinecap="round"
        />

        {/* Neck */}
        <Path
          d="M108 128 L108 148 C114 152, 126 152, 132 148 L132 128 Z"
          fill="url(#skinGrad)"
        />

        {/* Face */}
        <Ellipse cx="120" cy="96" rx="44" ry="44" fill="url(#skinGrad)" />

        {/* Rosy Cheeks */}
        <Ellipse cx="92" cy="108" rx="10" ry="6" fill="#FF85B8" opacity={0.45} />
        <Ellipse cx="148" cy="108" rx="10" ry="6" fill="#FF85B8" opacity={0.45} />

        {/* Closed Happy Crescent Eyes */}
        <Path
          d="M91 95 C95 87, 105 87, 109 95"
          fill="none"
          stroke="#3E2022"
          strokeWidth={3.2}
          strokeLinecap="round"
        />
        <Path
          d="M131 95 C135 87, 145 87, 149 95"
          fill="none"
          stroke="#3E2022"
          strokeWidth={3.2}
          strokeLinecap="round"
        />
        {/* Tiny cute eyelashes */}
        <Path
          d="M89 93 L86 90 M151 93 L154 90"
          stroke="#3E2022"
          strokeWidth={2}
          strokeLinecap="round"
        />

        {/* Eyebrows */}
        <Path
          d="M92 81 C97 78, 104 78, 108 81"
          fill="none"
          stroke="#4A2B29"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <Path
          d="M132 81 C136 78, 143 78, 148 81"
          fill="none"
          stroke="#4A2B29"
          strokeWidth={2}
          strokeLinecap="round"
        />

        {/* Happy Smile */}
        <Path
          d="M111 112 C115 120, 125 120, 129 112"
          fill="none"
          stroke="#C2416C"
          strokeWidth={2.8}
          strokeLinecap="round"
        />

        {/* Bangs & Front Hair */}
        <Path
          d="M72 86 C74 52, 94 34, 120 34 C146 34, 166 52, 168 86 C158 68, 145 58, 134 70 C128 56, 114 56, 106 72 C98 58, 84 64, 72 86 Z"
          fill="url(#hairGrad)"
        />
        {/* Hair gloss highlight */}
        <Path
          d="M90 54 C105 46, 134 46, 150 54"
          fill="none"
          stroke="#7A4C47"
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.55}
        />

        {/* Pink Flower Hair Clip (top-right of hair) */}
        <Circle cx="156" cy="60" r="6" fill="#FF79C6" />
        <Circle cx="165" cy="65" r="6" fill="#FF79C6" />
        <Circle cx="162" cy="75" r="6" fill="#FF79C6" />
        <Circle cx="151" cy="74" r="6" fill="#FF79C6" />
        <Circle cx="148" cy="64" r="6" fill="#FF79C6" />
        <Circle cx="156.5" cy="67.5" r="4.5" fill="#FFE082" />

        {/* Sweater Sleeves + Both Hands on Cheeks */}
        <Path
          d="M66 186 C58 156, 66 134, 78 124 L90 132 C84 146, 84 166, 88 186 Z"
          fill="#FF9ED2"
        />
        <Path
          d="M174 186 C182 156, 174 134, 162 124 L150 132 C156 146, 156 166, 152 186 Z"
          fill="#FF9ED2"
        />
        {/* Cute Hands cupping her cheeks */}
        <Ellipse cx="82" cy="118" rx="10" ry="12" fill="url(#skinGrad)" />
        <Ellipse cx="158" cy="118" rx="10" ry="12" fill="url(#skinGrad)" />

        {/* Fluffy Clouds at the bottom so her lower body fades softly into clouds */}
        <Path
          d="M28 228 C14 228, 10 210, 24 202 C30 190, 48 188, 60 196 C72 180, 102 180, 114 194 C128 180, 156 182, 168 196 C182 188, 202 192, 208 206 C224 210, 224 228, 206 232 Z"
          fill="url(#cloudFadeGrad)"
        />
      </Svg>
    </View>
  );
};
