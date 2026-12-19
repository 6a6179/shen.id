// @ts-check

import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
	site: 'https://shen.id',
	// Each page is ready to swap without a second trip for its stylesheet.
	build: { inlineStylesheets: 'always' },
	integrations: [sitemap()],
});
