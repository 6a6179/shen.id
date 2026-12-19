import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { publishedPosts } from '../../lib/blog';

export const GET: APIRoute = async ({ site }) => {
	const posts = await publishedPosts();
	return rss({
		title: 'Jay Shen',
		description: 'Posts from shen.id',
		site: new URL('/blog/', site),
		items: posts.map(({ title, date, description, href }) => ({ title, pubDate: date, description, link: href })),
	});
};
