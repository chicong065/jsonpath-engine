import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: { index: 'src/index.ts' },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: true,
  target: 'node20',
  outExtensions: ({ format }) => ({
    js: format === 'es' ? '.js' : '.cjs',
  }),
  treeshake: true,
  minify: false,
  tsconfig: './tsconfig.build.json',
})
