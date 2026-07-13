import { JsonLd } from "./json-ld";

export function ProfilePageJsonLd({
  name,
  level,
  vocation,
  world,
  url,
}: {
  name: string;
  level: number;
  vocation: string | null;
  world: string;
  url: string;
}) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        url,
        mainEntity: {
          "@type": "Person",
          name,
          affiliation: {
            "@type": "Organization",
            name: `${world} (Tibia)`,
          },
          additionalProperty: [
            { "@type": "PropertyValue", name: "level", value: level },
            ...(vocation
              ? [
                  {
                    "@type": "PropertyValue",
                    name: "vocation",
                    value: vocation,
                  },
                ]
              : []),
          ],
        },
      }}
    />
  );
}
