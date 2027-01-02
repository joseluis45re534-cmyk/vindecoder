import type { MetadataRoute } from "next";
import { SITE_URL, CONTENT_REVISED, DATA_SOURCES_REVIEWED, isIsoDate, pageRevised } from "@/lib/site";
import { AFFILIATE } from "@/lib/affiliate-terms";
import { listPublishedPosts } from "@/lib/blog-posts";
import { allGuides } from "@/lib/how-to";
import { MOST_STOLEN_REVIEWED } from "@/lib/problem-pages";
import { COMPETITORS, comparisonSlug, PROVIDERS_CHECKED } from "@/lib/comparisons";
import { allCheckPages } from "@/lib/checks";
import { BRANDS } from "@/lib/brands";
import { CALCULATORS } from "@/lib/calculators";
import { indexedModelPages, modelPageUpdated } from "@/lib/model-index";
import { RECALL_RANKING_BUILT } from "@/lib/recall-ranking";
import { RECALL_RANKING_PATH } from "@/lib/recall-facts";
import { YEARS_COMPARED_BUILT } from "@/lib/model-years-stats";
import { YEARS_PATH } from "@/lib/years-to-avoid";
import { MILEAGE_PATH } from "@/lib/mileage";
import { MILEAGE_RETRIEVED } from "@/lib/mileage-stats";
import { RULES_CHECKED, TOTAL_LOSS_RULES_PATH } from "@/lib/total-loss-rules";
import { TRUCK_CHECK_PATH } from "@/lib/truck-check";
import { TRUCKS_RETRIEVED } from "@/lib/truck-stats";
import { INSPECTIONS_CHECKED, VIN_INSPECTION_PATH } from "@/lib/vin-inspections";
import { SAMPLE_REPORTS } from "@/lib/sample-reports";

export const runtime = "edge";

