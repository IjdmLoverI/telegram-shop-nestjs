import type { CodegenConfig } from '@graphql-codegen/cli';

export default {
  schema: '../api/schema.graphql',
  documents: 'src/admin/**/*.{ts,tsx}',
  generates: {
    'src/admin/graphql/': {
      preset: 'client',
      presetConfig: { fragmentMasking: false },
      config: {
        documentMode: 'string',
        enumsAsTypes: true,
        useTypeImports: true,
        scalars: { DateTime: 'string' },
      },
    },
  },
} satisfies CodegenConfig;
