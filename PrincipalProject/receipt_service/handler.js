const AWS = require('aws-sdk');
const PDFDocument = require('pdfkit');

const s3 = new AWS.S3({ region: process.env.AWS_REGION || 'us-east-2' });

module.exports.generate = async (event) => {
  try {
    const body = typeof event.body === 'string' ? JSON.parse(event.body) : (event.body || {});
    const {
      group_id,  // string
      user = {}, // { id, name, email }
      purchase = {}, // { request_id, status, amount, currency, created_at }
      property = {} // { id, name, location, url }
    } = body;

    if (!purchase?.request_id) {
      return { statusCode: 400, body: JSON.stringify({ error: 'request_id is required' }) };
    }

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks = [];
    doc.on('data', (d) => chunks.push(d));

    // --- PDF contenido mínimo exigido ---
    doc.fontSize(18).text(`Boleta - Grupo ${group_id}`, { align: 'center' }).moveDown();
    doc.fontSize(12).text(`N° de compra: ${purchase.request_id}`);
    doc.text(`Fecha: ${new Date(purchase.created_at || Date.now()).toLocaleString('es-CL')}`);
    doc.text(`Estado: ${purchase.status}`);
    doc.moveDown();
    doc.text(`Usuario: ${user.name || '-'} (${user.email || '-'})`);
    doc.text(`UserID: ${user.id || '-'}`);
    doc.moveDown();
    doc.text(`Propiedad: ${property.name || '-'} (ID ${property.id ?? '-'})`);
    doc.text(`Ubicación: ${property.location || '-'}`);
    if (property.url) doc.text(`URL: ${property.url}`);
    doc.moveDown();
    doc.text(`Monto: ${purchase.amount} ${purchase.currency || 'CLP'}`);
    doc.moveDown();
    doc.text('Gracias por su compra.', { align: 'center' });

    doc.end();
    await new Promise((res) => doc.on('end', res));
    const pdfBuffer = Buffer.concat(chunks);

    const Key = `receipts/${purchase.request_id}.pdf`;
    const Bucket = process.env.RECEIPTS_BUCKET;

    await s3
      .putObject({
        Bucket,
        Key,
        Body: pdfBuffer,
        ContentType: 'application/pdf'
      })
      .promise();

    // URL pública del archivo en S3
    const receipt_url = `https://${Bucket}.s3.${process.env.AWS_REGION || 'us-east-2'}.amazonaws.com/${Key}`;

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ receipt_url })
    };
  } catch (e) {
    console.error(e);
    return { statusCode: 500, body: JSON.stringify({ error: 'failed_to_generate' }) };
  }
};
