import { defineConfig } from '@tailwindcss/vite'

export default defineConfig({
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
        },
      },
    },
  },
  safelist: [
    'bg-primary-50',
    'bg-primary-100',
    'bg-primary-200',
    'bg-primary-300',
    'bg-primary-400',
    'bg-primary-500',
    'bg-primary-600',
    'bg-primary-700',
    'bg-primary-800',
    'bg-primary-900',
    'hover:bg-primary-600',
    'hover:bg-primary-700',
    'text-primary-500',
    'text-primary-600',
    'text-primary-700',
    'border-primary-500',
    'focus:ring-primary-500',
    'text-slate-900',
    'dark:text-white',
    'bg-slate-50',
    'dark:bg-slate-900',
    'bg-white',
    'dark:bg-slate-800',
    'placeholder-slate-400'
  ]
})
