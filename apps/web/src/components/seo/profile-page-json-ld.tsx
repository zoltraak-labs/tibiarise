import { JsonLd } from "./json-ld";

export function ProfilePageJsonLd({
  name,
  level,
  vocation,
  world,
  url,
  progressionDays,
  recentExperience,
}: {
  name: string;
  level: number;
  vocation: string | null;
  world: string;
  url: string;
  progressionDays: number;
  recentExperience: number;
}) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        url,
        mainEntity: {
          "@type": "Thing",
          name,
          description: `${name} is a player character in Tibia, not a real person.`,
          isPartOf: {
            "@type": "VideoGame",
            name: "Tibia",
          },
          additionalProperty: [
            { "@type": "PropertyValue", name: "Level", value: level },
            { "@type": "PropertyValue", name: "World", value: world },
            {
              "@type": "PropertyValue",
              name: "Tracked progression days",
              value: progressionDays,
            },
            {
              "@type": "PropertyValue",
              name: "Recent experience gained",
              value: recentExperience,
            },
            ...(vocation
              ? [
                  {
                    "@type": "PropertyValue",
                    name: "Vocation",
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
