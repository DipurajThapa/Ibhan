import type { BlogPostInput } from "@/lib/blog/types";

export const TITLE_MAX = 65;
export const SUMMARY_MIN = 70;
export const SUMMARY_MAX = 165;

export const DUPLICATE_TITLE_ERROR =
  "Another public article already has this headline. Please change it so readers and search engines can tell them apart.";

type Publishable = Pick<BlogPostInput, "title" | "slug" | "summary" | "coverAlt">;

/**
 * What must be right before an article goes public: search results cut long
 * headlines and summaries, and an address needs English letters to be readable.
 */
export function findPublishProblem(post: Publishable): string | null {
  const title = post.title.trim();
  const summaryLength = post.summary.trim().length;

  if (title.length > TITLE_MAX) {
    return `The headline is ${title.length} characters. Search results cut it off after about ${TITLE_MAX}, so please shorten it.`;
  }
  if (summaryLength < SUMMARY_MIN || summaryLength > SUMMARY_MAX) {
    return `The summary is ${summaryLength} characters. Please keep it between ${SUMMARY_MIN} and ${SUMMARY_MAX} so it shows in full in search results.`;
  }
  if (!/[a-z]{3}/i.test(post.slug?.trim() || title)) {
    return "Please type a web address in English letters, for example monsoon-checks-joka.";
  }
  if (!post.coverAlt?.trim()) {
    return "Please describe the cover photo in a few words for people who cannot see it.";
  }
  return null;
}
