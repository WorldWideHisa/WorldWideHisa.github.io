/** @type {import('tailwindcss').Config} */
export default {
  content: ["pages/**/*.vue", "content/**/*.md"],
  theme: {
    extend: {
      colors: {
        paper: "#fbfaf7", // ページの背景（白基調）
        accent: "#e85d1f", // アクセントのオレンジ
        ink: "#1d1d1b", // フッターの背景（墨黒）
      },
      fontFamily: {
        sans: ['"M PLUS Rounded 1c"', 'sans-serif'],
        heading: ['"M PLUS Rounded 1c"', 'sans-serif'],
      },
      typography: {
        DEFAULT: {
          css: {
            fontFamily: '"M PLUS Rounded 1c", sans-serif',
            h1: {
              fontFamily: '"M PLUS Rounded 1c", sans-serif',
              fontWeight: '700',
            },
            h2: {
              fontFamily: '"M PLUS Rounded 1c", sans-serif',
              fontWeight: '700',
            },
            h3: {
              fontFamily: '"M PLUS Rounded 1c", sans-serif',
              fontWeight: '500',
            },
            h4: {
              fontFamily: '"M PLUS Rounded 1c", sans-serif',
              fontWeight: '500',
            },
          }
        }
      }
    },
  },
  plugins: [require("@tailwindcss/typography")],
};
