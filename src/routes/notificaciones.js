const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');

router.get('/', verificarToken, async (req, res) => {
  try {
    const resultado = await pool.query(
      'SELECT * FROM notificaciones WHERE usuario_id = $1 ORDER BY created_at DESC',
      [req.usuario.id]
    );
    res.json(resultado.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener notificaciones' });
  }
});

router.put('/leer', verificarToken, async (req, res) => {
  try {
    await pool.query(
      'UPDATE notificaciones SET leida = TRUE WHERE usuario_id = $1',
      [req.usuario.id]
    );
    res.json({ mensaje: 'Notificaciones marcadas como leídas' });
  } catch (error) {
    res.status(500).json({ error: 'Error al marcar notificaciones' });
  }
});

module.exports = router;