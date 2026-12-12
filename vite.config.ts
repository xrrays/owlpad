import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/private/**', '**/*.sqlite*'],
    },
  },
  build: {
    outDir: process.env.VITE_SUPABASE_URL ? 'cloud-dist' : 'dist',
  },
})
