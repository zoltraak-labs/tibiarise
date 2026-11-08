import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@tibiarise/ui";
import {
  type RateableTool,
  type RatingSummary,
  shouldPublishRating,
} from "@/domains/tool-rating";
import { Link } from "@/i18n/routing";
import {
  BreadcrumbJsonLd,
  type BreadcrumbJsonLdItem,
} from "./breadcrumb-json-ld";
import { type FaqItem, FaqJsonLd } from "./faq-json-ld";
import { ToolRating } from "./tool-rating";
import { WebApplicationJsonLd } from "./web-application-json-ld";

interface ToolSeoContentProps {
  intro: string;
  details: Array<{ title: string; description: string }>;
  faqTitle: string;
  faq: FaqItem[];
  application: {
    name: string;
    description: string;
    url: string;
  };
  breadcrumb: BreadcrumbJsonLdItem[];
  exploreToolsLabel: string;
  /** Shows the rating widget and, with enough votes, AggregateRating. */
  rating?: { tool: RateableTool; summary: RatingSummary | null };
}

/**
 * Server-rendered SEO content appended below a tool's interactive widget:
 * a crawlable intro paragraph + FAQ accordion, paired with the matching
 * FAQPage/WebApplication/BreadcrumbList JSON-LD. Keeps the client tool view
 * untouched — this is purely additive copy for search engines and users
 * who scroll past the calculator.
 */
export function ToolSeoContent({
  intro,
  details,
  faqTitle,
  faq,
  application,
  breadcrumb,
  exploreToolsLabel,
  rating,
}: ToolSeoContentProps) {
  const publishedRating =
    rating && shouldPublishRating(rating.summary) ? rating.summary : undefined;
  return (
    <>
      {rating && (
        <ToolRating tool={rating.tool} initialSummary={rating.summary} />
      )}
      <div className="mx-auto w-full max-w-[1200px] px-4 pt-10 pb-12 sm:px-8">
        <p className="mb-8 w-full text-[15px] leading-relaxed text-ink-2">
          {intro}
        </p>

        <div className="mb-8 grid gap-4 md:grid-cols-2">
          {details.map((detail) => (
            <section
              key={detail.title}
              className="rounded-[22px] bg-paper-2 p-6 shadow-[var(--shadow)]"
            >
              <h2 className="mb-1.5 text-[15px] font-medium text-ink">
                {detail.title}
              </h2>
              <p className="text-[14px] leading-relaxed text-ink-3">
                {detail.description}
              </p>
            </section>
          ))}
        </div>

        {faq.length > 0 && (
          <div className="w-full rounded-[22px] bg-paper-2 px-6 pt-5 pb-2 shadow-[var(--shadow)]">
            <h2 className="mb-3 font-display text-[24px] font-medium text-ink">
              {faqTitle}
            </h2>
            <Accordion type="single" collapsible>
              {faq.map((item, index) => (
                <AccordionItem key={index} value={`item-${index}`}>
                  <AccordionTrigger>{item.question}</AccordionTrigger>
                  <AccordionContent>{item.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        )}

        <Link
          href="/tools"
          className="mt-8 inline-flex min-h-11 items-center rounded-full bg-paper-2 px-5 text-[14px] font-medium text-ink shadow-[var(--shadow)] hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
        >
          {exploreToolsLabel}
        </Link>

        <BreadcrumbJsonLd items={breadcrumb} />
        <WebApplicationJsonLd {...application} rating={publishedRating} />
        {faq.length > 0 && <FaqJsonLd items={faq} />}
      </div>
    </>
  );
}
