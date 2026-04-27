const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verificarToken, verificarAdmin } = require('../middleware/auth');

// Ver eventos pendientes
router.get('/eventos/pendientes', verificarToken, verificarAdmin, async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT eventos.*, usuarios.username FROM eventos
      JOIN usuarios ON eventos.usuario_id = usuarios.id
      WHERE eventos.estado = 'pendiente'
      ORDER BY eventos.created_at ASC`
    );
    res.json(resultado.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener eventos pendientes' });
  }
});

// Aprobar evento
router.put('/eventos/:id/aprobar', verificarToken, verificarAdmin, async (req, res) => {
  try {
    const resultado = await pool.query(
      'UPDATE eventos SET estado = $1 WHERE id = $2 RETURNING *',
      ['aprobado', req.params.id]
    );
    if (resultado.rows.length === 0) return res.status(404).json({ error: 'Evento no encontrado' });
    await pool.query(
      'INSERT INTO notificaciones (usuario_id, mensaje) VALUES ($1, $2)',
      [resultado.rows[0].usuario_id, 'Tu evento fue aprobado y ya está publicado en Zonal']
    );
    res.json(resultado.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al aprobar el evento' });
  }
});

// Rechazar evento
router.put('/eventos/:id/rechazar', verificarToken, verificarAdmin, async (req, res) => {
  try {
    const resultado = await pool.query(
      'UPDATE eventos SET estado = $1 WHERE id = $2 RETURNING *',
      ['rechazado', req.params.id]
    );
    if (resultado.rows.length === 0) return res.status(404).json({ error: 'Evento no encontrado' });
    await pool.query(
      'INSERT INTO notificaciones (usuario_id, mensaje) VALUES ($1, $2)',
      [resultado.rows[0].usuario_id, 'Tu evento no fue aprobado. Podés contactarnos para más información']
    );
    res.json(resultado.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al rechazar el evento' });
  }
});

// Ver todos los usuarios
router.get('/usuarios', verificarToken, verificarAdmin, async (req, res) => {
  try {
    const resultado = await pool.query('SELECT id, username, email, tipo, created_at FROM usuarios ORDER BY created_at DESC');
    res.json(resultado.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener usuarios' });
  }
});

module.exports = router;