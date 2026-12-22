import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';

const comerciosRouter = (await import('../modules/comercios/comercios.routes.js')).default;

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/comercios', comerciosRouter);
  return app;
}

describe('Comercios - consultas públicas', () => {
  it('GET / lista comercios aprobados con estado abierto/cerrado', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'c-abierto', nombreNegocio: 'Aprobado 1', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'aprobado',
      horarios: 'Lun-Dom 0 - 24',
    });
    await repo.create('Comercios', {
      id: 'c-inactivo', nombreNegocio: 'Inactivo', nombrePropietario: 'P',
      telefono: '301', activo: 'false', estado: 'aprobado',
    });
    await repo.create('Comercios', {
      id: 'c-pendiente', nombreNegocio: 'Pendiente', nombrePropietario: 'P',
      telefono: '302', activo: 'true', estado: 'pendiente',
    });

    const res = await request(app).get('/api/comercios');
    expect(res.status).toBe(200);
    const nombres = res.body.map(c => c.nombreNegocio);
    expect(nombres).toContain('Aprobado 1');
    expect(nombres).toContain('Inactivo');
    expect(nombres).not.toContain('Pendiente');

    const abierto = res.body.find(c => c.id === 'c-abierto');
    const inactivo = res.body.find(c => c.id === 'c-inactivo');
    expect(abierto.abierto).toBe('true');
    expect(inactivo.abierto).toBe('false');
  });

  it('GET / no expone datos privados del comercio', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'c-datos-privados', nombreNegocio: 'Privado', nombrePropietario: 'Dueño Real',
      telefono: '3001234567', email: 'dueno@example.com', direccion: 'Calle 1',
      activo: 'true', estado: 'aprobado', horarios: 'Lun-Dom 0 - 24',
      allowedIps: '["192.168.1.1"]', comision: '12',
    });

    const res = await request(app).get('/api/comercios');
    expect(res.status).toBe(200);
    const comercio = res.body.find(c => c.id === 'c-datos-privados');
    expect(comercio).toBeTruthy();
    expect(comercio.nombreNegocio).toBe('Privado');
    expect(comercio.direccion).toBe('Calle 1');
    expect(comercio.email).toBeUndefined();
    expect(comercio.telefono).toBeUndefined();
    expect(comercio.nombrePropietario).toBeUndefined();
    expect(comercio.allowedIps).toBeUndefined();
    expect(comercio.comision).toBeUndefined();
  });

  it('GET /:id no expone datos privados del comercio', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'c-detalle-privado', nombreNegocio: 'Detalle', nombrePropietario: 'Dueño',
      telefono: '3007654321', email: 'detalle@example.com', direccion: 'Calle 2',
      activo: 'true', estado: 'aprobado', horarios: 'Lun-Dom 0 - 24',
      allowedIps: '["10.0.0.1"]', comision: '8',
    });

    const res = await request(app).get('/api/comercios/c-detalle-privado');
    expect(res.status).toBe(200);
    expect(res.body.nombreNegocio).toBe('Detalle');
    expect(res.body.direccion).toBe('Calle 2');
    expect(res.body.email).toBeUndefined();
    expect(res.body.telefono).toBeUndefined();
    expect(res.body.nombrePropietario).toBeUndefined();
    expect(res.body.allowedIps).toBeUndefined();
    expect(res.body.comision).toBeUndefined();
  });

  it('GET /:id devuelve 404 si no existe', async () => {
    const app = buildApp();
    const res = await request(app).get('/api/comercios/no-existe');
    expect(res.status).toBe(404);
  });

  it('POST / solicita registro y queda en estado pendiente', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/comercios').send({
      nombreNegocio: 'Nuevo Local',
      nombrePropietario: 'Ana',
      telefono: '3101112222',
      direccion: 'Calle 5',
      productos: [1, 2, 3, 4].map(i => ({
        nombre: `Producto ${i}`,
        descripcion: `Descripción ${i}`,
        precio: 3000 * i,
      })),
    });

    expect(res.status).toBe(201);
    expect(res.body.estado).toBe('pendiente');
    expect(res.body.activo).toBe('true');
  });

  it('POST / rechaza si faltan campos obligatorios', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/comercios').send({ nombreNegocio: 'Solo nombre' });
    expect(res.status).toBe(400);
  });
});

