import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'crypto';

const comerciosRouter = (await import('../modules/comercios/comercios.routes.js')).default;

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/comercios', comerciosRouter);
  return app;
}

const csrf = 'dGVzdC1jc3Jm';

function conCsrf(req) {
  return req.set('Cookie', `csrf_token=${csrf}`).set('x-csrf-token', csrf);
}

describe('Menu import - preview sin SSRF', () => {
  it('rechaza URLs internas o no permitidas', async () => {
    const app = buildApp();
    const token = global.generateAdminToken();

    const interna = await request(app)
      .get('/api/comercios/menu/preview')
      .set('Authorization', `Bearer ${token}`)
      .query({ tempUrls: 'http://169.254.169.254/latest/meta-data' });
    expect(interna.status).toBe(400);

    const externa = await request(app)
      .get('/api/comercios/menu/preview')
      .set('Authorization', `Bearer ${token}`)
      .query({ tempUrls: 'https://evil.example/menus/temp/carta.jpg' });
    expect(externa.status).toBe(400);
  });

  it('rechaza URLs de Cloudinary fuera de la carpeta temporal de menús', async () => {
    const app = buildApp();
    const res = await request(app)
      .get('/api/comercios/menu/preview')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`)
      .query({ tempUrls: 'https://res.cloudinary.com/demo/image/upload/v1/otra/carta.jpg' });
    expect(res.status).toBe(400);
  });

  it('limita la cantidad de URLs de preview', async () => {
    const app = buildApp();
    const urls = Array.from({ length: 6 }, (_, i) => `https://res.cloudinary.com/demo/image/upload/v1/menus/temp/carta-${i}.jpg`);
    const res = await request(app)
      .get('/api/comercios/menu/preview')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`)
      .query({ tempUrls: urls });
    expect(res.status).toBe(400);
  });
});

describe('Menu import - ownership al confirmar', () => {
  it('rechaza confirmar productos de otro comercio', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const comercioId = randomUUID();
    await repo.create('Comercios', {
      id: comercioId, nombreNegocio: 'Menú Ajeno', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'aprobado',
    });

    const res = await conCsrf(
      request(app)
        .post('/api/comercios/menu/confirm')
        .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'comercio', comercioId: 'otro-comercio' })}`)
        .send({ comercioId, productos: [] })
    );

    expect(res.status).toBe(403);
  });

  it('permite confirmar al comercio dueño', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    const comercioId = randomUUID();
    const categoriaId = randomUUID();
    await repo.create('Comercios', {
      id: comercioId, nombreNegocio: 'Menú Propio', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'aprobado',
    });

    const res = await conCsrf(
      request(app)
        .post('/api/comercios/menu/confirm')
        .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'comercio', comercioId })}`)
        .send({
          comercioId,
          productos: [{
            nombre: 'Producto Importado',
            categoriaId,
            precio: 12000,
            disponible: 'true',
          }],
        })
    );

    expect(res.status).toBe(201);
    expect(res.body.importados).toBe(1);
  });
});
