/** @type {import('tailwindcss').Config} */
// 主题色通过 RGB 通道变量接入，使 bg-accent/80、border-accent/40 等透明度修饰类真正生效。
const channel = (name) => `rgb(var(--${name}-rgb) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: channel('bg-canvas'),
        surface: channel('bg-surface'),
        'surface-muted': channel('bg-surface-muted'),
        ink: channel('text-ink'),
        'ink-muted': channel('text-muted'),
        accent: channel('accent'),
        'accent-soft': channel('accent-soft'),
        'accent-secondary': channel('accent-secondary'),
        borderc: channel('border-color'),
      },
      borderColor: {
        DEFAULT: channel('border-color'),
      },
      fontSize: {
        // 使用 rem，确保「大字」模式能整体放大小号文字
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      fontFamily: {
        serif: ['"Noto Serif SC"', '"Songti SC"', '"STSong"', 'Georgia', 'serif'],
        sans: ['"Noto Sans SC"', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', 'sans-serif'],
      },
      boxShadow: {
        exhibit: '0 8px 30px -12px rgba(24, 34, 38, 0.08)',
        card: '0 2px 10px -2px rgba(24, 34, 38, 0.06)',
      },
    },
  },
  plugins: [],
};
