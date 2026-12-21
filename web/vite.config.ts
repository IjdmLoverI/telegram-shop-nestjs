import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // The storefront and the admin are separate pages: a customer never downloads the admin.
    rolldownOptions: { input: ['index.html', 'admin.html'] },
  },
});
