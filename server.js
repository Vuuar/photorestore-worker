const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware de base
app.use(cors());
app.use(express.json({ limit: '10mb' }));

console.log('🚀 PhotoRestore Worker v1.0.0 - DEBUG MODE');
console.log('📊 Environment:', process.env.NODE_ENV);
console.log('🔑 Worker API Key configuré:', !!process.env.WORKER_API_KEY);

// Health check endpoint
app.get('/health', (req, res) => {
  console.log('❤️ Health check appelé');
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'PhotoRestore Worker',
    version: '1.0.0 DEBUG',
    env: process.env.NODE_ENV || 'development'
  });
});

// VERSION DEBUG TEMPORAIRE - Process endpoint
app.post('/process', (req, res) => {
  console.log('📥 ===== PROCESS ENDPOINT APPELÉ =====');
  console.log('📄 Body reçu:', JSON.stringify(req.body, null, 2));
  console.log('🔑 Headers:', JSON.stringify(req.headers, null, 2));
  console.log('⏰ Timestamp:', new Date().toISOString());
  
  // RÉPONSE IMMÉDIATE pour tester la connexion
  const response = {
    status: 'debug-success',
    message: 'Endpoint fonctionne parfaitement !',
    receivedData: req.body,
    timestamp: new Date().toISOString(),
    serverInfo: {
      nodeVersion: process.version,
      platform: process.platform,
      uptime: process.uptime()
    }
  };
  
  console.log('📤 Envoi réponse:', JSON.stringify(response, null, 2));
  res.json(response);
  console.log('✅ Réponse envoyée avec succès');
});

// Stats endpoint simple
app.get('/stats', (req, res) => {
  console.log('📊 Stats endpoint appelé');
  res.json({
    status: 'debug-mode',
    uptime: Math.floor(process.uptime()),
    memory: process.memoryUsage(),
    timestamp: new Date().toISOString()
  });
});

// Gestion des erreurs
app.use((error, req, res, next) => {
  console.error('❌ Erreur serveur:', error);
  res.status(500).json({
    error: 'Internal server error',
    message: error.message,
    timestamp: new Date().toISOString()
  });
});

// Démarrage du serveur
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 PhotoRestore Worker DEBUG démarré sur le port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Health: http://localhost:${PORT}/health`);
  console.log('🐛 Mode DEBUG activé - logs détaillés');
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('🛑 Arrêt gracieux du serveur...');
  process.exit(0);
});

module.exports = app;
