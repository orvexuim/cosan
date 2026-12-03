import express from 'express';
import request from 'supertest';
import { upload } from '../../src/middlewares/upload.js';
import errorHandler from '../../src/middlewares/errorHandler.js';

const app = express();
app.post('/upload', upload.single('file'), (req, res) => res.json({ ok: true, name: req.file?.originalname }));
app.use(errorHandler);

describe('File upload validation', () => {
  it('accepts an image upload', async () => {
    const res = await request(app)
      .post('/upload')
      .attach('file', Buffer.from('fake-image-bytes'), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
  });

  it('rejects a non-image upload (400)', async () => {
    const res = await request(app)
      .post('/upload')
      .attach('file', Buffer.from('plain text'), { filename: 'a.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
  });
});