// Every <lastmod> is the day the page's content really changed. `new Date()`
// here would tell Google on every fetch that all pages changed today, which
// erodes its trust in lastmod and wastes crawl budget on a young domain; one
// date for everything hid that the home page and prices had changed. Fixed
// pages: pageRevised() in lib/site.ts. Data pages: the day their data was
// fetched. Blog posts: their own dates.
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const compared = day(PROVIDERS_CHECKED);
  const page = (path: string, iso = pageRevised(path)) => ({ url: `${SITE_URL}${path}`, lastModified: day(iso) });

  const core: MetadataRoute.Sitemap = [
    { ...page("/"), changeFrequency: "weekly", priority: 1 },
    { ...page("/vin-check"), changeFrequency: "weekly", priority: 0.9 },
    { ...page("/pricing"), changeFrequency: "monthly", priority: 0.8 },
    { ...page("/how-to"), changeFrequency: "weekly", priority: 0.7 },
    { ...page(VIN_INSPECTION_PATH, INSPECTIONS_CHECKED), changeFrequency: "monthly", priority: 0.7 },
    { ...page("/window-sticker"), changeFrequency: "weekly", priority: 0.7 },
    { ...page("/auctions"), changeFrequency: "monthly", priority: 0.6 },
    { ...page("/compare", PROVIDERS_CHECKED), changeFrequency: "monthly", priority: 0.7 },
    ...CALCULATORS.map((c) => ({ ...page(c.path), changeFrequency: "monthly" as const, priority: 0.6 })),
    { ...page("/problems"), changeFrequency: "monthly", priority: 0.6 },
    { ...page("/most-stolen-cars", MOST_STOLEN_REVIEWED), changeFrequency: "monthly", priority: 0.6 },
    { ...page(RECALL_RANKING_PATH, RECALL_RANKING_BUILT), changeFrequency: "monthly", priority: 0.7 },
    { ...page(YEARS_PATH, YEARS_COMPARED_BUILT), changeFrequency: "monthly", priority: 0.7 },
    { ...page(MILEAGE_PATH, MILEAGE_RETRIEVED), changeFrequency: "monthly", priority: 0.7 },
    { ...page(TRUCK_CHECK_PATH, TRUCKS_RETRIEVED), changeFrequency: "monthly", priority: 0.7 },
    { ...page("/most-totaled-cars"), changeFrequency: "monthly", priority: 0.6 },
    { ...page(TOTAL_LOSS_RULES_PATH, RULES_CHECKED), changeFrequency: "monthly", priority: 0.7 },
    { ...page("/most-flooded-cars"), changeFrequency: "monthly", priority: 0.6 },
    { ...page("/worst-cars-to-buy"), changeFrequency: "monthly", priority: 0.6 },
    { ...page("/glossary"), changeFrequency: "monthly", priority: 0.6 },
    { ...page("/data-sources", DATA_SOURCES_REVIEWED), changeFrequency: "monthly", priority: 0.6 },
    { ...page("/about"), changeFrequency: "yearly", priority: 0.4 },
    { ...page("/affiliates", AFFILIATE.terms), changeFrequency: "monthly", priority: 0.5 },
    { ...page("/contact"), changeFrequency: "yearly", priority: 0.4 },
    { ...page("/privacy"), changeFrequency: "yearly", priority: 0.2 },
    { ...page("/terms"), changeFrequency: "yearly", priority: 0.2 },
    { ...page("/refund"), changeFrequency: "yearly", priority: 0.2 },
    { ...page("/cookies"), changeFrequency: "yearly", priority: 0.2 },
  ];

  const brands: MetadataRoute.Sitemap = BRANDS.map((b) => ({
    url: `${SITE_URL}/vin-check/${b.slug}`,
    lastModified: day(pageRevised("/vin-check/[brand]")),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  // Model pages that carry NHTSA data (qualifies() in lib/model-index.ts;
  // the rest stay noindex). lastmod is the day the NHTSA data was retrieved.
  const modelPages: MetadataRoute.Sitemap = indexedModelPages().map((p) => ({
    url: `${SITE_URL}/vin-check/${p.brand}/${p.model}`,
    lastModified: day(modelPageUpdated(p.brand, p.model)),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  // Our own published posts (D1, same source as /blog). Never throws — an
  // unreachable database just leaves the blog out of this response.
  const { posts: blogEntries } = await listPublishedPosts();
  const posts: MetadataRoute.Sitemap = blogEntries.map((e) => ({
    url: `${SITE_URL}/blog/${e.slug}`,
    lastModified: new Date(e.updatedAt),
    changeFrequency: "weekly",
    priority: 0.6,
  }));
  // The /blog index only when it lists something (it is noindex while empty).
  // Newest first, so the first post's date is the day the index last changed.
  if (posts.length) posts.unshift({ url: `${SITE_URL}/blog`, lastModified: new Date(blogEntries[0].publishedAt), changeFrequency: "weekly", priority: 0.7 });

  const guides: MetadataRoute.Sitemap = allGuides().map((g) => ({
    url: `${SITE_URL}/how-to/${g.slug}`,
    lastModified: day(isIsoDate(g.reviewed) ? g.reviewed : CONTENT_REVISED),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const checks: MetadataRoute.Sitemap = allCheckPages().map((c) => ({
    url: `${SITE_URL}/${c.slug}`,
    lastModified: day(isIsoDate(c.reviewed) ? c.reviewed : CONTENT_REVISED),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  // NOTE: thin/templated tiers are intentionally OMITTED from the sitemap and
  // carry robots noindex,follow (see their pages):
  //   - /window-sticker/[make]/[model]   (deep model tier; sticker data not live)
  //   - /vin-check/[brand]/[model] pages WITHOUT enough NHTSA data (the ones
  //     with it are listed above, via indexedModelPages())
  //   - /window-sticker/[make]   (~100 words/page; sticker data not live until ClearVin)
  //   - /auctions/damage/[type] and /auctions/type/[type]   (~200 words/page)
  //   - /license-plate-lookup/[state]   (51 near-identical pages; plate search not live)
  // On a young domain they'd only dilute crawl budget; concentrate it on the
  // brand hubs, checks, guides, and blog. Re-add them here (and drop the
  // noindex) once each tier is enriched and the domain has indexing authority.

  const compare: MetadataRoute.Sitemap = COMPETITORS.flatMap((c) => [
    {
      url: `${SITE_URL}/${c.slug}-alternative`,
      lastModified: compared,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/compare/${comparisonSlug(c.slug)}`,
      lastModified: compared,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    },
  ]);

  // Curated SAMPLE reports only — real/paid reports are never in the sitemap
  // (see lib/sample-reports.ts + robots.ts for the matching allow carve-out).
  const sampleReports: MetadataRoute.Sitemap = SAMPLE_REPORTS.map((r) => ({
    url: `${SITE_URL}/report/${r.vin}`,
    lastModified: day(pageRevised("/report/[sample]")),
    changeFrequency: "yearly",
    priority: 0.5,
  }));

  return [
    ...core,
    ...brands,
    ...modelPages,
    ...posts,
    ...guides,
    ...checks,
    ...compare,
    ...sampleReports,
  ];
}
