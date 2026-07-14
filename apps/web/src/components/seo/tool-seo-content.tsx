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
    <div className="px-8 pt-8 pb-12 border-t border-border mt-2">
      <nav
        aria-label="Breadcrumb"
        className="font-mono text-[11px] text-ink-3 mb-6"
      >
        {breadcrumb.map((item, index) => (
          <span key={item.url}>
            {index > 0 && " › "}
            <a href={item.url} className="hover:text-sage hover:underline">
              {item.name}
            </a>
          </span>
        ))}
      </nav>
      <p className="text-[13px] text-ink-2 leading-relaxed w-full mb-8">
        {intro}
      </p>

      <div className="grid gap-4 md:grid-cols-2 mb-8">
        {details.map((detail) => (
          <section
            key={detail.title}
            className="border border-border rounded-md bg-paper-2 p-4"
          >
            <h2 className="text-sm font-medium text-ink mb-1">
              {detail.title}
            </h2>
            <p className="text-[13px] leading-relaxed text-ink-3">
              {detail.description}
            </p>
          </section>
        ))}
      </div>

      {faq.length > 0 && (
        <div className="w-full">
          <div className="font-mono text-[9px] text-ink-4 mb-2 uppercase tracking-[0.1em]">
            {faqTitle}
          </div>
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
        className="inline-block mt-8 font-mono text-[11px] text-sage hover:underline"
      >
        {exploreToolsLabel}
      </Link>

      <BreadcrumbJsonLd items={breadcrumb} />
      <WebApplicationJsonLd {...application} />
      {faq.length > 0 && <FaqJsonLd items={faq} />}
    </div>
  );
}
