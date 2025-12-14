const express = require('express');
const { PrismaClient } = require('@prisma/client');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const basicAuth = require('express-basic-auth');
require('dotenv').config();

const prisma = new PrismaClient();
const app = express();
const PORT = process.env.PORT || 3000;

// Configuration de Nodemailer pour l'envoi d'emails
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  secure: process.env.SMTP_SECURE === 'true', // true pour 465, false pour les autres ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Configuration de multer pour gérer les uploads d'images
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ storage });

// Configuration de l'authentification basique
const adminAuth = basicAuth({
  users: {
    [process.env.ADMIN_USERNAME]: process.env.ADMIN_PASSWORD
  },
  challenge: true,
  realm: 'Administration Mia'
});

// Middleware pour protéger les routes d'administration
app.use((req, res, next) => {
  // Autoriser les requêtes CORS pour toutes les routes
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  // Autoriser les requêtes OPTIONS (préflight)
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  next();
});

// Routes publiques (sans authentification)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/contact', express.json());

// D'abord, définissons les routes spécifiques avant le middleware static
app.get('/dashboard', adminAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

// Route pour la gestion des plats (renommée pour éviter les conflits)
app.get('/plats-gestion', adminAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Route pour la modification de contenu
app.get('/contenu', adminAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'contenu.html'));
});

// Redirection par défaut - DOIT être avant le middleware static
app.get('/', adminAuth, (req, res) => {
  res.redirect(301, '/dashboard');
});

// Servir les fichiers statiques de l'interface web (protégés)
// Note: Ce middleware doit être placé APRÈS les routes spécifiques
app.use('/', adminAuth, express.static(path.join(__dirname, 'public')));

// Route pour vérifier le statut du serveur
app.get('/status', (req, res) => {
  res.json({ status: 'Serveur en cours d\'exécution', timestamp: new Date() });
});

// Routes pour les plats
app.get('/plats', async (req, res) => {
  try {
    const plats = await prisma.plat.findMany();
    res.json(plats);
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la récupération des plats' });
  }
});

app.post('/plats', upload.single('image'), async (req, res) => {
  try {
    const { titre, description, prix, imageAlt } = req.body;
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

    const plat = await prisma.plat.create({
      data: {
        titre,
        description,
        prix: parseFloat(prix),
        imageUrl,
        imageAlt
      }
    });
    res.status(201).json(plat);
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la création du plat' });
  }
});

app.get('/plats/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const plat = await prisma.plat.findUnique({
      where: { id: parseInt(id) }
    });
    if (!plat) {
      return res.status(404).json({ error: 'Plat non trouvé' });
    }
    res.json(plat);
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la récupération du plat' });
  }
});

app.put('/plats/:id', upload.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    const { titre, description, prix, imageAlt } = req.body;

    const data = { titre, description, prix: parseFloat(prix), imageAlt };

    if (req.file) {
      data.imageUrl = `/uploads/${req.file.filename}`;
    }

    const plat = await prisma.plat.update({
      where: { id: parseInt(id) },
      data
    });
    res.json(plat);
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la mise à jour du plat' });
  }
});

app.delete('/plats/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.plat.delete({
      where: { id: parseInt(id) }
    });
    res.status(204).end();
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la suppression du plat' });
  }
});

// Routes pour les collections
app.get('/collections', async (req, res) => {
  try {
    const collections = await prisma.collection.findMany({
      include: { plats: true }
    });
    res.json(collections);
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la récupération des collections' });
  }
});

app.post('/collections', async (req, res) => {
  try {
    const { nom, description } = req.body;
    const collection = await prisma.collection.create({
      data: { nom, description }
    });
    res.status(201).json(collection);
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la création de la collection' });
  }
});

app.get('/collections/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const collection = await prisma.collection.findUnique({
      where: { id: parseInt(id) },
      include: { plats: true }
    });
    if (!collection) {
      return res.status(404).json({ error: 'Collection non trouvée' });
    }
    res.json(collection);
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la récupération de la collection' });
  }
});

app.put('/collections/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { nom, description } = req.body;
    const collection = await prisma.collection.update({
      where: { id: parseInt(id) },
      data: { nom, description }
    });
    res.json(collection);
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la mise à jour de la collection' });
  }
});

app.delete('/collections/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.collection.delete({
      where: { id: parseInt(id) }
    });
    res.status(204).end();
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la suppression de la collection' });
  }
});

