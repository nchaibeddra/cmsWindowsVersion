// Script pour mettre à jour les chemins des ressources dans les fichiers HTML
const fs = require('fs');
const path = require('path');

// Dossier contenant les fichiers HTML
const publicDir = path.join(__dirname, 'src', 'public');

// Fonction pour mettre à jour un fichier HTML
function updateHtmlFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Remplacer les chemins absolus par des chemins relatifs
  content = content.replace(/\/static\/styles\.css/g, 'styles.css');
  content = content.replace(/\/static\/script\.js/g, 'script.js');

  fs.writeFileSync(filePath, content);
  console.log(`Fichier mis à jour: ${filePath}`);
}

// Mettre à jour tous les fichiers HTML
const htmlFiles = ['index.html', 'dashboard.html', 'contenu.html'];

htmlFiles.forEach(file => {
  const filePath = path.join(publicDir, file);
  if (fs.existsSync(filePath)) {
    updateHtmlFile(filePath);
  } else {
    console.log(`Fichier non trouvé: ${filePath}`);
  }
});

console.log('Mise à jour des chemins terminée.');
