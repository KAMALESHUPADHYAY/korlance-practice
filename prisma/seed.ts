import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { DOMAIN_DEFINITIONS } from "../src/lib/domains";
import type { SeedQuestion } from "../scripts/validate-questions";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Korlance Practice domains and 3,200 MCQs...");
  const dataDir = path.join(process.cwd(), "prisma", "seed-data");

  // Ensure admin user record exists if ADMIN_EMAIL is configured
  const adminEmails = (process.env.ADMIN_EMAIL || "korlance256@gmail.com")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  for (const adminEmail of adminEmails) {
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: { role: "ADMIN" },
      create: {
        email: adminEmail,
        name: "Kamalesh Upadhyay",
        collegeName: "Korlance",
        role: "ADMIN",
        emailVerified: new Date(),
      },
    });
  }

  let totalInserted = 0;

  for (const def of DOMAIN_DEFINITIONS) {
    const domain = await prisma.domain.upsert({
      where: { slug: def.slug },
      update: {
        name: def.name,
        description: def.description,
        icon: def.icon,
        gradient: def.gradient,
        accentColor: def.accentColor,
        sortOrder: def.sortOrder,
      },
      create: {
        slug: def.slug,
        name: def.name,
        description: def.description,
        icon: def.icon,
        gradient: def.gradient,
        accentColor: def.accentColor,
        sortOrder: def.sortOrder,
      },
    });

    const filePath = path.join(dataDir, `${def.slug}.json`);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing seed file: ${filePath}`);
    }

    const questions: SeedQuestion[] = JSON.parse(fs.readFileSync(filePath, "utf8"));
    if (questions.length !== 200) {
      throw new Error(`Domain ${def.slug} has ${questions.length} questions, expected 200.`);
    }

    // Idempotent check: preserve existing questions and all student records on redeploy
    const existingCount = await prisma.question.count({
      where: { domainId: domain.id },
    });

    if (existingCount >= 200) {
      console.log(`[SKIP] ${def.name} already has ${existingCount} questions.`);
      totalInserted += existingCount;
      continue;
    }

    const res = await prisma.question.createMany({
      data: questions.map((q) => ({
        domainId: domain.id,
        questionText: q.questionText.trim(),
        options: q.options.map((o) => o.trim()),
        correctIndex: q.correctIndex,
        explanation: q.explanation.trim(),
        difficulty: q.difficulty,
        topic: q.topic.trim(),
      })),
      skipDuplicates: true,
    });

    const finalCount = await prisma.question.count({ where: { domainId: domain.id } });
    console.log(`[SEEDED] ${def.name}: +${res.count} inserted (total ${finalCount})`);
    totalInserted += finalCount;
  }

  console.log(`Seeding complete! Total questions in DB: ${totalInserted}`);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
