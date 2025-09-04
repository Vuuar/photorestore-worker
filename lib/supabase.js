// Service Supabase simplifié
async function updateOrderStatus(orderId, status, progress = null, message = null) {
    console.log(`Update order ${orderId}: ${status} ${progress}%`);
    return { success: true };
}

async function getOrder(orderId) {
    console.log(`Get order ${orderId}`);
    return { id: orderId, status: 'pending' };
}

module.exports = {
    updateOrderStatus,
    getOrder
};
