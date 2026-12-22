import assert from "node:assert/strict";
import test from "node:test";
import en from "../../dictionaries/en.json";
import es from "../../dictionaries/es.json";
import pl from "../../dictionaries/pl.json";
import pt from "../../dictionaries/pt.json";

test("public catalogs do not mention SignPath or a code signing policy", () => {
  for (const catalog of [en, pt, es, pl]) {
    assert.equal("CodeSigningPolicy" in catalog, false);
    assert.equal("codeSigning" in catalog.Footer.links, false);
    const blob = JSON.stringify(catalog);
    assert.doesNotMatch(blob, /SignPath/i);
    assert.doesNotMatch(blob, /code-signing/);
    assert.match(
      catalog.CompanionLanding.signing,
      /not signed|não estão assinados|no están firmados|nie są podpisane/,
    );
    assert.doesNotMatch(catalog.CompanionLanding.signing, /<policy>/);
  }
});
