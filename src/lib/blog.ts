import { getCollection, type CollectionEntry } from 'astro:content';
import type { MarkdownHeading } from 'astro';

const calendar = new Intl.DateTimeFormat('en', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });

function describe(entry: CollectionEntry<'blog'>) {
	// Use the Markdown parser's plain text so a heading can contain emphasis or links.
	const headings = entry.rendered?.metadata?.headings as MarkdownHeading[] | undefined;
	const leadingTitle = entry.rendered?.html.trimStart().startsWith('<h1') ? headings?.[0]?.text : undefined;
	const filename = (entry.filePath ?? entry.id).split('/').pop()!.replace(/\.md$/, '').replace(/[-_]+/g, ' ');
	const title = entry.data.title ?? leadingTitle ?? filename.charAt(0).toUpperCase() + filename.slice(1);
	const { date, description, cover, nightCover } = entry.data;
	return {
		entry,
		title,
		cover,
		nightCover,
		leadingTitle,
		description,
		date,
		dateLabel: date && calendar.format(date),
		href: `/blog/${entry.id}/`,
	};
}

export async function publishedPosts() {
	const entries = await getCollection('blog', ({ data }) => !data.draft);
	return entries.map(describe).sort((a, b) =>
		(b.date?.valueOf() ?? -Infinity) - (a.date?.valueOf() ?? -Infinity) || a.title.localeCompare(b.title, 'en'),
	);
}

export type Post = ReturnType<typeof describe>;
