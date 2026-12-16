import { PhotoCard } from "@/components/sections/PhotoCard";
import { Section } from "@/components/sections/Section";
import { MEDIA_ASSETS } from "@/config/media";
import { COVERAGE_ZONES } from "@/data/services";

const PHOTOS = [
  MEDIA_ASSETS.communityTowers,
  MEDIA_ASSETS.dtcTowers,
  MEDIA_ASSETS.psThe102,
  MEDIA_ASSETS.independentHome,
] as const;

export function JokaCommunitiesShowcase() {
  return (
    <Section
      id="joka-communities"
      title="Societies and homes we cover in Joka"
      text="We keep to a small area, so we can visit on the agreed day and stay while a repair is done. Photos are illustrative and do not show the named buildings."
    >
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {COVERAGE_ZONES.map((zone, index) => (
          <PhotoCard
            key={zone.name}
            photo={PHOTOS[index]}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            title={zone.name}
            text={zone.detail}
          />
        ))}
      </div>
    </Section>
  );
}
