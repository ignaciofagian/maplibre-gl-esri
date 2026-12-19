import type { Context } from '../../core/context';
import type { Part } from '../../core/part';
import type { EsriSymbol } from '../../types/esri';
import { pictureFillSymbol, simpleFillSymbol } from './fill';
import { simpleLineSymbol } from './line';
import { pictureMarkerSymbol, simpleMarkerSymbol } from './marker';
import { textSymbol } from './text';

type Converters = { [Type in EsriSymbol['type']]: (symbol: Extract<EsriSymbol, { type: Type }>, context: Context) => Part[] };

/** One converter per Esri symbol type: to support a new type, add it here. */
const CONVERTERS: Converters = {
  esriSLS: simpleLineSymbol,
  esriSFS: simpleFillSymbol,
  esriPFS: pictureFillSymbol,
  esriSMS: simpleMarkerSymbol,
  esriPMS: pictureMarkerSymbol,
  esriTS: textSymbol,
};

export const esriSymbolParts = <Symbol extends EsriSymbol>(symbol: Symbol, context: Context): Part[] => {
  const convert = CONVERTERS[symbol.type] as ((symbol: Symbol, context: Context) => Part[]) | undefined;
  if (convert) return convert(symbol, context);
  context.warn(`Symbol type ${symbol.type} is not supported.`);
  return [];
};
