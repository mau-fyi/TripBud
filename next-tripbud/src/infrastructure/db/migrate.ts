import { createDbHandle } from "./client";

async function main() {
  const handle = createDbHandle();
  try {
    await handle.migrate();
    console.log(`Migrations applied successfully (${handle.driver}).`);
  } finally {
    await handle.close();
  }
}

main().catch((error) => {
  console.error("Failed to apply database migrations:", error);
  process.exit(1);
});
