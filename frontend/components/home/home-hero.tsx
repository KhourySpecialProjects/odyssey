import { HeroCard } from "@/components/home/hero-card";
import { getHomeHero } from "@/lib/home/get-home-hero";

/** The hero card, or nothing when there is no hero or the read fails. */
export async function HomeHero({ userId }: { userId: number }) {
  const hero = await getHomeHero(userId);
  if (!hero) return null;
  return (
    <div className="mb-6 shrink-0">
      <HeroCard hero={hero} />
    </div>
  );
}
