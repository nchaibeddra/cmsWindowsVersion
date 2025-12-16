// emailService.js - Service pour lire les emails via IMAP
const { ImapFlow } = require('imapflow');
const simpleParser = require('mailparser').simpleParser;
require('dotenv').config();

class EmailService {
  constructor() {
    this.imapConfig = {
      host: process.env.IMAP_HOST,
      port: parseInt(process.env.IMAP_PORT),
      secure: process.env.IMAP_TLS === 'true',
      auth: {
        user: process.env.IMAP_USER,
        pass: process.env.IMAP_PASS
      },
      logger: false // Désactive les logs détaillés
    };
  }

  /**
   * Récupère les derniers emails d'un expéditeur spécifique
   * @param {string} fromEmail - Adresse email de l'expéditeur à filtrer
   * @param {number} limit - Nombre maximum d'emails à récupérer
   * @returns {Promise<Array>} - Liste des emails
   */
  async getEmailsFrom(fromEmail, limit = 100) {
    const client = new ImapFlow(this.imapConfig);
    const emails = [];

    try {
      await client.connect();

      // Ouvrir la boîte de réception
      const lock = await client.getMailboxLock('INBOX');

      try {
        // Rechercher les emails de l'expéditeur spécifié
        for await (const message of client.fetch(
          { from: fromEmail },
          { envelope: true, source: true, uid: true },
          { limit: limit, reverse: true } // reverse: true pour avoir les plus récents d'abord
        )) {
          const email = {
            uid: message.uid,
            
            from: message.envelope.replyTo[0].address,
            subject: message.envelope.subject,
            date: message.envelope.date,
            text: '',
            html: ''
          };
          // Parser le contenu de l'email
          const parsed = await this.parseEmail(message.source);
          email.text = parsed.text;
          email.html = parsed.html;

          emails.push(email);
        }
      } finally {
        lock.release();
      }

      await client.logout();
      return emails;
    } catch (error) {
      console.error('Erreur IMAP:', error);
      throw error;
    }
  }

  /**
   * Parse le contenu d'un email
   * @param {Buffer} source - Source de l'email
   * @returns {Promise<Object>} - Objet avec text et html
   */
  async parseEmail(source) {
    try {
      // Convertir le Buffer en stream si nécessaire
      if (source instanceof Buffer) {
        const { Readable } = require('stream');
        source = Readable.from(source);
      }

      const parsed = await simpleParser(source);
      return {
        text: parsed.text || '',
        html: parsed.html || ''
      };
    } catch (error) {
      console.error('Erreur lors du parsing de l\'email:', error);
      return {
        text: 'Impossible de parser le contenu de cet email',
        html: '<p>Impossible de parser le contenu de cet email</p>'
      };
    }
  }


  /**
   * Envoie une réponse à un email
   * @param {string} to - Adresse email du destinataire
   * @param {string} subject - Sujet de l'email
   * @param {string} message - Contenu du message
   */
  async sendReply(to, subject, message) {
    const nodemailer = require('nodemailer');

    // Configuration du transporteur SMTP (utilisez les mêmes paramètres que pour l'envoi)
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    // Options de l'email
    const mailOptions = {
      from: `"Mia Restaurant" <${process.env.SMTP_USER}>`,
      to: to,
      subject: subject,
      text: message,
      html: `<p>${message.replace(/\n/g, '</p><p>')}</p>`
    };

    // Envoyer l'email
    await transporter.sendMail(mailOptions);
  }

  /**
  * Marque un email comme répondu (optionnel)
  * @param {string} uid - UID de l'email original
  */
  async markAsReplied(uid) {
    const client = new ImapFlow(this.imapConfig);

    try {
      await client.connect();
      const lock = await client.getMailboxLock('INBOX');

      try {
        // Ajouter le flag \Answered
        await client.messageFlagsAdd(uid, ['\\Answered']);
      } finally {
        lock.release();
      }
    } catch (error) {
      console.error('Erreur lors du marquage comme répondu:', error);
      throw error;
    } finally {
      try {
        await client.logout();
      } catch (e) {
        console.error('Erreur lors de la déconnexion IMAP:', e);
      }
    }
  }


  /**
   * Supprime un email spécifique du serveur IMAP
   * @param {string} from - Adresse email de l'expéditeur
   * @param {Date} date - Date de l'email
   * @returns {Promise<{success: boolean, message?: string}>} - Résultat de la suppression
   */

  async deleteEmailByUid(uid) {
    const client = new ImapFlow(this.imapConfig);

    try {
      await client.connect();

      // Ouvrir INBOX explicitement en écriture
      await client.mailboxOpen('INBOX', { readOnly: false });

      // Vérifier / créer la corbeille
      const targetMailbox = 'INBOX.Trash';
      await client.mailboxCreate(targetMailbox).catch(() => { });

      console.log(`MOVE UID ${uid} -> ${targetMailbox}`);

      // MOVE réel et fiable
      await client.messageMove(Number(uid), targetMailbox, { uid: true });

      return { success: true };
    } catch (error) {
      console.error('Erreur IMAP MOVE:', error);
      throw error;
    } finally {
      await client.logout();
    }
  }





}

module.exports = new EmailService();
