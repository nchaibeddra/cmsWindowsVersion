const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // Initialiser les sections du site
  const sections = ['accueil', 'vignettes', 'a_propos', 'contact', 'horaires'];

  for (const section of sections) {
    await prisma.contenuSite.upsert({
      where: { section },
      create: { section },
      update: {}
    });
  }

  console.log('Sections du site initialisées avec succès.');
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