// Routes pour associer un plat à une collection
app.post('/collections/:collectionId/plats/:platId', async (req, res) => {
  try {
    const { collectionId, platId } = req.params;

    // Vérifier si le plat et la collection existent
    const plat = await prisma.plat.findUnique({
      where: { id: parseInt(platId) }
    });

    const collection = await prisma.collection.findUnique({
      where: { id: parseInt(collectionId) }
    });

    if (!plat || !collection) {
      return res.status(404).json({ error: 'Plat ou collection non trouvé' });
    }

    // Ajouter le plat à la collection
    await prisma.collection.update({
      where: { id: parseInt(collectionId) },
      data: {
        plats: {
          connect: { id: parseInt(platId) }
        }
      }
    });

    res.status(201).json({ message: 'Plat ajouté à la collection' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de l\'ajout du plat à la collection' });
  }
});

// Routes pour dissocier un plat d'une collection
app.delete('/collections/:collectionId/plats/:platId', async (req, res) => {
  try {
    const { collectionId, platId } = req.params;

    // Vérifier si le plat et la collection existent
    const plat = await prisma.plat.findUnique({
      where: { id: parseInt(platId) }
    });

    const collection = await prisma.collection.findUnique({
      where: { id: parseInt(collectionId) }
    });

    if (!plat || !collection) {
      return res.status(404).json({ error: 'Plat ou collection non trouvé' });
    }

    // Retirer le plat de la collection
    await prisma.collection.update({
      where: { id: parseInt(collectionId) },
      data: {
        plats: {
          disconnect: { id: parseInt(platId) }
        }
      }
    });

    res.status(204).end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de la suppression du plat de la collection' });
  }
});

// Route pour le tableau de bord (page d'accueil de l'admin)
app.get('/dashboard', adminAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

// Route par défaut redirige vers le tableau de bord
app.get('/', adminAuth, (req, res) => {
  res.redirect('/dashboard');
});

// Routes pour gérer le contenu du site
app.get('/contenu/:section', async (req, res) => {
  try {
    const { section } = req.params;
    const contenu = await prisma.contenuSite.findUnique({
      where: { section },
      include: {
        vignettes: true,
        images: true,
        horaires: true
      }
    });
    res.json(contenu);
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la récupération du contenu' });
  }
});

app.put('/contenu/:section', upload.fields([
  { name: 'imageFond', maxCount: 1 },
  { name: 'imagePizza', maxCount: 1 },
  { name: 'images', maxCount: 4 }
]), async (req, res) => {
  try {
    const { section } = req.params;
    const { titre, texte, motsCles, vignettes, horaires } = req.body;

    // Gérer les images uploadées
    const imageFond = req.files['imageFond'] ? `/uploads/${req.files['imageFond'][0].filename}` : null;
    const imagePizza = req.files['imagePizza'] ? `/uploads/${req.files['imagePizza'][0].filename}` : null;
    const images = req.files['images'] ? req.files['images'].map(file => `/uploads/${file.filename}`) : [];

    // Mettre à jour le contenu de la section
    const contenu = await prisma.contenuSite.update({
      where: { section },
      data: {
        titre,
        texte,
        motsCles,
        imageFond,
        imagePizza,
        vignettes: {
          deleteMany: {},
          create: vignettes ? JSON.parse(vignettes).map(v => ({ titre: v.titre, texte: v.texte })) : []
        },
        images: {
          deleteMany: {},
          create: images.map(url => ({ url }))
        },
        horaires: {
          deleteMany: {},
          create: horaires ? JSON.parse(horaires).map(h => ({ jour: h.jour, texte: h.texte })) : []
        }
      },
      include: {
        vignettes: true,
        images: true,
        horaires: true
      }
    });

    res.json(contenu);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de la mise à jour du contenu' });
  }
});

// Endpoint pour envoyer un email depuis le formulaire de contact
app.post('/contact', express.json(), async (req, res) => {
  try {
    const { email, name, texte } = req.body;

    // Validation des champs
    if (!email || !texte) {
      return res.status(400).json({ error: 'Email et texte sont requis' });
    }

    // Configuration de l'email
    const mailOptions = {
      from: `"Formulaire de contact" <${process.env.SMTP_FROM}>`,
      to: process.env.CONTACT_EMAIL, // Email de destination
      subject: `Nouveau message de contact de ${email}`,
      text: `
        Email: ${email}
        Nom: ${name || 'Non fourni'}  
        Message:
        ${texte}
      `,
      html: `
        <h3>Nouveau message de contact</h3>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Nom:</strong> ${name || 'Non fourni'}</p>
        <p><strong>Message:</strong></p>
        <p>${texte.replace(/\n/g, '<br>')}</p>
      `
    };

    // Envoi de l'email
    await transporter.sendMail(mailOptions);

    res.status(200).json({ success: true, message: 'Email envoyé avec succès' });
  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'email:', error);
    res.status(500).json({ error: 'Erreur lors de l\'envoi de l\'email' });
  }
});

// Démarrer le serveur
app.listen(PORT, () => {
  console.log(`Serveur démarré sur le port ${PORT}`);
  console.log(`Accède à http://localhost:${PORT} pour utiliser l'interface de gestion.`);
});
