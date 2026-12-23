import { extendTheme, type CssVarsThemeOptions } from '@mui/joy';

declare module '@mui/joy/styles/types/colorSystem.js' {
  interface Palette {
    controlBorder: string;
    property: { key: string; identity: string; priority: string };
    markdown: { emphasis: string; subheading: string; code: string; quote: string; link: string; keyword: string; type: string };
  }
}

type PaletteOptions = NonNullable<NonNullable<NonNullable<CssVarsThemeOptions['colorSchemes']>['light']>['palette']>;

export function createSharedTheme(palettes: { dark?: PaletteOptions; light?: PaletteOptions } = {}) {
  return extendTheme({
    colorSchemes: {
      dark: {
        palette: {
          controlBorder: '#94a3b8',
          focusVisible: '#97c3f0',
          property: { key: '#abc7de', identity: '#cdbcf1', priority: '#e1b6d6' },
          // Codex CLI's default Markdown scopes in Catppuccin Mocha.
          markdown: { emphasis: '#f38ba8', subheading: '#fab387', code: '#a6e3a1', quote: '#f5c2e7', link: '#89b4fa', keyword: '#cba6f7', type: '#f9e2af' },
          neutral: {
            50: '#f8fafc',
            100: '#f1f5f9',
            200: '#e2e8f0',
            300: '#cbd5e1',
            400: '#94a3b8',
            500: '#64748b',
            600: '#475569',
            700: '#334155',
            800: '#283548',
            900: '#121824',
          },
          background: {
            body: '#121824',
            surface: '#1E293B',
            popup: '#1E293B',
            level1: '#283548',
            level2: '#334155',
            level3: '#475569',
          },
          ...palettes.dark,
        },
      },
      light: {
        palette: {
          controlBorder: '#636b74',
          focusVisible: '#4f46e5',
          property: { key: '#3d5c72', identity: '#564492', priority: '#75446c' },
          // Catppuccin Latte, with darker subheading, code and quote colors for text contrast.
          markdown: { emphasis: '#d20f39', subheading: '#a24008', code: '#34772b', quote: '#9b367d', link: '#1e66f5', keyword: '#8839ef', type: '#79500d' },
          primary: {
            solidBg: '#4f46e5',
            solidHoverBg: '#4338ca',
            solidActiveBg: '#3730a3',
            50: '#eef2ff',
            100: '#e0e7ff',
            200: '#c7d2fe',
            300: '#a5b4fc',
            400: '#818cf8',
            500: '#6366f1',
            600: '#4f46e5',
            700: '#4338ca',
            800: '#3730a3',
            900: '#312e81',
          },
          success: {
            plainColor: '#0f766e',
            50: '#f0fdfa',
            100: '#ccfbf1',
            200: '#99f6e4',
            300: '#5eead4',
            400: '#2dd4bf',
            500: '#14b8a6',
            600: '#0d9488',
            700: '#0f766e',
            800: '#115e59',
            900: '#134e4a',
          },
          background: {
            body: '#fafaf9',
            surface: '#ffffff',
            level1: '#fafaf9',
            level2: '#f4f4f5',
            level3: '#e4e4e7',
          },
          ...palettes.light,
        },
      },
    },
    fontFamily: {
      body: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      display: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      code: 'ui-monospace, "Cascadia Code", "JetBrains Mono", monospace',
    },
    components: {
      JoySelect: { styleOverrides: { root: ({ ownerState }) => ownerState.variant === 'outlined' && ownerState.color === 'neutral' && !ownerState.disabled ? { borderColor: 'var(--joy-palette-controlBorder)' } : {} } },
      JoyButton: { defaultProps: { size: 'sm' } },
      JoyInput: { defaultProps: { size: 'sm' }, styleOverrides: { root: ({ ownerState }) => ownerState.variant === 'outlined' && ownerState.color === 'neutral' && !ownerState.error && !ownerState.disabled ? { borderColor: 'var(--joy-palette-controlBorder)' } : {} } },
      JoyChip: { defaultProps: { size: 'sm' } },
      JoyTextarea: { defaultProps: { size: 'sm' }, styleOverrides: { root: ({ ownerState }) => ownerState.variant === 'outlined' && ownerState.color === 'neutral' && !ownerState.error && !ownerState.disabled ? { borderColor: 'var(--joy-palette-controlBorder)' } : {} } },
      JoyFormControl: { defaultProps: { size: 'sm' } },
      JoyIconButton: { defaultProps: { size: 'sm' } },
      JoyCheckbox: { defaultProps: { size: 'sm' } },
    },
  });
}
