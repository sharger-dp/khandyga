import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
export default defineConfig({
  base: './',
  optimizeDeps: { exclude: ['three'] },
  server: { host: '127.0.0.1' },
  build: {
    modulePreload: false,
    rollupOptions: {
      output: {
        banner: () =>
          '/*!\n' +
          readFileSync('NOTICE.txt', 'utf8') +
          '\n' +
          readFileSync('THREE-LICENSE.txt', 'utf8') +
          '\n*/',
      },
    },
  },
})
