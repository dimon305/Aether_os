import { defineConfig } from 'vite';

export default defineConfig({
  appType: 'spa',
  server: { port: 5173, host: false },
  build: {
    target: 'es2020',
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'aether-script': ['./src/aether-script/interpreter.js'],
          games: [
            './src/apps/games/snake/game.js',
            './src/apps/games/g2048/game.js'
          ]
        }
      }
    }
  }
});
