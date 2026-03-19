import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import { pool } from './db.js';

const app = express();
app.use(cors());
app.use(express.json());

// Helper for hashing passwords
const hashMD5 = (text: string) => crypto.createHash('md5').update(text).digest('hex');

// --- AUTH ---
app.post('/api/login', async (req, res) => {
  const { cedula, clave } = req.body;
  if (!cedula || !clave) return res.status(400).json({ error: 'Cédula y clave son requeridas' });

  try {
    const claveHash = hashMD5(clave);
    const query = `
      SELECT u.id, u.cedula, u.nombres, u.apellidos, u.correo_electronico, 
             c.nombre as cargo, e.nombre as estatus
      FROM public.usuarios u
      JOIN public.cargos c ON u.cargo_id = c.id
      JOIN public.estatus e ON u.estatus_id = e.id
      WHERE u.cedula = $1 AND u.clave = $2 AND e.nombre = 'Activo'
    `;
    const result = await pool.query(query, [cedula, claveHash]);
    if (result.rows.length === 0) return res.status(401).json({ error: 'Credenciales inválidas o usuario inactivo' });
    res.json({ message: 'Bienvenido', usuario: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

app.post('/api/cambiar-clave', async (req, res) => {
  const { cedula, claveActual, claveNueva } = req.body;
  if (!cedula || !claveActual || !claveNueva) {
    return res.status(400).json({ error: 'Todos los campos son obligatorios' });
  }

  try {
    const claveActualHash = hashMD5(claveActual);
    const userCheck = await pool.query('SELECT id FROM public.usuarios WHERE cedula = $1 AND clave = $2', [cedula, claveActualHash]);
    
    if (userCheck.rows.length === 0) {
      return res.status(401).json({ error: 'La cédula o la clave actual son incorrectas' });
    }

    const nuevaClaveHash = hashMD5(claveNueva);
    await pool.query('UPDATE public.usuarios SET clave = $1, fecha_hora_actualizacion = NOW() WHERE id = $2', [nuevaClaveHash, userCheck.rows[0].id]);
    
    res.json({ message: 'Clave actualizada exitosamente' });
  } catch (error) {
    res.status(500).json({ error: 'Error al cambiar la clave' });
  }
});

// --- CARGOS ---
app.get('/api/cargos', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM public.cargos ORDER BY nombre ASC');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener cargos' });
  }
});

app.post('/api/cargos', async (req, res) => {
  const { nombre, descripcion } = req.body;
  try {
    const result = await pool.query('INSERT INTO public.cargos (nombre, descripcion) VALUES ($1, $2) RETURNING *', [nombre, descripcion]);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al crear cargo' });
  }
});

app.put('/api/cargos/:id', async (req, res) => {
  const { id } = req.params;
  const { nombre, descripcion } = req.body;
  try {
    const result = await pool.query('UPDATE public.cargos SET nombre = $1, descripcion = $2, fecha_hora_actualizacion = NOW() WHERE id = $3 RETURNING *', [nombre, descripcion, id]);
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar cargo' });
  }
});

app.delete('/api/cargos/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM public.cargos WHERE id = $1', [id]);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar cargo' });
  }
});

// --- ESTATUS ---
app.get('/api/estatus', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM public.estatus ORDER BY nombre ASC');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener estatus' });
  }
});

app.post('/api/estatus', async (req, res) => {
  const { nombre, descripcion } = req.body;
  try {
    const result = await pool.query('INSERT INTO public.estatus (nombre, descripcion) VALUES ($1, $2) RETURNING *', [nombre, descripcion]);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al crear estatus' });
  }
});

app.put('/api/estatus/:id', async (req, res) => {
  const { id } = req.params;
  const { nombre, descripcion } = req.body;
  try {
    const result = await pool.query('UPDATE public.estatus SET nombre = $1, descripcion = $2, fecha_hora_actualizacion = NOW() WHERE id = $3 RETURNING *', [nombre, descripcion, id]);
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar estatus' });
  }
});

app.delete('/api/estatus/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM public.estatus WHERE id = $1', [id]);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar estatus' });
  }
});

// --- AREAS ---
app.get('/api/areas', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM public.areas_de_incidencias ORDER BY nombre ASC');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener áreas' });
  }
});

app.post('/api/areas', async (req, res) => {
  const { nombre, descripcion } = req.body;
  try {
    const result = await pool.query('INSERT INTO public.areas_de_incidencias (nombre, descripcion) VALUES ($1, $2) RETURNING *', [nombre, descripcion]);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al crear área' });
  }
});

app.put('/api/areas/:id', async (req, res) => {
  const { id } = req.params;
  const { nombre, descripcion } = req.body;
  try {
    const result = await pool.query('UPDATE public.areas_de_incidencias SET nombre = $1, descripcion = $2, fecha_hora_actualizacion = NOW() WHERE id = $3 RETURNING *', [nombre, descripcion, id]);
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar área' });
  }
});

app.delete('/api/areas/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM public.areas_de_incidencias WHERE id = $1', [id]);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar área' });
  }
});

