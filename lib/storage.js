// Service Storage simplifié
async function downloadFile(fileName) {
    console.log(`Download file: ${fileName}`);
    return Buffer.from('fake-image-data');
}

async function uploadFile(buffer, fileName) {
    console.log(`Upload file: ${fileName}`);
    return `https://storage.example.com/${fileName}`;
}

module.exports = {
    downloadFile,
    uploadFile
};
