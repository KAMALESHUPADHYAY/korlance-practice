import { execSync } from "node:child_process";

function resolvePostgresUrl() {
  const candidates = [
    process.env.POSTGRES_URL,
    process.env.DATABASE_URL_POOLED,
    process.env.DATABASE_URL,
  ];
  return candidates.find(
    (u) => typeof u === "string" && (u.startsWith("postgres://") || u.startsWith("postgresql://"))
  );
}

function run(cmd, env = process.env) {
  console.log(`> ${cmd}`);
  execSync(cmd, { stdio: "inherit", env });
}

run("npx prisma generate");

const dbUrl = resolvePostgresUrl();
if (process.env.VERCEL && dbUrl) {
  console.log("Vercel environment detected with Postgres URL. Running db push and seed...");
  const dbEnv = { ...process.env, DATABASE_URL: dbUrl };
  run("npx prisma db push --skip-generate", dbEnv);
  run("npx tsx prisma/seed.ts", dbEnv);
} else {
  console.log("Skipping remote db push/seed (local build or no direct postgres URL in env).");
}

run("npx next build");
