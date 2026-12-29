// 端末に入っている標準フォントを使う（Web フォントは読み込まない）。
// 左から順に探し、最初に見つかったものが使われる（Apple → Windows → その他）
const systemFonts = [
  '-apple-system',
  'BlinkMacSystemFont',
  '"Hiragino Kaku Gothic ProN"',
  '"Hiragino Sans"',
  '"Yu Gothic UI"',
  '"Yu Gothic"',
  'Meiryo',
  'sans-serif',
];

// 記事本文の見出しの大きさと上の余白。本文が 16px（スマホ）でも 18px（PC）でも同じ値にする。
// 余白は標準だと文字の大きさに比例して狭くなるので、px で固定して階層が分かるようにする。
// h1 は記事タイトル（記事ページと管理画面のプレビューの text-[26px]）と揃える
const headingSizes = {
  h1: { fontSize: '26px', lineHeight: '1.375' },
  h2: { fontSize: '20px', marginTop: '56px' },
  h3: { fontSize: '17px', marginTop: '40px' },
  h4: { fontSize: '16px', marginTop: '32px' },
};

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
        sans: systemFonts,
        heading: systemFonts,
      },
      typography: {
        DEFAULT: {
          css: {
            fontFamily: systemFonts.join(', '),
            // 本文は標準の太さで、字間を少し広めにする
            // （文字の大きさは、記事ページで付けている prose の 16px。sm 以上の画面では prose-lg の 18px）
            fontWeight: '400',
            letterSpacing: '0.02em',
            // 字間は中の要素にも引き継がれるので、見出しとコードブロックは元に戻す
            'h1, h2, h3, h4, h5, h6, pre': {
              letterSpacing: 'normal',
            },
            h1: {
              ...headingSizes.h1,
              fontFamily: systemFonts.join(', '),
              fontWeight: '700',
            },
            h2: {
              ...headingSizes.h2,
              fontFamily: systemFonts.join(', '),
              fontWeight: '700',
            },
            h3: {
              ...headingSizes.h3,
              fontFamily: systemFonts.join(', '),
              fontWeight: '500',
            },
            h4: {
              ...headingSizes.h4,
              fontFamily: systemFonts.join(', '),
              fontWeight: '500',
            },
          }
        },
        // sm 以上の画面で使う prose-lg にも同じ値を入れる（入れないと標準の大きさに戻る）
        lg: {
          css: headingSizes,
        },
      }
    },
  },
  plugins: [require("@tailwindcss/typography")],
};
