import type { Context } from '../../core/context';
import { pt } from '../../core/units';
import type { CIMTextSymbol } from '../../types/cim';
import type { TextStyle } from '../esri/text';
import { symbolColor } from './layers';

const JUSTIFY = { Left: 'left', Right: 'right', Center: 'center', Justify: 'center' } as const;

export const cimTextStyle = (symbol: CIMTextSymbol, context: Context): TextStyle => {
  const styleName = symbol.fontStyleName ?? 'Regular';
  const halo = symbol.haloSize ? symbolColor(symbol.haloSymbol) : null;
  return {
    font: context.textFont({
      family: symbol.fontFamilyName || 'Arial',
      weight: /bold|black|heavy|semibold/i.test(styleName) ? 'bold' : 'normal',
      style: /italic|oblique/i.test(styleName) ? 'italic' : 'normal',
    }),
    color: symbolColor(symbol.symbol) ?? [0, 0, 0, 1],
    size: pt(symbol.height ?? 10),
    halo: halo ? { color: halo, width: pt(symbol.haloSize) } : null,
    offset: [pt(symbol.offsetX), -pt(symbol.offsetY)],
    rotate: -(symbol.angle ?? 0),
    justify: JUSTIFY[symbol.horizontalAlignment ?? 'Center'],
  };
};
