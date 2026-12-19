import { describe, expect, it } from 'vitest';
import { legend, type EsriDrawingInfo, type EsriRenderer, type LegendEntry, type LegendItem, type SimpleFillSymbol, type SimpleMarkerSymbol } from '../../src';
import landUse from '../fixtures/land-use.json';
import landUseCim from '../fixtures/land-use-cim.json';

const fill = (color: number[]): SimpleFillSymbol => ({ type: 'esriSFS', style: 'esriSFSSolid', color });
const dot: SimpleMarkerSymbol = { type: 'esriSMS', style: 'esriSMSCircle', color: [0, 0, 0, 255], size: 6 };

const of = (renderer: EsriRenderer) => legend({ renderer });

/** The labels of the items, groups as `heading: labels`. */
const labels = (items: LegendItem[]): string[] =>
  items.map((item) => (item.kind === 'group' ? `${item.heading}: ${item.entries.map((entry) => entry.label).join(', ')}` : item.kind === 'entry' ? item.label : item.kind));

/** The fill colors of an entry's swatch. */
const fills = (entry: LegendItem | undefined): string[] =>
  entry?.kind === 'entry' ? entry.swatch.shapes.flatMap((shape) => (shape.type === 'rect' && shape.fill?.type === 'color' ? [shape.fill.color] : [])) : [];