// --- TIPOS DE INCIDENCIAS ---
app.get('/api/tipos-incidencias', async (req, res) => {
  const { area_id } = req.query;
  try {
    let query = 'SELECT t.*, a.nombre as nombre_area FROM public.tipos_de_incidencias t JOIN public.areas_de_incidencias a ON t.area_id = a.id';
    const params = [];
    if (area_id) {
      query += ' WHERE t.area_id = $1';
      params.push(area_id);
    }
    query += ' ORDER BY t.nombre ASC';
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener tipos de incidencias' });
  }
});

app.post('/api/tipos-incidencias', async (req, res) => {
  const { area_id, nombre, descripcion } = req.body;
  try {
    const result = await pool.query('INSERT INTO public.tipos_de_incidencias (area_id, nombre, descripcion) VALUES ($1, $2, $3) RETURNING *', [area_id, nombre, descripcion]);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al crear tipo de incidencia' });
  }
});

app.put('/api/tipos-incidencias/:id', async (req, res) => {
  const { id } = req.params;
  const { area_id, nombre, descripcion } = req.body;
  try {
    const result = await pool.query('UPDATE public.tipos_de_incidencias SET area_id = $1, nombre = $2, descripcion = $3, fecha_hora_actualizacion = NOW() WHERE id = $4 RETURNING *', [area_id, nombre, descripcion, id]);
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar tipo de incidencia' });
  }
});

app.delete('/api/tipos-incidencias/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM public.tipos_de_incidencias WHERE id = $1', [id]);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar tipo de incidencia' });
  }
});

// --- USUARIOS ---
app.get('/api/usuarios', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT u.id, u.cedula, u.nombres, u.apellidos, u.correo_electronico, u.telefono, u.cargo_id, u.estatus_id,
             c.nombre as cargo, e.nombre as estatus
      FROM public.usuarios u
      JOIN public.cargos c ON u.cargo_id = c.id
      JOIN public.estatus e ON u.estatus_id = e.id
      ORDER BY u.apellidos, u.nombres ASC
    `);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener usuarios' });
  }
});

app.post('/api/usuarios', async (req, res) => {
  const { cedula, nombres, apellidos, correo_electronico, telefono, clave, cargo_id, estatus_id } = req.body;
  try {
    const claveHash = hashMD5(clave);
    const result = await pool.query(`
      INSERT INTO public.usuarios (cedula, nombres, apellidos, correo_electronico, telefono, clave, cargo_id, estatus_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, cedula, nombres, apellidos, correo_electronico, telefono, cargo_id, estatus_id
    `, [cedula, nombres, apellidos, correo_electronico, telefono, claveHash, cargo_id, estatus_id]);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al crear usuario' });
  }
});

app.put('/api/usuarios/:id', async (req, res) => {
  const { id } = req.params;
  const { cedula, nombres, apellidos, correo_electronico, telefono, clave, cargo_id, estatus_id } = req.body;
  try {
    let query = `
      UPDATE public.usuarios 
      SET cedula = $1, nombres = $2, apellidos = $3, correo_electronico = $4, telefono = $5, cargo_id = $6, estatus_id = $7, fecha_hora_actualizacion = NOW()
    `;
    const params: any[] = [cedula, nombres, apellidos, correo_electronico, telefono, cargo_id, estatus_id];
    
    if (clave) {
      query += `, clave = $${params.length + 1}`;
      params.push(hashMD5(clave));
    }
    
    query += ` WHERE id = $${params.length + 1} RETURNING id, cedula, nombres, apellidos, correo_electronico, telefono, cargo_id, estatus_id`;
    params.push(id);
    
    const result = await pool.query(query, params);
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar usuario' });
  }
});

app.delete('/api/usuarios/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM public.usuarios WHERE id = $1', [id]);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar usuario' });
  }
});

// --- INCIDENCIAS ---
app.get('/api/incidencias', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT i.*, t.nombre as tipo, a.nombre as area, u.nombres || ' ' || u.apellidos as usuario
      FROM public.incidencias i
      JOIN public.tipos_de_incidencias t ON i.tipo_id = t.id
      JOIN public.areas_de_incidencias a ON t.area_id = a.id
      JOIN public.usuarios u ON i.usuario_id = u.id
      ORDER BY i.fecha_hora_creacion DESC
    `);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener incidencias' });
  }
});

app.post('/api/incidencias', async (req, res) => {
  const { tipo_id, usuario_id, observacion } = req.body;
  try {
    const result = await pool.query('INSERT INTO public.incidencias (tipo_id, usuario_id, observacion) VALUES ($1, $2, $3) RETURNING *', [tipo_id, usuario_id, observacion]);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al crear incidencia' });
  }
});

app.put('/api/incidencias/:id', async (req, res) => {
  const { id } = req.params;
  const { tipo_id, usuario_id, observacion } = req.body;
  try {
    const result = await pool.query('UPDATE public.incidencias SET tipo_id = $1, usuario_id = $2, observacion = $3, fecha_hora_actualizacion = NOW() WHERE id = $4 RETURNING *', [tipo_id, usuario_id, observacion, id]);
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar incidencia' });
  }
});

app.delete('/api/incidencias/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM public.incidencias WHERE id = $1', [id]);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar incidencia' });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`🚀 API de Incidencias lista en http://localhost:${PORT}`);
});
