import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const base = './src/content/blog/';
const markdown = glob({ base, pattern: '**/*.md' });
const blog = defineCollection({
	loader: {
		name: 'blog-markdown',
		async load(context) {
			// Astro's glob loader returns early on an empty folder. Prune removed files
			// first so deleting the final post also removes its cached image imports.
			for (const { id, filePath } of context.store.values()) {
				if (filePath && !existsSync(new URL(filePath, context.config.root))) context.store.delete(id);
			}
			await markdown.load(context);
			// The same early return skips the dev server's file watcher. Hand back to
			// the built-in loader as soon as the first Markdown file appears.
			const { watcher } = context;
			const folder = fileURLToPath(new URL(base, context.config.root));
			if (!watcher || context.store.keys().length || !existsSync(folder)) return;
			const firstPost = async (path: string) => {
				if (!path.startsWith(folder) || !path.endsWith('.md')) return;
				watcher.off('add', firstPost);
				await markdown.load(context);
			};
			watcher.add(folder);
			watcher.on('add', firstPost);
		},
	},
	schema: z.object({
		title: z.string().trim().min(1).optional(),
		description: z.string().trim().optional(),
		date: z.coerce.date().optional(),
		cover: z.string().trim().min(1).optional(),
		nightCover: z.string().trim().min(1).optional(),
		draft: z.boolean().default(false),
	}),
});

export const collections = { blog };
