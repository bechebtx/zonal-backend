const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');
const { upload } = require('../cloudinary');

// Ver eventos aprobados ordenados por fecha
router.get('/', async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT eventos.*, usuarios.username FROM eventos
      JOIN usuarios ON eventos.usuario_id = usuarios.id
      WHERE eventos.estado = 'aprobado'
      ORDER BY eventos.fecha ASC`
    );
    res.json(resultado.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener eventos' });
  }
});

// Enviar solicitud de evento
router.post('/', verificarToken, upload.single('imagen'), async (req, res) => {
  try {
    const { titulo, descripcion, fecha, provincia, localidad, latitud, longitud } = req.body;
    const imagen = req.file ? req.file.path : null;
    const resultado = await pool.query(
      'INSERT INTO eventos (titulo, descripcion, fecha, provincia, localidad, latitud, longitud, imagen, usuario_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *',
      [titulo, descripcion, fecha, provincia, localidad, latitud || null, longitud || null, imagen, req.usuario.id]
    );
    await pool.query(
      'INSERT INTO notificaciones (usuario_id, mensaje) VALUES ($1, $2)',
      [req.usuario.id, 'Tu evento fue enviado y está pendiente de aprobación']
    );
    res.status(201).json(resultado.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al crear el evento' });
  }
});

module.exports = router;