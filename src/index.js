const express = require('express');
const { PrismaClient } = require('@prisma/client');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const basicAuth = require('express-basic-auth');
const nodemailer = require('nodemailer');
require('dotenv').config();
const emailService = require('./emailService');
const prisma = new PrismaClient();
const app = express();
const PORT = process.env.PORT || 3000;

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

app.use(cors());
app.use(express.json());

// Configuration de Nodemailer pour l'envoi d'emails
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Configuration de l'authentification basique
const adminAuth = basicAuth({
  users: {
    [process.env.ADMIN_USERNAME]: process.env.ADMIN_PASSWORD
  },
  challenge: true,
  realm: 'Administration Mia'
});

// Middleware pour gérer les CORS
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  next();
});

// Servir les fichiers statiques publics
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Servir les fichiers statiques (CSS, JS, images) pour toutes les pages
app.use(express.static(path.join(__dirname, 'public')));

// Routes publiques (sans authentification)

// Routes pour les collections (publiques)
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

// Route pour les plats (publique)
app.get('/plats', async (req, res) => {
  try {
    const plats = await prisma.plat.findMany();
    res.json(plats);
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la récupération des plats' });
  }
});

// Routes de contenu publiques
const publicContentSections = ['accueil', 'contact', 'horaires', 'vignettes', 'a_propos'];
publicContentSections.forEach(section => {
  app.get(`/contenu/${section}`, async (req, res) => {
    try {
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
});

// Endpoint pour envoyer un email depuis le formulaire de contact
app.post('/contact', express.json(), async (req, res) => {
  try {
    const { email, name,  texte } = req.body;

    if (!email || !texte) {
      return res.status(400).json({ error: 'Email et texte sont requis' });
    }

    const mailOptions = {
      id: Date.now(),
      replyTo: email,
      from: `"Formulaire de contact" <${process.env.SMTP_FROM}>`,
      to: process.env.CONTACT_EMAIL,
      subject: `Message de ${name}`,
      text: `
        ${texte}
      `,
      html: `
      <div>
        <div class="message">${texte.replace(/\n/g, '<br>')}</div>
      </div>
      `
    };

    await transporter.sendMail(mailOptions);
    res.status(200).json({ success: true, message: 'Email envoyé avec succès' });
  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'email:', error);
    res.status(500).json({ error: 'Erreur lors de l\'envoi de l\'email' });
  }
});

// Routes protégées (nécessitent une authentification)
const protectedRoutes = express.Router();
protectedRoutes.use(adminAuth);

// Routes d'administration protégées
protectedRoutes.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

protectedRoutes.get('/plats-gestion', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

protectedRoutes.get('/contenu', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'contenu.html'));
});

protectedRoutes.get('/reservations', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'reservations.html'));
});

// Routes API protégées
protectedRoutes.use('/plats', require('./routes/plats'));

// Endpoint pour récupérer les emails de réservation
protectedRoutes.get('/emails/reservations', async (req, res) => {
  try {
    console.log('Tentative de récupération des emails...');
    const emails = await emailService.getEmailsFrom(process.env.RESERVATION_EMAIL || 'resa@mia-restaurant.fr', 100);
    console.log(`Nombre d'emails récupérés: ${emails.length}`);
    res.json(emails);
  } catch (error) {
    console.error('Erreur détaillée lors de la récupération des emails:', error);
    res.status(500).json({
      error: 'Erreur lors de la récupération des emails',
      details: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});
protectedRoutes.post('/emails/reply', async (req, res) => {
  try {
      const { to, subject, message, originalUid } = req.body;

      if (!to || !message) {
          return res.status(400).json({ error: 'Destinataire et message sont requis' });
      }

      // Utiliser votre service d'email pour envoyer la réponse
      const emailService = require('./emailService');
      await emailService.sendReply(to, subject, message);

      // Optionnel: Marquer l'email original comme répondu
      if (originalUid) {
          await emailService.markAsReplied(originalUid);
      }

      res.status(200).json({ success: true });
  } catch (error) {
      console.error('Erreur lors de l\'envoi de la réponse:', error);
      res.status(500).json({
          error: 'Erreur lors de l\'envoi de la réponse',
          details: error.message
      });
  }
});

protectedRoutes.delete('/emails/:uid', async (req, res) => {
  try {
    const uid = Number(req.params.uid);

    if (!uid) {
      return res.status(400).json({ error: 'UID requis' });
    }

    await emailService.deleteEmailByUid(uid);

    res.json({ success: true });
  } catch (error) {
    console.error('Erreur suppression:', error);
    res.status(500).json({
      error: 'Erreur lors de la suppression',
      details: error.message
    });
  }
});


// Route pour mettre à jour le contenu
protectedRoutes.put('/contenu/:section', upload.fields([
  { name: 'imageFond', maxCount: 1 },
  { name: 'imagePizza', maxCount: 1 },
  { name: 'images', maxCount: 4 }
]), async (req, res) => {
  try {
    const { section } = req.params;
    const { titre, texte, motsCles, vignettes, horaires } = req.body;

    const imageFond = req.files['imageFond'] ? `/uploads/${req.files['imageFond'][0].filename}` : null;
    const imagePizza = req.files['imagePizza'] ? `/uploads/${req.files['imagePizza'][0].filename}` : null;
    const images = req.files['images'] ? req.files['images'].map(file => `/uploads/${file.filename}`) : [];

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

// Utiliser les routes protégées
app.use('/admin', protectedRoutes);

// Supprimer cette ligne car les fichiers statiques sont déjà servis ci-dessus
// app.use('/admin', adminAuth, express.static(path.join(__dirname, 'public')));

// Route pour vérifier le statut du serveur
app.get('/status', (req, res) => {
  res.json({ status: 'Serveur en cours d\'exécution', timestamp: new Date() });
});

// Redirection par défaut vers le tableau de bord protégé
app.get('/', (req, res) => {
  res.redirect('/admin/dashboard');
});

// Démarrer le serveur
app.listen(PORT, () => {
  console.log(`Serveur démarré sur le port ${PORT}`);
  console.log(`Accède à http://localhost:${PORT}/admin pour utiliser l'interface de gestion.`);
  console.log(`Les routes publiques sont accessibles directement.`);
});
