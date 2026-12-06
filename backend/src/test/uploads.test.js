import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';
import sharp from 'sharp';

const uploadsRouter = (await import('../modules/uploads/uploads.routes.js')).default;

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/uploads', uploadsRouter);
  return app;
}

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D]);
const PNG_VALIDO = await sharp({
  create: { width: 1, height: 1, channels: 3, background: { r: 0, g: 0, b: 0 } },
}).png().toBuffer();

describe('Uploads - control de acceso y validación', () => {
  it('bloquea sin token (401)', async () => {
    const res = await request(buildApp()).post('/api/uploads/').attach('imagen', PNG_BYTES, 'foto.png');
    expect(res.status).toBe(401);
  });

  it('bloquea con rol cliente (403)', async () => {
    const res = await request(buildApp())
      .post('/api/uploads/')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente' })}`)
      .attach('imagen', PNG_BYTES, 'foto.png');
    expect(res.status).toBe(403);
  });

  it('rechaza 400 sin imagen', async () => {
    const res = await request(buildApp())
      .post('/api/uploads/')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`);
    expect(res.status).toBe(400);
  });

  it('rechaza archivo cuyo contenido no coincide con el MIME', async () => {
    const res = await request(buildApp())
      .post('/api/uploads/')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`)
      .attach('imagen', Buffer.from('<script>alert(1)</script>'), { filename: 'foto.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
  });
});

describe('Uploads - base64', () => {
  it('rechaza data URLs que no son imágenes', async () => {
    const res = await request(buildApp())
      .post('/api/uploads/base64')
      .send({ file: `data:text/html;base64,${Buffer.from('<h1>x</h1>').toString('base64')}` });
    expect(res.status).toBe(400);
  });

  it('rechaza imágenes con contenido que no coincide con su tipo', async () => {
    const res = await request(buildApp())
      .post('/api/uploads/base64')
      .send({ file: `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}` });
    expect(res.status).toBe(400);
  });

  it('acepta una imagen válida y la sube', async () => {
    const res = await request(buildApp())
      .post('/api/uploads/base64')
      .send({ file: `data:image/png;base64,${PNG_VALIDO.toString('base64')}` });
    expect(res.status).toBe(200);
    expect(res.body.url).toMatch(/^\/uploads\//);
    expect(res.body.publicId).toMatch(/^local\//);
  });
});