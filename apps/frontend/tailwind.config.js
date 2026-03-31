/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'page-bg': '#f8faff',  // Lighter blue color
        primary: {
          50: '#f0f7ff',
          100: '#e0f0ff',
          200: '#bae1ff',
          300: '#7dcaff',
          400: '#38b2ff',
          500: '#0e96e9',
          600: '#0275c7',
          700: '#0358a1',
          800: '#054985',
          900: '#0c3a6e',
        },
        secondary: {
          50: '#f0faff',
          100: '#e0f7ff',
          200: '#baefff',
          300: '#7de5ff',
          400: '#38d8ff',
          500: '#0ec7e9',
          600: '#02a5c7',
          700: '#0382a1',
          800: '#056885',
          900: '#0c4a6e',
        }
      },
      fontFamily: {
        sans: ['Inter var', 'system-ui', 'sans-serif'],
        display: ['Clash Display', 'Inter var', 'system-ui', 'sans-serif'],
      },
      typography: {
        DEFAULT: {
          css: {
            maxWidth: 'none',
            color: 'inherit',
            lineHeight: '1.75',
            a: {
              color: '#0ea5e9',
              '&:hover': {
                color: '#0284c7',
              },
            },
            h1: {
              lineHeight: '1.2',
            },
            h2: {
              lineHeight: '1.3',
            },
            h3: {
              lineHeight: '1.4',
            },
            p: {
              lineHeight: '1.75',
              marginTop: '1.5em',
              marginBottom: '1.5em',
            }
          },
        },
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-radial-to-tr': 'radial-gradient(at top right, var(--tw-gradient-stops))',
        'gradient-text': 'linear-gradient(135deg, #0275c7 0%, #0ec7e9 100%)',
        'section-gradient': 'linear-gradient(180deg, var(--tw-gradient-stops))',
      },
      animation: {
        'spin-slow': 'spin 20s linear infinite',
        'float': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        }
      }
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
} 