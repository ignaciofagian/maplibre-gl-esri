import { defineConfig } from 'vite';

// Library build: an ES module for bundlers and a UMD file for <script> tags (global maplibreGlEsriFeatures).
export default defineConfig({
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'maplibreGlEsriFeatures',
      fileName: 'maplibre-gl-esri-features',
      formats: ['es', 'umd'],
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
