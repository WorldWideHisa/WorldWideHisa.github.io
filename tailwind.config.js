/** @type {import('tailwindcss').Config} */
export default {
  content: ["pages/**/*.vue", "content/**/*.md"],
  theme: {
    extend: {
      colors: {
        paper: "#fbfaf7", // ページの背景（白基調）
        accent: "#e85d1f", // アクセントのオレンジ
      },
      fontFamily: {
        sans: ['"Noto Sans JP"', 'sans-serif'],
        heading: ['"Noto Sans JP"', 'sans-serif'],
      },
      typography: {
        DEFAULT: {
          css: {
            fontFamily: '"Noto Sans JP", sans-serif',
            // 本文は細い線が途切れて見えないよう、少し太く・字間を広めにする
            // （文字の大きさは、記事ページで付けている prose-lg の 18px）
            fontWeight: '500',
            letterSpacing: '0.02em',
            // 字間は中の要素にも引き継がれるので、見出しとコードブロックは元に戻す
            'h1, h2, h3, h4, h5, h6, pre': {
              letterSpacing: 'normal',
            },
            h1: {
              fontFamily: '"Noto Sans JP", sans-serif',
              fontWeight: '700',
            },
            h2: {
              fontFamily: '"Noto Sans JP", sans-serif',
              fontWeight: '700',
            },
            h3: {
              fontFamily: '"Noto Sans JP", sans-serif',
              fontWeight: '500',
            },
            h4: {
              fontFamily: '"Noto Sans JP", sans-serif',
              fontWeight: '500',
            },
          }
        }
      }
    },
  },
  plugins: [require("@tailwindcss/typography")],
};