describe('Comercios - admin', () => {
  it('bloquea POST /admin sin token (401)', async () => {
    const app = buildApp();
    const res = await request(app).post('/api/comercios/admin').send({
      nombreNegocio: 'X', nombrePropietario: 'Y', telefono: '300',
    });
    expect(res.status).toBe(401);
  });

  it('bloquea POST /admin con token de cliente (403)', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/api/comercios/admin')
      .set('Authorization', `Bearer ${global.generateTestToken({ rol: 'cliente' })}`)
      .send({ nombreNegocio: 'X', nombrePropietario: 'Y', telefono: '300' });
    expect(res.status).toBe(403);
  });

  it('admin crea comercio y usuario vinculado', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/api/comercios/admin')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`)
      .send({
        nombreNegocio: 'Admin Local',
        nombrePropietario: 'Carlos',
        telefono: '3009998888',
        email: 'comercio@test.com',
        password: 'clave123',
        direccion: 'Calle 5',
      });

    expect(res.status).toBe(201);
    expect(res.body.estado).toBe('aprobado');

    const repo = (await import('../repositories/index.js')).default;
    const users = await repo.findWhere('Usuarios', 'comercioId', res.body.id);
    const user = users.find(u => u.rol === 'comercio');
    expect(user).toBeTruthy();
    expect(user.email).toBe('comercio@test.com');
  });

  it('admin aprueba y rechaza comercios', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'pend-1', nombreNegocio: 'Pend 1', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'pendiente',
    });

    const aprobar = await request(app)
      .put('/api/comercios/pend-1/aprobar')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`);
    expect(aprobar.status).toBe(200);

    const rechazar = await request(app)
      .put('/api/comercios/pend-1/rechazar')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`);
    expect(rechazar.status).toBe(200);
    expect(rechazar.body.message).toBe('Comercio rechazado');
  });
});

describe('Comercios - toggle activo', () => {
  it('bloquea toggle sin token (401)', async () => {
    const app = buildApp();
    const res = await request(app).put('/api/comercios/c-1/toggle-activo');
    expect(res.status).toBe(401);
  });

  it('permite a admin desactivar y reactivar', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'c-toggle', nombreNegocio: 'Toggle', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'aprobado',
    });

    const off = await request(app)
      .put('/api/comercios/c-toggle/toggle-activo')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`);
    expect(off.status).toBe(200);
    expect(off.body.activo).toBe('false');

    const on = await request(app)
      .put('/api/comercios/c-toggle/toggle-activo')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`);
    expect(on.status).toBe(200);
    expect(on.body.activo).toBe('true');
  });
});

describe('Comercios - retirar negocio', () => {
  const csrf = 'dGVzdC1yZXRpcmFy';
  const csrfHeaders = { Cookie: `csrf_token=${csrf}`, 'x-csrf-token': csrf };

  it('permite al comercio retirar su negocio y desactiva su cuenta', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'c-retiro-propio', nombreNegocio: 'Retiro Propio', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'aprobado', horarios: 'Lun-Dom 0 - 24',
    });
    await repo.create('Usuarios', {
      id: 'u-retiro-propio', nombre: 'Dueño', email: 'retiro@test.com',
      rol: 'comercio', comercioId: 'c-retiro-propio', activo: 'true', refreshToken: 'rt-activo',
    });

    const token = global.generateTestToken({ id: 'u-retiro-propio', rol: 'comercio', comercioId: 'c-retiro-propio' });
    const res = await request(app)
      .put('/api/comercios/c-retiro-propio/retirar')
      .set('Authorization', `Bearer ${token}`)
      .set(csrfHeaders);

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('retirado');

    const comercio = await repo.findById('Comercios', 'c-retiro-propio');
    expect(comercio.estado).toBe('retirado');
    expect(comercio.activo).toBe('false');

    const user = await repo.findById('Usuarios', 'u-retiro-propio');
    expect(user.activo).toBe('false');
    expect(user.refreshToken).toBe('');

    const lista = await request(app).get('/api/comercios');
    expect(lista.body.some(c => c.id === 'c-retiro-propio')).toBe(false);

    const detalle = await request(app).get('/api/comercios/c-retiro-propio');
    expect(detalle.status).toBe(404);
  });

  it('impide a un comercio retirar el negocio de otro', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'c-retiro-ajeno', nombreNegocio: 'Ajeno', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'aprobado',
    });

    const token = global.generateTestToken({ rol: 'comercio', comercioId: 'c-propio-otro' });
    const res = await request(app)
      .put('/api/comercios/c-retiro-ajeno/retirar')
      .set('Authorization', `Bearer ${token}`)
      .set(csrfHeaders);

    expect(res.status).toBe(403);
    const comercio = await repo.findById('Comercios', 'c-retiro-ajeno');
    expect(comercio.estado).toBe('aprobado');
    expect(comercio.activo).toBe('true');
  });

  it('admin puede restaurar un comercio retirado y reactiva su cuenta', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'c-retiro-restaurar', nombreNegocio: 'Restaurar', nombrePropietario: 'P',
      telefono: '300', activo: 'false', estado: 'retirado',
    });
    await repo.create('Usuarios', {
      id: 'u-retiro-restaurar', nombre: 'Dueño', email: 'restaurar@test.com',
      rol: 'comercio', comercioId: 'c-retiro-restaurar', activo: 'false', refreshToken: '',
    });

    const res = await request(app)
      .put('/api/comercios/c-retiro-restaurar/aprobar')
      .set('Authorization', `Bearer ${global.generateAdminToken()}`);

    expect(res.status).toBe(200);
    const comercio = await repo.findById('Comercios', 'c-retiro-restaurar');
    expect(comercio.estado).toBe('aprobado');
    expect(comercio.activo).toBe('true');
    const user = await repo.findById('Usuarios', 'u-retiro-restaurar');
    expect(user.activo).toBe('true');
  });
});

