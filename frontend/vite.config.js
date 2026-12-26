import { defineConfig } from 'vite'
import { existsSync, readFileSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'

// Keep OFL notices with the actual redistributed font binaries.
function fontLicenseNotices() {
  return {
    name: 'font-license-notices',
    apply: 'build',
    generateBundle() {
      for (const font of ['inter', 'space-mono']) {
        const root = new URL('./node_modules/@fontsource/' + font + '/', import.meta.url)
        const license = ['LICENSE', 'LICENSE.txt', 'OFL.txt'].map(name=>new URL(name,root)).find(existsSync)
        if (!license) throw new Error('Missing redistribution notice for ' + font)
        this.emitFile({ type:'asset', fileName:'licenses/'+font+'-LICENSE.txt', source:readFileSync(license) })
      }
    },
  }
}
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(
      JSON.parse(
        readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
      ).version,
    ),
  },
  plugins: [vue(), fontLicenseNotices()],
  build: {
    outDir: '../web-dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/uploads': 'http://localhost:3000',
      '/images': 'http://localhost:3000',
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: false,
      },
    },
  },
})
