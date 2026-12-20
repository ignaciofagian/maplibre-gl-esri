import { ProtobufReader, WIRE_BYTES } from './reader';

// Field numbers of Esri's FeatureCollection.proto (package esriPBuffer).

/** `GeometryType`: the values the decoder knows. A point is the default value, so servers leave it out. */
export const GEOMETRY_POINT = 0;
export const GEOMETRY_MULTIPOINT = 1;
export const GEOMETRY_POLYLINE = 2;
export const GEOMETRY_POLYGON = 3;

/** `QuantizeOriginPostion`: where the integer grid starts; upper left counts y downwards. */
export const ORIGIN_UPPER_LEFT = 0;
export const ORIGIN_LOWER_LEFT = 1;

export interface Transform {
  originPosition: number;
  scale: [x: number, y: number, z: number];
  translate: [x: number, y: number, z: number];
}

/** Part lengths (vertices per ring, path or point set) and the delta-encoded integer coordinates. */
export interface PbfGeometry {
  lengths: number[];
  coords: number[];
}

export type AttributeValue = string | number | boolean | null;

export interface PbfFeature {
  /** Values in the order of `fields`, unless the server sent an index with them. */
  attributes: { value: AttributeValue; index?: number }[];
  geometry?: PbfGeometry;
}

export interface PbfFeatureResult {
  objectIdFieldName: string;
  geometryType: number;
  exceededTransferLimit: boolean;
  hasZ: boolean;
  hasM: boolean;
  wkid?: number;
  transform?: Transform;
  fields: string[];
  features: PbfFeature[];
}

const readSpatialReference = (reader: ProtobufReader): number | undefined => {
  let wkid: number | undefined;
  let latest: number | undefined;
  while (!reader.done) {
    const { field, wire } = reader.tag();
    if (field === 1) wkid = reader.varint();
    else if (field === 2) latest = reader.varint();
    else reader.skip(wire);
  }
  return latest || wkid;
};

const readXYZ = (reader: ProtobufReader, base: number): [number, number, number] => {
  const xyz: [number, number, number] = [base, base, base];
  while (!reader.done) {
    const { field, wire } = reader.tag();
    // Fields: x 1, y 2, m 3, z 4.
    if (field === 1) xyz[0] = reader.double();
    else if (field === 2) xyz[1] = reader.double();
    else if (field === 4) xyz[2] = reader.double();
    else reader.skip(wire);
  }
  return xyz;
};

const readTransform = (reader: ProtobufReader): Transform => {
  const transform: Transform = { originPosition: ORIGIN_UPPER_LEFT, scale: [1, 1, 1], translate: [0, 0, 0] };
  while (!reader.done) {
    const { field, wire } = reader.tag();
    if (field === 1) transform.originPosition = reader.varint();
    else if (field === 2) transform.scale = readXYZ(reader.message(), 1);
    else if (field === 3) transform.translate = readXYZ(reader.message(), 0);
    else reader.skip(wire);
  }
  return transform;
};

const readFieldName = (reader: ProtobufReader): string => {
  let name = '';
  while (!reader.done) {
    const { field, wire } = reader.tag();
    if (field === 1) name = reader.string();
    else reader.skip(wire);
  }
  return name;
};

const readValue = (reader: ProtobufReader): { value: AttributeValue; index?: number } => {
  let value: AttributeValue = null;
  let index: number | undefined;
  while (!reader.done) {
    const { field, wire } = reader.tag();
    switch (field) {
      case 1: value = reader.string(); break;
      case 2: value = reader.float(); break;
      case 3: value = reader.double(); break;
      case 4: case 8: value = reader.sint(); break;
      case 5: case 7: value = reader.varint(); break;
      case 6: value = reader.int64(); break;
      case 9: value = reader.bool(); break;
      case 10: reader.varint(); value = null; break;
      case 11: index = reader.varint(); break;
      default: reader.skip(wire);
    }
  }
  return index === undefined ? { value } : { value, index };
};

const readGeometry = (reader: ProtobufReader): PbfGeometry => {
  const geometry: PbfGeometry = { lengths: [], coords: [] };
  while (!reader.done) {
    const { field, wire } = reader.tag();
    if (field === 2) reader.packedVarints(wire, geometry.lengths);
    else if (field === 3) reader.packedSints(wire, geometry.coords);
    else reader.skip(wire);
  }
  return geometry;
};

const readFeature = (reader: ProtobufReader): PbfFeature => {
  const feature: PbfFeature = { attributes: [] };
  while (!reader.done) {
    const { field, wire } = reader.tag();
    if (field === 1) feature.attributes.push(readValue(reader.message()));
    else if (field === 2 && wire === WIRE_BYTES) feature.geometry = readGeometry(reader.message());
    else reader.skip(wire);
  }
  return feature;
};

/** A result with what the server leaves out at its default value. */
const emptyResult = (): PbfFeatureResult => ({ objectIdFieldName: '', geometryType: GEOMETRY_POINT, exceededTransferLimit: false, hasZ: false, hasM: false, fields: [], features: [] });

const readFeatureResult = (reader: ProtobufReader): PbfFeatureResult => {
  const result = emptyResult();
  while (!reader.done) {
    const { field, wire } = reader.tag();
    switch (field) {
      case 1: result.objectIdFieldName = reader.string(); break;
      case 7: result.geometryType = reader.varint(); break;
      case 8: result.wkid = readSpatialReference(reader.message()); break;
      case 9: result.exceededTransferLimit = reader.bool(); break;
      case 10: result.hasZ = reader.bool(); break;
      case 11: result.hasM = reader.bool(); break;
      case 12: result.transform = readTransform(reader.message()); break;
      case 13: result.fields.push(readFieldName(reader.message())); break;
      case 15: result.features.push(readFeature(reader.message())); break;
      default: reader.skip(wire);
    }
  }
  return result;
};

/**
 * Decodes an `f=pbf` query answer (`esriPBuffer.FeatureCollectionPBuffer`).
 * Count and id answers have no features: they decode as an empty result.
 */
export const decodeFeatureCollection = (bytes: Uint8Array): PbfFeatureResult => {
  const root = new ProtobufReader(bytes);
  while (!root.done) {
    const { field, wire } = root.tag();
    if (field !== 2) {
      root.skip(wire);
      continue;
    }
    const query = root.message();
    while (!query.done) {
      const tag = query.tag();
      if (tag.field === 1) return readFeatureResult(query.message());
      query.skip(tag.wire);
    }
  }
  return emptyResult();
};
