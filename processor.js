const axios = require('axios');
const { createClient } = require('@supabase/supabase-js');
const sharp = require('sharp');

// Configuration Supabase
const supabase = process.env.SUPABASE_URL ? createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
) : null;

/**
 * Processeur principal avec API REST Gemini
 */
async function processPhoto(job) {
    const { photoId, serviceType, options = {}, webhookUrl, userId } = job.data;
    
    console.log(`🎨 Début traitement photo ${photoId} (${serviceType})`);
    
    try {
        // 1. Mise à jour du statut initial
        job.progress(10);
        await updateOrderStatus(photoId, 'processing', 10, 'Démarrage du traitement...');
        
        // 2. Création d'une image de test pour la démo
        const imageData = await createTestImage();
        
        job.progress(30);
        await updateOrderStatus(photoId, 'processing', 30, 'Préparation de l\'image...');
        
        // 3. Optimisation de l'image
        let processedImageBuffer = imageData;
        
        try {
            const metadata = await sharp(imageData).metadata();
            console.log(`📏 Image: ${metadata.width}x${metadata.height}`);
            
            // Redimensionner si nécessaire
            if (metadata.width > 1024 || metadata.height > 1024) {
                processedImageBuffer = await sharp(imageData)
                    .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
                    .jpeg({ quality: 85 })
                    .toBuffer();
                console.log('📐 Image redimensionnée');
            }
        } catch (error) {
            console.warn('⚠️ Utilisation image directe');
        }
        
        job.progress(50);
        await updateOrderStatus(photoId, 'processing', 50, 'Traitement IA en cours...');
        
        // 4. Génération du prompt
        const prompt = generatePrompt(serviceType, options);
        console.log(`💭 Prompt: ${prompt.substring(0, 100)}...`);
        
        // 5. Appel à l'API Gemini REST
        const startTime = Date.now();
        
        const requestData = {
            contents: [{
                parts: [
                    { text: prompt },
                    {
                        inline_data: {
                            mime_type: 'image/jpeg',
                            data: processedImageBuffer.toString('base64')
                        }
                    }
                ]
            }]
        };
        
        console.log('🤖 Appel API Gemini...');
        
        const response = await axios.post(
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent',
            requestData,
            {
                headers: {
                    'Content-Type': 'application/json',
                    'x-goog-api-key': process.env.GEMINI_API_KEY
                },
                timeout: 120000
            }
        );
        
        const processingTime = Date.now() - startTime;
        console.log(`⚡ Gemini répondu en ${processingTime}ms`);
        
        job.progress(80);
        await updateOrderStatus(photoId, 'processing', 80, 'Récupération du résultat...');
        
        // 6. Extraction de l'image résultante
        const resultPart = response.data?.candidates?.[0]?.content?.parts?.find(part => part.inline_data);
        
        if (!resultPart) {
            throw new Error('Aucune image générée par Gemini');
        }
        
        const resultBuffer = Buffer.from(resultPart.inline_data.data, 'base64');
        console.log(`🖼️ Image générée: ${Math.round(resultBuffer.length / 1024)}KB`);
        
        // 7. Simulation sauvegarde
        const resultUrl = `https://storage.googleapis.com/photorestore-demo/processed/${photoId}.jpg`;
        
        job.progress(95);
        await updateOrderStatus(photoId, 'processing', 95, 'Finalisation...');
        
        // 8. Finalisation
        await finalizeOrder(photoId, resultUrl, processingTime);
        
        // 9. Webhook notification
        if (webhookUrl) {
            await sendWebhookNotification(webhookUrl, {
                photoId,
                status: 'completed',
                resultUrl,
                processingTime,
                cost: 0.039
            });
        }
        
        job.progress(100);
        console.log(`✅ Photo ${photoId} traitée avec succès !`);
        
        return {
            photoId,
            status: 'completed',
            resultUrl,
            processingTime,
            cost: 0.039
        };
        
    } catch (error) {
        console.error(`❌ Erreur traitement ${photoId}:`, error.message);
        
        let errorMessage = error.message;
        
        if (error.response) {
            console.error('Status:', error.response.status);
            if (error.response.status === 403) {
                errorMessage = 'Clé API invalide ou quota dépassé';
            } else if (error.response.status === 429) {
                errorMessage = 'Trop de requêtes, réessayez plus tard';
            }
        }
        
        await updateOrderStatus(photoId, 'failed', 0, `Erreur: ${errorMessage}`);
        
        if (webhookUrl) {
            await sendWebhookNotification(webhookUrl, {
                photoId,
                status: 'failed',
                error: errorMessage
            });
        }
        
        throw new Error(errorMessage);
    }
}

