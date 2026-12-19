import { fromEsriColor, isVisible } from '../../core/color';
import type { Context } from '../../core/context';
import type { Part } from '../../core/part';
import { pt } from '../../core/units';
import type { TextSymbol } from '../../types/esri';
import { textPart, type Text } from '../parts';

export type TextStyle = Omit<Text, 'text'>;

export const esriTextStyle = (symbol: TextSymbol | undefined, context: Context): TextStyle => {
  const halo = fromEsriColor(symbol?.haloColor);
  const haloWidth = pt(symbol?.haloSize ?? 0);
  return {
    font: context.textFont({
      family: symbol?.font?.family || 'Arial',
      weight: symbol?.font?.weight === 'bold' || symbol?.font?.weight === 'bolder' ? 'bold' : 'normal',
      style: symbol?.font?.style === 'italic' || symbol?.font?.style === 'oblique' ? 'italic' : 'normal',
    }),
    color: fromEsriColor(symbol?.color) ?? [0, 0, 0, 1],
    size: pt(symbol?.font?.size ?? 8),
    halo: isVisible(halo) && haloWidth > 0 ? { color: halo, width: haloWidth } : null,
    offset: [pt(symbol?.xoffset ?? 0), -pt(symbol?.yoffset ?? 0)],
    rotate: -(symbol?.angle ?? 0),
    justify: symbol?.horizontalAlignment === 'left' || symbol?.horizontalAlignment === 'right' ? symbol.horizontalAlignment : 'center',
  };
};

export const textSymbol = (symbol: TextSymbol, context: Context): Part[] => (symbol.text ? [textPart({ ...esriTextStyle(symbol, context), text: symbol.text })] : []);
