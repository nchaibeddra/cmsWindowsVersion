const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const prisma = new PrismaClient();

// Configuration de multer
const uploadDir = path.join(__dirname, '../uploads');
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

// Routes pour les plats
router.get('/', async (req, res) => {
  try {
    const plats = await prisma.plat.findMany();
    res.json(plats);
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la récupération des plats' });
  }
});

router.post('/', upload.single('image'), async (req, res) => {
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

router.get('/:id', async (req, res) => {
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

router.put('/:id', upload.single('image'), async (req, res) => {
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

router.delete('/:id', async (req, res) => {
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

module.exports = router;
