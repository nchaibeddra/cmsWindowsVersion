const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // Supprimer les données existantes pour éviter les doublons
  await prisma.plat.deleteMany();
  await prisma.collection.deleteMany();

  // Créer les collections
  const antipasti = await prisma.collection.create({
    data: { nom: 'Antipasti', description: 'Entrées et apéritifs italiens' },
  });

  const pasta = await prisma.collection.create({
    data: { nom: 'Pasta', description: 'Pâtes fraîches maison' },
  });

  const platsEtSalades = await prisma.collection.create({
    data: { nom: 'Plats et Salades', description: 'Plats chauds et salades fraîches' },
  });

  const pizza = await prisma.collection.create({
    data: { nom: 'Pizza', description: 'Pizzas artisanales cuites au feu de bois' },
  });

  const dolci = await prisma.collection.create({
    data: { nom: 'Dolci', description: 'Desserts italiens traditionnels' },
  });

  const gelati = await prisma.collection.create({
    data: { nom: 'Gelati', description: 'Glaces et desserts glacés' },
  });

  // Créer les plats et les associer aux collections
  const platsData = [
    // Antipasti
    { titre: "Burrata des Pouilles", description: "Burrata Di Bufala 125g, tomates cerises, pesto verde", prix: 9, collection: antipasti },
    { titre: "Planche all'Italiana", description: "Sélection de charcuteries et fromages italiens", prix: 19, collection: antipasti },
    { titre: "Stracciatella di bufala", description: "Crémeux de burrata, sel et poivre, huile d'olive extra vierge 100% Italie", prix: 9, collection: antipasti },
    { titre: "Stracciatella à la truffe", description: "Crémeux de burrata, crème de truffe", prix: 12, collection: antipasti },
    { titre: "Minis arancini (x6)", description: "Al ragù", prix: 8, collection: antipasti },
    { titre: "Frito misto", description: "Assortiement de poissons et de fruits de mer frits", prix: 20, collection: antipasti },

    // Pasta
    { titre: "Mamma Mia", description: "Pâtes fraiches à la crème de parmesan, jambon blanc, champignons, herbes", prix: 15, collection: pasta },
    { titre: "Pâtes à la truffe", description: "Pâtes fraiches à la crème de truffe, champigons, copeaux de truffe noires", prix: 19, collection: pasta },
    { titre: "Coeur de burrata", description: "Pâtes fraiches, sauce tomate, San Marzano, stracciatella, di bufala, basilic", prix: 16, collection: pasta },

    // Plats et Salades
    { titre: "Peperonata", description: "Roquette, burrata, jambon de Parme, tomates cerises, olives noires, poivrons, pesto verde", prix: 16, collection: platsEtSalades },
    { titre: "Fraishness", description: "Burrata, fraises, melon, tomate cerises, avocat, pesto verde", prix: 16, collection: platsEtSalades },
    { titre: "Cesare", description: "Poulet crispy, mâche, tomates, parmesan, croutons, oeuf dur, sauce Cesar", prix: 16, collection: platsEtSalades },
    { titre: "Escalope de veau milanaise", description: "Pâtes fraiches à la sauce tomate San Marzano", prix: 16, collection: platsEtSalades },

    // Pizza
    { titre: "Miargarita", description: "Tomate San Marzano AOP, mozzarella fior di latte, basilic, huile d'olive extra vierge 100% Italie", prix: 13, collection: pizza },
    { titre: "Verde", description: "Tomates San Marzano AOP, mozzarella fior di latte, poivrons, aubergines, champignons, pesto verde", prix: 14, collection: pizza },
    { titre: "Regina", description: "Tomates San Marzano AOP, mozzarella fior di latte, jambon, champignons", prix: 15, collection: pizza },
    { titre: "Cinque terres", description: "Mozzarella fior di latte, gorgonzola, taleggio, parmigiano, scamorza", prix: 16, collection: pizza },
    { titre: "Diavolaaaaaa!", description: "Tomates San Marzano AOP, mozza' fior di latte, spianata piccante, crème de 'ndjua, basilic, huile d'olive extra vierge 100% Italie", prix: 17, collection: pizza },
    { titre: "Buffalina", description: "Tomates San Marzano AOP, mozzarella fior di latte, burrata di bufala 125g, jambon de Parme, huile d'olive extra vierge 100% Italie", prix: 18, collection: pizza },
    { titre: "Mia san Mia", description: "Crème de ricotta à la pistache, mozzarella fior di latte, basilic, stracciatella, mortadelle, éclats de pistache, huile d'olive extra vierge 100% Italie", prix: 19, collection: pizza },
    { titre: "Al tartufo", description: "Crème de ricotta à la truffe, mozzarella fior di latte, champignons, copeaux de truffe noires", prix: 20, collection: pizza },
    { titre: "Metà metà", description: "Moitiée de pizza au choix, moitiée salade (Uniquement les midis de semaine)", prix: 13, collection: pizza },

    // Dolci
    { titre: "Brioche perdue au caramel au beurre salé", description: "Boule de glace vanille", prix: 8, collection: dolci },
    { titre: "Tiramisù", description: "Traditionnels maison", prix: 8, collection: dolci },
    { titre: "Angioletti napolitains", description: "Beignet de pâte à pizza frits à la sauce Nutella", prix: 10, collection: dolci },
    { titre: "Baba au Limoncello", description: "Chantilly", prix: 8, collection: dolci },
    { titre: "Caffè affogato", description: "Glace à la vanille noyée dans un café expresso", prix: 5, collection: dolci },
    { titre: "Coupe de fraise", description: "Chantilly", prix: 8, collection: dolci },
    { titre: "Caffè gourmand", description: "", prix: 9, collection: dolci },

    // Gelati
    { titre: "Caffè ou chocolat liégois", description: "", prix: 8, collection: gelati },
    { titre: "Dame blanche", description: "", prix: 8, collection: gelati },
    { titre: "Coupe Limoncello", description: "Sorbet citron arrosé de Limoncello", prix: 8, collection: gelati },
    { titre: "Boule de glace", description: "Vanille, chocolat, café, caramel, stracciatella, pistache, fraise, citron, cassis", prix: 3, collection: gelati },
  ];

  // Insérer les plats
  for (const platData of platsData) {
    await prisma.plat.create({
      data: {
        titre: platData.titre,
        description: platData.description,
        prix: platData.prix,
        imageUrl: null,
        imageAlt: null,
        collections: {
          connect: { id: platData.collection.id },
        },
      },
    });
  }

  console.log('Seed terminé avec succès !');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
