/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ─── Magical Kingdom Primary Palette ───
        kingdom: {
          deep: '#10172F',
          midnight: '#172554',
          royal: '#263B80',
          purple: '#663399',
          lavender: '#C4B5FD',
          gold: '#F5C451',
          pink: '#F9A8D4',
          cream: '#FFFDF7',
        },
        // Harmonize slate surfaces with Deep Fantasy & Royal Midnight
        slate: {
          800: '#1D2B5E',
          850: '#172554',
          900: '#131D42',
          950: '#10172F',
        },
        // Remap legacy neon tokens to Magical Kingdom accents so all 19 games stay cohesive
        neon: {
          purple: '#663399',
          pink: '#F9A8D4',
          blue: '#F5C451',
          green: '#4ADE80',
          yellow: '#F5C451',
          orange: '#FB923C',
        },
        // Legacy aliases preserved for backward compatibility
        olive: { 50: '#172554', 100: '#1D2B5E', 200: '#263B80', 300: '#4C5C96', 400: '#C4B5FD', 500: '#F5C451', 600: '#F5C451', 700: '#FFFDF7', 800: '#FFFDF7', 900: '#FFFDF7' },
        sage: { 50: '#172554', 100: '#263B80', 200: '#F5C451', 300: '#C4B5FD', 400: '#F5C451', 500: '#F5C451', 600: '#F5C451', 700: '#F5C451', 800: '#FFFDF7', 900: '#FFFDF7' },
        cream: { 50: '#172554', 100: '#1D2B5E', 200: '#263B80', 300: '#263B80', 400: '#263B80', 500: '#263B80' },
        warm: { 50: '#172554', 100: '#1D2B5E', 200: '#263B80', 300: '#F9A8D4', 400: '#F9A8D4', 500: '#F9A8D4' },
        primary: '#263B80',
        accent: '#F5C451',
        secondary: '#C4B5FD',
        success: '#4ADE80',
        warning: '#F5C451',
        danger: '#F472B6',
        dark: '#FFFDF7',
      },
      fontFamily: {
        sans: ['"Noto Sans Thai"', 'Prompt', 'Inter', 'sans-serif'],
        display: ['Prompt', '"Noto Sans Thai"', 'Inter', 'sans-serif'],
        body: ['"Noto Sans Thai"', 'Inter', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      boxShadow: {
        'soft': '0 4px 16px rgba(8, 12, 28, 0.45)',
        'card': '0 10px 30px rgba(8, 12, 28, 0.5), inset 0 1px 0 rgba(245, 196, 81, 0.16)',
        'lifted': '0 18px 42px rgba(8, 12, 28, 0.6), inset 0 1px 0 rgba(245, 196, 81, 0.24)',
        'button': '0 6px 22px rgba(245, 196, 81, 0.35)',
        'royal': '0 8px 24px rgba(38, 59, 128, 0.55), inset 0 1px 0 rgba(196, 181, 253, 0.25)',
        'gold': '0 0 18px rgba(245, 196, 81, 0.38), 0 4px 14px rgba(16, 23, 47, 0.5)',
        'inner': 'inset 0 2px 6px rgba(8, 12, 28, 0.55)',
        'neon-purple': '0 0 18px rgba(102, 51, 153, 0.45), 0 6px 20px rgba(16, 23, 47, 0.5)',
        'neon-blue': '0 0 18px rgba(245, 196, 81, 0.32), 0 6px 18px rgba(16, 23, 47, 0.5)',
        'neon-pink': '0 0 16px rgba(249, 168, 212, 0.32), 0 6px 18px rgba(16, 23, 47, 0.5)',
      },
    },
  },
  plugins: [],
}
