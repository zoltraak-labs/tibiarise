import assert from "node:assert/strict";
import test from "node:test";
import en from "../../dictionaries/en.json";
import es from "../../dictionaries/es.json";
import pl from "../../dictionaries/pl.json";
import pt from "../../dictionaries/pt.json";

const ATTRIBUTION =
  "Free code signing provided by <signpathIo>SignPath.io</signpathIo>, certificate by <signpathFoundation>SignPath Foundation</signpathFoundation>.";

test("every locale keeps the SignPath attribution and Code signing policy label in English", () => {
  for (const catalog of [en, pt, es, pl]) {
    assert.equal(catalog.CodeSigningPolicy.title, "Code signing policy");
    assert.equal(catalog.CodeSigningPolicy.provider.content, ATTRIBUTION);
    assert.equal(catalog.Footer.links.codeSigning, "Code signing policy");
    assert.match(catalog.CompanionLanding.signing, /SignPath Foundation/);
    assert.match(
      catalog.CompanionLanding.signing,
      /<policy>Code signing policy<\/policy>/,
    );
    assert.match(
      catalog.CompanionLanding.signing,
      /not signed|não estão assinados|no están firmados|nie są podpisane/,
    );
  }
});