/**
 * Génère les prompts selon le service
 */
function generatePrompt(serviceType, options) {
    const prompts = {
        'restore': 'Restore this old damaged photograph professionally. Remove all scratches, stains, tears, dust spots, and age-related damage. Enhance clarity, sharpness, and overall image quality while preserving the original character. Keep colors natural and realistic.',
        
        'colorize': 'Add natural, historically accurate colors to this black and white photograph. Use realistic skin tones, natural hair colors, and period-appropriate colors. Ensure the colorization looks authentic and maintains original lighting and shadows.',
        
        'restore_colorize': 'First restore this damaged photograph by removing scratches, stains and damage, then add natural historically accurate colors. Enhance clarity while maintaining authenticity. Create a museum-quality restoration.',
        
        'premium': 'Perform professional-grade photo restoration and enhancement. Remove all damage, significantly enhance resolution and clarity. If black and white, add natural colors. Apply advanced noise reduction and sharpening. Create museum-quality results while preserving character.'
    };
    
    let prompt = prompts[serviceType] || prompts['restore'];
    
    if (options.customInstructions && options.customInstructions.trim()) {
        prompt += ` Additional instructions: ${options.customInstructions.trim()}`;
    }
    
    return prompt;
}

/**
 * Crée une image de test simple
 */
async function createTestImage() {
    const testImage = await sharp({
        create: {
            width: 600,
            height: 400,
            channels: 3,
            background: { r: 220, g: 200, b: 180 }
        }
    })
    .composite([
        {
            input: Buffer.from(`<svg width="600" height="400">
                <rect width="600" height="400" fill="#dcc8b4"/>
                <text x="300" y="200" text-anchor="middle" font-size="24" fill="#8b4513">Test Photo Restoration</text>
                <text x="300" y="240" text-anchor="middle" font-size="16" fill="#654321">Simulate old damaged photo</text>
                <line x1="100" y1="0" x2="120" y2="400" stroke="#654321" stroke-width="2"/>
                <line x1="450" y1="0" x2="470" y2="400" stroke="#654321" stroke-width="1"/>
                <circle cx="150" cy="100" r="20" fill="#8b7355" opacity="0.6"/>
                <circle cx="480" cy="320" r="15" fill="#8b7355" opacity="0.4"/>
            </svg>`),
            top: 0,
            left: 0
        }
    ])
    .jpeg()
    .toBuffer();
    
    console.log('📷 Image de test générée');
    return testImage;
}

/**
 * Met à jour le statut d'une commande
 */
async function updateOrderStatus(photoId, status, progress, message) {
    console.log(`📊 ${photoId}: ${status} ${progress}% - ${message}`);
    
    if (!supabase) return;
    
    try {
        const updateData = {
            status: status,
            progress_percentage: progress,
            progress_message: message
        };
        
        if (status === 'processing') {
            updateData.processing_started_at = new Date().toISOString();
        }

        await supabase.from('orders').update(updateData).eq('id', photoId);
    } catch (error) {
        console.error('⚠️ Erreur update status:', error.message);
    }
}

/**
 * Finalise la commande
 */
async function finalizeOrder(photoId, resultUrl, processingTime) {
    console.log(`✅ Finalisation: ${photoId} -> ${resultUrl}`);
    
    if (!supabase) return;
    
    try {
        await supabase
            .from('orders')
            .update({
                status: 'completed',
                processed_photo_url: resultUrl,
                progress_percentage: 100,
                progress_message: 'Terminé !',
                processing_time_ms: processingTime,
                gemini_api_cost: 0.039,
                completed_at: new Date().toISOString()
            })
            .eq('id', photoId);
    } catch (error) {
        console.error('⚠️ Erreur finalisation:', error.message);
    }
}

/**
 * Envoie notification webhook
 */
async function sendWebhookNotification(webhookUrl, data) {
    try {
        await axios.post(webhookUrl, data, {
            headers: { 'Content-Type': 'application/json' },
            timeout: 10000
        });
        console.log('🔔 Webhook envoyé');
    } catch (error) {
        console.error('⚠️ Webhook failed:', error.message);
    }
}

module.exports = processPhoto;