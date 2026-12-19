import { describe, expect, it } from 'vitest';
import { labelPlacement, placementName } from '../../src/labels/placement';

describe('label placements', () => {
  it('server and web map names are the same placement', () => {
    expect(placementName('esriServerPointLabelPlacementAboveRight')).toBe('above-right');
    expect(placementName('esriServerLinePlacementCenterAlong')).toBe('center-along');
    expect(placementName('esriServerPolygonPlacementAlwaysHorizontal')).toBe('always-horizontal');
    expect(placementName('above-right')).toBe('above-right');
  });

  it('points anchor opposite their side; lines follow the line', () => {
    expect(labelPlacement('esriServerPointLabelPlacementAboveRight')).toEqual({ layout: { 'text-anchor': 'bottom-left' }, shift: [0.5, -0.5] });
    expect(labelPlacement('esriServerLinePlacementAboveAlong')).toEqual({ layout: { 'symbol-placement': 'line', 'text-rotation-alignment': 'map' }, shift: [0, -1] });
    expect(labelPlacement('esriServerLinePlacementBelowStart')).toEqual(labelPlacement('below-along'));
    expect(labelPlacement('esriServerPointLabelPlacementSomewhere')).toBeNull();
  });
});
