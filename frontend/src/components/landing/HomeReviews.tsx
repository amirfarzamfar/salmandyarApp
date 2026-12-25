import { getHomeReviews } from '@/lib/content-api';

export default async function HomeReviews() {
  const reviews = await getHomeReviews();
  if (!reviews.length) return null;
  return <section className="md:hidden px-4 py-10 bg-teal-50" aria-labelledby="home-review-title">
    <h2 id="home-review-title" className="mb-4 text-2xl font-bold text-teal-950">تجربه خانواده‌ها</h2>
    <div aria-label="نظرات کاربران" role="region" tabIndex={0} className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-3">
      {reviews.map(({ content, author }, index) => <figure key={index} className="snap-start shrink-0 basis-[90%] p-5 rounded-2xl border border-teal-100 bg-white">
        <blockquote className="text-slate-800 leading-8 break-words">{content}</blockquote>
        {author && <figcaption className="mt-4 text-sm text-teal-800">{author}</figcaption>}
      </figure>)}
    </div>
  </section>;
}
