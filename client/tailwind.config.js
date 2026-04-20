/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: 'hsl(var(--primary))',
        secondary: 'hsl(var(--secondary))',
        card: 'hsl(var(--card))',
        destructive: 'hsl(var(--destructive))',
        muted: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        fontFamily: {
          sans: ['Inter', 'sans-serif'],
        },
      },
    },
  },
  plugins: [],
}