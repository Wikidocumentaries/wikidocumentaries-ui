import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue2'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import { visualizer } from 'rollup-plugin-visualizer'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [
    {
      name: 'app-entry',
      transformIndexHtml: {
        order: 'pre',
        handler: () => [{ tag: 'script', attrs: { type: 'module', src: '/src/main.js' }, injectTo: 'body' }]
      }
    },
    vue(),
    viteStaticCopy({ targets: [{ src: 'static', dest: '.' }] }),
    ...(process.env.npm_config_report ? [visualizer({ filename: 'dist/report.html' })] : [])
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'vue': 'vue/dist/vue.esm.js'
    },
    extensions: ['.js', '.vue', '.json']
  },
  define: {
    'process.env.API_URL': JSON.stringify(process.env.API_URL || '')
  },
  server: {
    host: process.env.HOST || 'localhost',
    port: Number(process.env.PORT) || 8080
  }
})
