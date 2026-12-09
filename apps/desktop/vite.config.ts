import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('@tiptap') || id.includes('prosemirror')) return 'vendor-editor';
            if (id.includes('katex')) return 'vendor-katex';
            if (id.includes('motion') || id.includes('framer-motion')) return 'vendor-motion';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('react-dom') || id.includes('/react/')) return 'vendor-react';
          }
          if (id.includes('/components/Artifacts.tsx') || id.includes('Math.ts') || id.includes('dimensionalAnalysis.ts')) {
            return 'stem-labs';
          }
          if (id.includes('/lib/exportHtml.ts') || id.includes('/lib/exportLatex.ts')) {
            return 'export-engines';
          }
          return undefined;
        },
      },
    },
  },
});
