const http = require('http');
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: 'smtp.zoho.com.cn',
  port: 465,
  secure: true,
  auth: {
    user: process.env.SMTP_USER || 'admin@peaksonic.studio',
    pass: process.env.SMTP_PASS
  }
});

const server = http.createServer((req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.method !== 'POST' || req.url !== '/api/contact') {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
    return;
  }

  let body = '';
  req.on('data', chunk => body += chunk);
  req.on('end', async () => {
    try {
      const data = JSON.parse(body);
      const { name, email, message } = data;

      if (!email || !message) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Missing required fields' }));
        return;
      }

      const mailOptions = {
        from: 'Peak Sonic Studio <admin@peaksonic.studio>',
        to: 'admin@peaksonic.studio',
        replyTo: email,
        subject: `[Peak Sonic] New inquiry from ${name || 'Anonymous'}`,
        html: `
          <h2>New Contact Form Submission</h2>
          <table style="border-collapse:collapse;width:100%;max-width:600px">
            <tr><td style="padding:8px;background:#f5f5f5;font-weight:bold">Name</td><td style="padding:8px">${name || 'Not provided'}</td></tr>
            <tr><td style="padding:8px;background:#f5f5f5;font-weight:bold">Email</td><td style="padding:8px">${email}</td></tr>
            <tr><td style="padding:8px;background:#f5f5f5;font-weight:bold">Message</td><td style="padding:8px">${message}</td></tr>
          </table>
          <hr>
          <p style="color:#888;font-size:12px">Sent via Peak Sonic Studio contact form</p>
        `
      };

      await transporter.sendMail(mailOptions);

      console.log(`Email sent - from: ${email}, name: ${name}`);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    } catch (err) {
      console.error('Error:', err.message);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
  });
});

const PORT = 3001;
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Mail API server running on port ${PORT}`);
});
