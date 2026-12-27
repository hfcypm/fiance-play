import { defineConfig } from 'eslint/config';
import next from 'eslint-config-next/core-web-vitals';
export default defineConfig([
  ...next,
  { rules: {
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'error',
    'react-hooks/set-state-in-effect': 'off',
    'react-hooks/purity': 'off',
    'react-hooks/preserve-manual-memoization': 'off',
  } },
  { files: ['src/domain/**/*.ts','src/modules/**/mapper.ts'], rules: {
    'no-restricted-imports': ['error', { patterns: ['react', 'next/*', '@/hooks/*', '@/lib/queries', '@/app/*', '@/server/*'] }],
  } },
]);
