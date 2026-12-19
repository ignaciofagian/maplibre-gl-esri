import { defineConfig } from 'vite';

// Library build: an ES module for bundlers and a UMD file for <script> tags (global maplibreGlEsriDynamic).
export default defineConfig({
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'maplibreGlEsriDynamic',
      fileName: 'maplibre-gl-esri-dynamic',
      formats: ['es', 'umd'],
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
