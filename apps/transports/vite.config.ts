import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Adresse de l'appli dans le site Nido (diay-ten.vercel.app/transports/).
export default defineConfig({
  base: '/transports/',
  plugins: [react()],
  // En local, le kit commun et la connexion viennent du site en ligne.
  server: { proxy: { '/ateliers': { target: 'https://diay-ten.vercel.app', changeOrigin: true } } },
})
