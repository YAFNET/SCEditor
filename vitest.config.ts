import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'url';
import path from 'path';
import { playwright } from '@vitest/browser-playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
	resolve: {
		alias: {
			src: path.resolve(__dirname, 'src'),
			tests: path.resolve(__dirname, 'tests'),
			dist: path.resolve(__dirname, 'dist'),
		}
	},
	test: {
		browser: {
			enabled: true,
			headless: true,
			provider: playwright(),
			instances: [
				{ browser: 'chromium' },
			],
		},
		setupFiles: ['tests/unit/setup.ts'],
		include: [
			'tests/unit/lib/*.test.ts',
			'tests/unit/formats/**/*.test.ts',
			'tests/unit/icons/*.test.ts',
			'tests/unit/plugins/*.test.ts'
		],
		coverage: {
			provider: 'v8',
			include: ['src/**/*.ts'],
			exclude: ['src/**/*.d.ts', 'src/lib/types.ts'],
			reporter: ['text', 'html', 'json-summary'],
		}
	}
});
