import { defineConfig } from 'vite';

// Library build: an ES module for bundlers and a UMD file for <script> tags (global maplibreGlEsriRenderers).
export default defineConfig({
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'maplibreGlEsriRenderers',
      fileName: 'maplibre-gl-esri-renderers',
      formats: ['es', 'umd'],
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
