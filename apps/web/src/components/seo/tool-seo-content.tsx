import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@tibiarise/ui";
import { Link } from "@/i18n/routing";
import {
  BreadcrumbJsonLd,
  type BreadcrumbJsonLdItem,
} from "./breadcrumb-json-ld";
import { type FaqItem, FaqJsonLd } from "./faq-json-ld";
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
}: ToolSeoContentProps) {
  return (
    <section className="container mx-auto px-4 pb-28 sm:px-6 lg:px-8 lg:pb-12">
      <div className="border-t border-border pt-8">
        <p className="max-w-[75ch] text-sm leading-relaxed text-ink-2">
          {intro}
        </p>

        <div className="mt-8 grid gap-x-12 gap-y-6 md:grid-cols-2">
          {details.map((detail) => (
            <div key={detail.title} className="border-t border-border pt-4">
              <h2 className="mb-2 text-sm font-medium text-ink">
                {detail.title}
              </h2>
              <p className="max-w-[70ch] text-sm leading-relaxed text-ink-3">
                {detail.description}
              </p>
            </div>
          ))}
        </div>

        {faq.length > 0 && (
          <div className="mt-10 w-full">
            <h2 className="mb-2 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-ink-3">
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
          className="mt-8 inline-flex min-h-11 items-center font-mono text-[11px] text-sage underline-offset-4 hover:underline"
        >
          {exploreToolsLabel}
        </Link>
      </div>

      <BreadcrumbJsonLd items={breadcrumb} />
      <WebApplicationJsonLd {...application} />
      {faq.length > 0 && <FaqJsonLd items={faq} />}
    </section>
  );
}
