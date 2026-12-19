// Design tokens modelled on SoWork's app theme (createAppTheme): a periwinkle primary
// scale, cool neutrals, 12px containers, medium-weight body text and navy-tinted shadows.
// SoWork's typeface (Gilroy) is commercial, so Figtree — a free geometric sans — stands in.
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#5C6AD6', // primary 500
        'primary-deep': '#3F4EBE', // 600
        'primary-soft': '#E7E9F8', // between 100 and 200
        'primary-border': '#ABB2ED', // 300
        'primary-ring': '#D9DCF2', // 200
        banner: '#384294', // 700
        'banner-sub': '#D9DCF2',
        hero: '#D9DCF2',
        'hero-track': '#ABB2ED',
        night: '#29315B', // darkBlue01: floating bars, tooltips
        ink: '#1E2029',
        'text-secondary': '#5B5D71', // neutral 700
        'text-tertiary': '#72748D', // neutral 600
        line: '#E3E3E8', // neutral 200
        'line-neutral': '#C7C8D2', // neutral 300
        'page-bg': '#EEEFF6', // primary 100, SoWork's page background
        panel: '#F7F8FD', // primary 50
        locked: '#F2F2F4', // neutral 100
        success: '#1CB044',
        'success-ink': '#116E2A',
        'success-soft': '#E9FCEE',
        accent: '#76FCA3', // SoWork's bright green accent
        'warning-soft': '#FFF8E5',
        'warning-ink': '#805D00',
        coin: '#F4B201',
        'coin-dark': '#CA7800',
        streak: '#FF8133',
        'streak-text': '#CC4E00',
        danger: '#BC102F',
        'danger-soft': '#FFE5EA',
        info: '#33A2FF',
        'info-soft': '#E7F4FF',
      },
      fontFamily: {
        sans: ['Figtree', 'Helvetica', 'Arial', 'sans-serif'],
      },
      // SoWork's MUI type scale: h1 36/44 … body1 16/24, body2 14/20, body3 12/16, caption 11/14
      fontSize: {
        display: ['36px', { lineHeight: '44px', letterSpacing: '-0.015em', fontWeight: '800' }],
        h1: ['32px', { lineHeight: '40px', letterSpacing: '-0.01em', fontWeight: '700' }],
        h2: ['28px', { lineHeight: '36px', letterSpacing: '-0.01em', fontWeight: '700' }],
        h3: ['24px', { lineHeight: '32px', fontWeight: '700' }],
        title: ['20px', { lineHeight: '28px', fontWeight: '700' }],
        label: ['14px', { lineHeight: '20px', fontWeight: '600' }],
        caption: ['12px', { lineHeight: '16px', fontWeight: '500' }],
        overline: ['11px', { lineHeight: '14px', letterSpacing: '0.06em', fontWeight: '600' }],
      },
      borderRadius: {
        DEFAULT: '8px',
        md: '10px',
        lg: '12px',
        xl: '16px',
      },
      boxShadow: {
        card: '0px 0px 2px 0px rgba(0, 0, 0, 0.15)',
        pop: '0px 4px 8px 0px rgba(40, 48, 109, 0.15)',
        lift: '0px 8px 24px 0px rgba(40, 48, 109, 0.18)',
      },
      transitionTimingFunction: {
        sowork: 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
    },
  },
  plugins: [],
};