describe('legend entries', () => {
  it('simple: one entry, with its label or none', () => {
    expect(of({ type: 'simple', symbol: fill([1, 2, 3, 255]), label: 'Zonas' }).items).toMatchObject([{ kind: 'entry', label: 'Zonas' }]);
    expect(of({ type: 'simple', symbol: fill([1, 2, 3, 255]) }).items).toMatchObject([{ kind: 'entry', label: '' }]);
  });

  it('unique values: in renderer order, labels falling back to values, then the default symbol', () => {
    const result = of({
      type: 'uniqueValue',
      field1: 'TIPO',
      uniqueValueInfos: [
        { value: 'b', label: 'Bravo', symbol: fill([0, 0, 255, 255]) },
        { value: 'a', symbol: fill([255, 0, 0, 255]) },
        { value: 7, label: '', symbol: fill([0, 255, 0, 255]) },
      ],
      defaultSymbol: fill([9, 9, 9, 255]),
    });
    expect(result.title).toBe('TIPO');
    expect(labels(result.items)).toEqual(['Bravo', 'a', '7', 'Other']);
    expect(result.items).toMatchObject([{ values: ['b'] }, { values: ['a'] }, { values: ['7'] }, { default: true }]);
    expect(fills(result.items[0])).toEqual(['rgba(0, 0, 255, 1)']);
    expect(labels(of({ type: 'uniqueValue', field1: 'T', defaultSymbol: dot, defaultLabel: 'Resto' }).items)).toEqual(['Resto']);
    expect(labels(legend({ renderer: { type: 'uniqueValue', field1: 'T', defaultSymbol: dot } }, { text: { other: 'Otros' } }).items)).toEqual(['Otros']);
  });

  it('classes with the same label and swatch are one entry with all their values', () => {
    const result = of({
      type: 'uniqueValue',
      field1: 'CAT',
      uniqueValueInfos: [
        { value: 1, label: 'Urban', symbol: fill([255, 0, 0, 255]) },
        { value: 2, label: 'Rural', symbol: fill([0, 255, 0, 255]) },
        { value: 3, label: 'Urban', symbol: fill([255, 0, 0, 255]) },
        { value: 4, label: 'Urban', symbol: fill([200, 0, 0, 255]) },
      ],
    });
    expect(result.items).toMatchObject([{ label: 'Urban', values: ['1', '3'] }, { label: 'Rural', values: ['2'] }, { label: 'Urban', values: ['4'] }]);
  });

  it('unique value groups keep their headings; combinations join with the delimiter', () => {
    const result = of({
      type: 'uniqueValue',
      field1: 'A',
      field2: 'B',
      fieldDelimiter: '|',
      uniqueValueInfos: [{ value: 'x|1', symbol: fill([1, 1, 1, 255]) }],
      uniqueValueGroups: [
        { heading: 'Urbano', classes: [{ label: 'Centro', values: [['x', 1]], symbol: fill([1, 1, 1, 255]) }] },
        { heading: 'Rural', classes: [{ values: [['y', 2], ['z', 3]], symbol: fill([2, 2, 2, 255]) }] },
      ],
    });
    expect(labels(result.items)).toEqual(['Urbano: Centro', 'Rural: y|2, z|3']);
    expect(result.items[1]).toMatchObject({ kind: 'group', entries: [{ values: ['y|2', 'z|3'] }] });
  });

  it('class breaks: ranges as text when unlabeled, the background fill under every class', () => {
    const result = of({
      type: 'classBreaks',
      field: 'POP',
      minValue: 0,
      backgroundFillSymbol: fill([200, 200, 200, 255]),
      classBreakInfos: [
        { classMaxValue: 10, symbol: dot },
        { classMaxValue: 100, label: 'Muchos', symbol: dot },
      ],
      defaultSymbol: dot,
      defaultLabel: 'Sin dato',
    });
    expect(labels(result.items)).toEqual(['0 – 10', 'Muchos', 'Sin dato']);
    expect(result.items[1]).toMatchObject({ range: { min: 10, max: 100 } });
    expect((result.items[0] as LegendEntry).swatch.shapes.map((shape) => shape.type)).toEqual(['rect', 'circle']);
  });

  it('heatmap: a gradient from its color stops, high at the top', () => {
    const result = of({ type: 'heatmap', field: 'PESO', colorStops: [{ ratio: 0, color: [0, 0, 255, 0] }, { ratio: 0.5, color: [0, 255, 0, 255] }, { ratio: 1, color: [255, 0, 0, 255] }] });
    expect(result.title).toBe('PESO');
    expect(result.items).toMatchObject([
      {
        kind: 'ramp',
        variable: 'heatmap',
        stops: [
          { value: 1, label: 'High', color: 'rgb(255, 0, 0)', opacity: 1, offset: 0 },
          { value: 0.5, label: '', offset: 0.5 },
          { value: 0, label: 'Low', opacity: 0, offset: 1 },
        ],
      },
    ]);
    expect((result.items[0] as { svg: string }).svg).toMatch(/<linearGradient id="esri-ramp-[a-z0-9]+" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgb\(255, 0, 0\)" stop-opacity="1"\/>/);
  });

  it('a renderer or symbol it does not know: a warning, never an exception', () => {
    expect(of({ type: 'dotDensity' })).toEqual({ items: [], warnings: ['Renderer type dotDensity is not supported.'] });
    const result = of({ type: 'simple', symbol: { type: 'esriXYZ' } as unknown as SimpleFillSymbol });
    expect(result.items).toMatchObject([{ kind: 'entry', swatch: { width: 20, height: 20, shapes: [] } }]);
    expect(result.warnings).toEqual(['Symbol type esriXYZ is not supported.']);
    expect(legend({})).toEqual({ items: [], warnings: [] });
  });
});

describe('visual variables', () => {
  it('color: a ramp of the stops with their labels; a simple renderer shows it instead of its symbol', () => {
    const result = of({
      type: 'simple',
      symbol: dot,
      visualVariables: [
        {
          type: 'colorInfo',
          field: 'T',
          stops: [
            { value: 0, color: [0, 0, 255, 255], label: 'Frío' },
            { value: 30, color: [255, 0, 0, 255], label: 'Calor' },
          ],
        },
        { type: 'rotationInfo', field: 'R' },
      ],
    });
    expect(result.items).toMatchObject([{ kind: 'ramp', variable: 'color', title: 'T', stops: [{ label: 'Calor', color: 'rgb(255, 0, 0)' }, { label: 'Frío' }] }]);
  });

  it('size: the symbol at the min and max sizes, largest first', () => {
    const result = of({ type: 'simple', symbol: dot, visualVariables: [{ type: 'sizeInfo', field: 'POP', legendOptions: { title: 'Población' }, minDataValue: 10, maxDataValue: 1000, minSize: 3, maxSize: 30 }] });
    expect(result.items).toMatchObject([
      {
        kind: 'size',
        title: 'Población',
        entries: [
          { label: '1000', value: 1000, swatch: { width: 40, shapes: [{ type: 'circle', r: 20 }] } },
          { label: '10', value: 10, swatch: { width: 20, shapes: [{ type: 'circle', r: 2 }] } },
        ],
      },
    ]);
  });

  it('size by scale, outline sizes and hidden variables show nothing', () => {
    const variables = [
      { type: 'sizeInfo' as const, valueExpression: '$view.scale', stops: [{ value: 1000, size: 4 }] },
      { type: 'sizeInfo' as const, target: 'outline' as const, field: 'W', minSize: 1, maxSize: 4 },
      { type: 'colorInfo' as const, field: 'T', legendOptions: { showLegend: false }, stops: [{ value: 0, color: [0, 0, 0, 255] }] },
    ];
    expect(labels(of({ type: 'simple', symbol: dot, label: 'Puntos', visualVariables: variables }).items)).toEqual(['Puntos']);
  });

  it('opacity: a ramp of the class color, after the classes', () => {
    const result = of({
      type: 'uniqueValue',
      field1: 'T',
      uniqueValueInfos: [{ value: 'a', symbol: fill([255, 0, 0, 255]) }],
      visualVariables: [{ type: 'transparencyInfo', field: 'P', stops: [{ value: 0, transparency: 80 }, { value: 100, transparency: 0 }] }],
    });
    expect(labels(result.items)).toEqual(['a', 'ramp']);
    expect(result.items[1]).toMatchObject({ variable: 'opacity', stops: [{ value: 100, opacity: 1, color: 'rgba(255, 0, 0, 1)' }, { value: 0, opacity: 0.2 }] });
  });
});

describe('land use: hatched in the plain drawingInfo, hatches disabled in CIM', () => {
  const expected = [
    ['Residential', 'rgba(255, 235, 175, 1)'],
    ['Commercial', 'rgba(204, 63, 63, 1)'],
    ['Mixed use', 'rgba(255, 115, 115, 1)'],
    ['Industrial', 'rgba(190, 170, 230, 1)'],
    ['Park', 'rgba(137, 205, 102, 1)'],
    ['Agriculture', 'rgba(255, 170, 0, 1)'],
    ['Other', 'rgba(204, 204, 204, 1)'],
  ];

  it('the CIM symbols: each class with its color and label, the disabled hatches left out', () => {
    const result = legend(landUseCim as EsriDrawingInfo);
    expect(result.title).toBe('CODE, NAME');
    expect(result.warnings).toEqual([]);
    expect(result.items.map((item) => [(item as LegendEntry).label, fills(item)[0]])).toEqual(expected);
    expect(result.items[1]).toMatchObject({ values: ['2,Commercial'], swatch: { shapes: [{ type: 'rect' }, { type: 'rect', stroke: { color: 'rgba(255, 0, 0, 1)' } }] } });
    expect(result.items.at(-1)).toMatchObject({ default: true });
    expect(result.items.every((item) => (item as LegendEntry).svg.startsWith('<svg '))).toBe(true);
  });

  it('with a scale, each class shows the symbol it draws there', () => {
    const far = legend(landUseCim as EsriDrawingInfo, { scale: 200000 });
    expect(far.items.map((item) => [(item as LegendEntry).label, fills(item)[0]])).toEqual(
      expected.map(([label, color]) => [label, label === 'Commercial' || label === 'Mixed use' ? 'rgba(255, 79, 79, 1)' : color]),
    );
    expect((far.items[1] as LegendEntry).swatch.shapes).toEqual([expect.objectContaining({ type: 'rect', fill: { type: 'color', color: 'rgba(255, 79, 79, 1)' } })]);
    expect(legend(landUseCim as EsriDrawingInfo, { scale: 50000 }).items.map((item) => fills(item)[0])).toEqual(expected.map(([, color]) => color));
  });

  it('with a scale, a class that draws nothing there is left out', () => {
    const renderer: EsriRenderer = {
      type: 'uniqueValue',
      field1: 'CODE',
      uniqueValueInfos: [
        { value: 1, label: 'Near', symbol: { type: 'CIMSymbolReference', symbol: { type: 'CIMPolygonSymbol', symbolLayers: [{ type: 'CIMSolidFill', color: [0, 0, 0, 255] }] }, minScale: 10000 } },
        { value: 2, label: 'Always', symbol: fill([0, 0, 255, 255]) },
      ],
    };
    expect(labels(legend({ renderer }, { scale: 50000 }).items)).toEqual(['Always']);
    expect(labels(of(renderer).items)).toEqual(['Near', 'Always']);
  });

  it('the plain drawingInfo: the hatched classes as patterns', () => {
    const result = legend(landUse as EsriDrawingInfo);
    expect(result.items.map((item) => (item as LegendEntry).label)).toEqual(expected.map(([label]) => label));
    const commercial = result.items[1] as LegendEntry;
    expect(commercial.swatch.shapes[0]).toMatchObject({ type: 'rect', fill: { type: 'pattern', image: { kind: 'pixels' } } });
    expect(commercial.svg).toContain('<pattern id="esri-pattern-');
    expect(commercial.svg).toContain('data:image/png;base64,');
  });
});
