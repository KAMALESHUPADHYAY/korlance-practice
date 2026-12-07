import { prisma } from "@/lib/prisma";
import { DOMAIN_DEFINITIONS } from "@/lib/domains";
import { HomeClient } from "@/components/home-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let domainsData = DOMAIN_DEFINITIONS.map((d) => ({
    id: d.slug,
    slug: d.slug,
    name: d.name,
    description: d.description,
    icon: d.icon,
    gradient: d.gradient,
    accentColor: d.accentColor,
    questionCount: 200,
    seenCount: 0,
    completedAttempts: 0,
  }));

  try {
    const dbDomains = await prisma.domain.findMany({
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { questions: true } } },
    });

    if (dbDomains.length > 0) {
      domainsData = dbDomains.map((d) => ({
        id: d.id,
        slug: d.slug,
        name: d.name,
        description: d.description,
        icon: d.icon,
        gradient: d.gradient,
        accentColor: d.accentColor,
        questionCount: d._count.questions,
        seenCount: 0,
        completedAttempts: 0,
      }));
    }
  } catch {
    // Fallback to static domain definitions before DB migration/seeding
  }

  return <HomeClient initialDomains={domainsData} />;
}
