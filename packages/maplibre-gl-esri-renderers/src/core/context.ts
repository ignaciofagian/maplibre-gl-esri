import { ImageRegistry } from '../images/style-image';

export interface FontSpec {
  family: string;
  weight: 'normal' | 'bold';
  style: 'normal' | 'italic';
}

/** The `text-font` stack for a font; the names must exist on the style's glyph server. */
export type TextFontResolver = (font: FontSpec) => string[];

export const defaultTextFont: TextFontResolver = ({ family, weight, style }) => {
  const variant = [weight === 'bold' ? 'Bold' : '', style === 'italic' ? 'Italic' : ''].filter(Boolean).join(' ');
  return [`${family} ${variant || 'Regular'}`];
};

/** What every converter shares while converting one layer. */
export interface Context {
  readonly id: string;
  readonly images: ImageRegistry;
  readonly textFont: TextFontResolver;
  /** Reports something drawn approximately or not at all. */
  warn(message: string): void;
}

export const createContext = (id: string, textFont: TextFontResolver = defaultTextFont): { context: Context; warnings: Set<string> } => {
  const warnings = new Set<string>();
  return { context: { id, images: new ImageRegistry(id), textFont, warn: (message) => warnings.add(message) }, warnings };
};
