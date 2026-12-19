import assert from "node:assert/strict";
import test from "node:test";
import en from "../../dictionaries/en.json";
import es from "../../dictionaries/es.json";
import pl from "../../dictionaries/pl.json";
import pt from "../../dictionaries/pt.json";

const catalogs = { en, es, pl, pt } as const;

const PRIVACY_MARKERS = [
  /Google/,
  /Discord/,
  /Companion/,
  /PostHog/,
  /Resend/,
  /TibiaData/,
  /Vercel/,
  /contact@tibiarise\.app/,
  /Zoltraak Labs/,
  /48\.598\.362\/0001-62/,
];

const TERMS_MARKERS = [
  /Google/,
  /Discord/,
  /Companion/,
  /Zoltraak Labs/,
  /48\.598\.362\/0001-62/,
];

test("privacy and terms keep the same section count in every locale", () => {
  for (const catalog of Object.values(catalogs)) {
    assert.equal(catalog.PrivacyPolicy.sections.length, 8);
    assert.equal(catalog.TermsOfUse.sections.length, 8);
  }
});

test("privacy names the login methods, Companion, processors and contact in every locale", () => {
  for (const [locale, catalog] of Object.entries(catalogs)) {
    const text = [
      catalog.PrivacyPolicy.introduction,
      ...catalog.PrivacyPolicy.sections.map((section) => section.content),
    ].join("\n");
    for (const marker of PRIVACY_MARKERS) {
      assert.match(text, marker, `${locale} privacy missing ${marker}`);
    }
    assert.doesNotMatch(
      text,
      /apagará em transação segura todos|erase all your data from our database|borrará en una transacción segura todos|usunięcie wszystkich twoich danych z naszej bazy/i,
      `${locale} privacy still claims every database row is erased`,
    );
    assert.doesNotMatch(
      text,
      /Guilherme Lima Vieira da Silva Ltda/,
      `${locale} privacy still names the legal company`,
    );
  }
});

test("terms name Google, Discord, the Companion and Zoltraak Labs in every locale", () => {
  for (const [locale, catalog] of Object.entries(catalogs)) {
    const text = catalog.TermsOfUse.sections.map((s) => s.content).join("\n");
    for (const marker of TERMS_MARKERS) {
      assert.match(text, marker, `${locale} terms missing ${marker}`);
    }
    assert.doesNotMatch(
      text,
      /\bmonorepo\b/i,
      `${locale} terms still mention the monorepo`,
    );
    assert.doesNotMatch(
      text,
      /Guilherme Lima Vieira da Silva Ltda/,
      `${locale} terms still names the legal company`,
    );
  }
});

test("necessary-cookie copy no longer claims it stores no personal data", () => {
  for (const [locale, catalog] of Object.entries(catalogs)) {
    const description = catalog.CookieConsent.dialog.essential.description;
    assert.doesNotMatch(
      description,
      /personally identifiable|dados pessoais identificáveis|datos de identificación personal|danych umożliwiających identyfikację/i,
      `${locale} cookie essential copy still denies PII`,
    );
  }
});
