import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';

const cuponesRouter = (await import('../modules/cupones/cupones.routes.js')).default;

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/cupones', cuponesRouter);
  return app;
}

describe('Cupones - consultas protegidas', () => {
  it('bloquea listar cupones sin token (401)', async () => {
    const app = buildApp();
    const res = await request(app).get('/api/cupones');
    expect(res.status).toBe(401);
  });

  it('bloquea ver un cupón sin token (401)', async () => {
    const app = buildApp();
    const res = await request(app).get('/api/cupones/cu-1');
    expect(res.status).toBe(401);
  });

  it('GET / lista solo cupones activos para admin', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Cupones', { id: 'cu-1', codigo: 'HOLA10', activo: 'true' });
    await repo.create('Cupones', { id: 'cu-2', codigo: 'FUERA', activo: 'false' });

    const res = await request(app)
      .get('/api/cupones')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`);
    expect(res.status).toBe(200);
    const codigos = res.body.map(c => c.codigo);
    expect(codigos).toContain('HOLA10');
    expect(codigos).not.toContain('FUERA');
  });
});

const tokenCliente = (id = 'u-1') => `Bearer ${global.generateTestToken({ id, rol: 'cliente' })}`;

describe('Cupones - validación', () => {
  it('valida un cupón de porcentaje con compra válida', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Cupones', {
      id: 'cu-descuento', codigo: 'DESC10', tipo: 'porcentaje', valor: '10',
      compraMinima: '0', activo: 'true', usosActuales: '0',
    });

    const res = await request(app)
      .post('/api/cupones/validar')
      .set('Authorization', tokenCliente('u-1'))
      .send({ codigo: 'DESC10', totalCarrito: 100000, usuarioId: 'u-1' });
    expect(res.status).toBe(200);
    expect(res.body.valido).toBe(true);
    expect(res.body.descuento).toBe(10000);
  });

  it('no encuentra un cupón inexistente (404)', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/api/cupones/validar')
      .set('Authorization', tokenCliente('u-1'))
      .send({ codigo: 'NOEXISTE', totalCarrito: 100, usuarioId: 'u-1' });
    expect(res.status).toBe(404);
  });

  it('exige autenticación para validar (401)', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/cupones/validar').send({ codigo: 'X', totalCarrito: 100 });
    expect(res.status).toBe(401);
  });

  it('rechaza cupón agotado (400)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Cupones', {
      id: 'cu-agotado', codigo: 'AGOT', tipo: 'valor_fijo', valor: '5000',
      limiteUsos: '3', usosActuales: '3', activo: 'true', compraMinima: '0',
    });

    const res = await request(app)
      .post('/api/cupones/validar')
      .set('Authorization', tokenCliente('u-1'))
      .send({ codigo: 'AGOT', totalCarrito: 100000, usuarioId: 'u-1' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Cupón agotado');
  });

  it('rechaza cupón exclusivo de otro usuario (400)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Cupones', {
      id: 'cu-excl', codigo: 'EXCL', tipo: 'valor_fijo', valor: '2000',
      exclusivoUsuario: 'usuario-A', activo: 'true', compraMinima: '0',
    });

    const res = await request(app)
      .post('/api/cupones/validar')
      .set('Authorization', tokenCliente('usuario-B'))
      .send({ codigo: 'EXCL', totalCarrito: 50000, usuarioId: 'usuario-B' });
    expect(res.status).toBe(400);
  });

  it('ignora el usuarioId del body y usa el del token (anti-spoofing)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Cupones', {
      id: 'cu-excl-spoof', codigo: 'EXCLSPOOF', tipo: 'valor_fijo', valor: '2000',
      exclusivoUsuario: 'usuario-A', activo: 'true', compraMinima: '0',
    });

    const res = await request(app)
      .post('/api/cupones/validar')
      .set('Authorization', tokenCliente('usuario-B'))
      .send({ codigo: 'EXCLSPOOF', totalCarrito: 50000, usuarioId: 'usuario-A' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Cupón exclusivo para otro usuario');
  });

  it('rechaza cupón solo para nuevos si el cliente ya tiene pedidos (400)', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Cupones', {
      id: 'cu-nuevo', codigo: 'NUEVO', tipo: 'valor_fijo', valor: '2000',
      soloNuevos: 'true', activo: 'true', compraMinima: '0',
    });
    await repo.create('Pedidos', { id: 'pd-previo', clienteId: 'u-1', comercioId: 'com-1' });

    const res = await request(app)
      .post('/api/cupones/validar')
      .set('Authorization', tokenCliente('u-1'))
      .send({ codigo: 'NUEVO', totalCarrito: 50000 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Cupón válido solo para nuevos clientes');
  });
});

describe('Cupones - admin', () => {
  it('bloquea crear sin token (401)', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/cupones/').send({ codigo: 'X', tipo: 'valor_fijo', valor: '1000' });
    expect(res.status).toBe(401);
  });

  it('admin crea cupón con código en mayúsculas', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/api/cupones/')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`)
      .send({ codigo: 'bienvenido', tipo: 'valor_fijo', valor: '5000' });

    expect(res.status).toBe(201);
    expect(res.body.codigo).toBe('BIENVENIDO');
    expect(res.body.activo).toBe('true');
  });
});