describe('Comercios - ownership de mutaciones', () => {
  it('impide a un comercio togglear otro comercio', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'c-toggle-ajeno', nombreNegocio: 'Ajeno', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'aprobado',
    });

    const token = global.generateTestToken({ rol: 'comercio', comercioId: 'c-propio-toggle' });
    const res = await request(app)
      .put('/api/comercios/c-toggle-ajeno/toggle-activo')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    const actualizado = await repo.findById('Comercios', 'c-toggle-ajeno');
    expect(actualizado.activo).toBe('true');
  });

  it('permite a un comercio togglear su propio comercio', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'c-toggle-propio', nombreNegocio: 'Propio', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'aprobado',
    });

    const token = global.generateTestToken({ rol: 'comercio', comercioId: 'c-toggle-propio' });
    const res = await request(app)
      .put('/api/comercios/c-toggle-propio/toggle-activo')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.activo).toBe('false');
  });

  it('impide a un comercio eliminar el logo de otro', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'c-logo-ajeno', nombreNegocio: 'Ajeno', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'aprobado', logo: 'https://example.com/logo.png',
    });

    const token = global.generateTestToken({ rol: 'comercio', comercioId: 'c-logo-propio' });
    const csrf = 'dGVzdC1jc3Jm';
    const res = await request(app)
      .delete('/api/comercios/c-logo-ajeno/logo')
      .set('Authorization', `Bearer ${token}`)
      .set('Cookie', `csrf_token=${csrf}`)
      .set('x-csrf-token', csrf);

    expect(res.status).toBe(403);
    const actualizado = await repo.findById('Comercios', 'c-logo-ajeno');
    expect(actualizado.logo).toBe('https://example.com/logo.png');
  });

  it('impide testear la whitelist de otro comercio y parsea la propia', async () => {
    const app = buildApp();
    const repo = (await import('../repositories/index.js')).default;
    await repo.create('Comercios', {
      id: 'c-ip-ajeno', nombreNegocio: 'Ajeno', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'aprobado', allowedIps: '[]',
    });
    await repo.create('Comercios', {
      id: 'c-ip-propio', nombreNegocio: 'Propio', nombrePropietario: 'P',
      telefono: '300', activo: 'true', estado: 'aprobado',
      allowedIps: JSON.stringify(['192.168.1.0/24']),
    });

    const token = global.generateTestToken({ rol: 'comercio', comercioId: 'c-ip-propio' });
    const cross = await request(app)
      .post('/api/comercios/c-ip-ajeno/ip-whitelist/test')
      .set('Authorization', `Bearer ${token}`)
      .send({ ip: '192.168.1.10' });
    expect(cross.status).toBe(403);

    const propio = await request(app)
      .post('/api/comercios/c-ip-propio/ip-whitelist/test')
      .set('Authorization', `Bearer ${token}`)
      .send({ ip: '192.168.1.10' });
    expect(propio.status).toBe(200);
    expect(propio.body.allowedIps).toEqual(['192.168.1.0/24']);
    expect(propio.body.isAllowed).toBe(true);
  });
});