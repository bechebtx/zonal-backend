const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');

// Ver mis favoritos
router.get('/', verificarToken, async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT favoritos.*, 
      productos.nombre AS producto_nombre, productos.imagen AS producto_imagen, productos.precio,
      emprendimientos.nombre AS emprendimiento_nombre
      FROM favoritos
      LEFT JOIN productos ON favoritos.producto_id = productos.id
      LEFT JOIN emprendimientos ON favoritos.emprendimiento_id = emprendimientos.id
      WHERE favoritos.usuario_id = $1`,
      [req.usuario.id]
    );
    res.json(resultado.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener favoritos' });
  }
});

// Agregar producto a favoritos
router.post('/producto/:producto_id', verificarToken, async (req, res) => {
  try {
    const yaExiste = await pool.query(
      'SELECT * FROM favoritos WHERE usuario_id = $1 AND producto_id = $2',
      [req.usuario.id, req.params.producto_id]
    );
    if (yaExiste.rows.length > 0) {
      await pool.query('DELETE FROM favoritos WHERE usuario_id = $1 AND producto_id = $2', [req.usuario.id, req.params.producto_id]);
      return res.json({ mensaje: 'Eliminado de favoritos', accion: 'eliminado' });
    }
    await pool.query('INSERT INTO favoritos (usuario_id, producto_id) VALUES ($1, $2)', [req.usuario.id, req.params.producto_id]);
    res.json({ mensaje: 'Agregado a favoritos', accion: 'agregado' });
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar favoritos' });
  }
});

// Agregar emprendimiento a favoritos
router.post('/emprendimiento/:emprendimiento_id', verificarToken, async (req, res) => {
  try {
    const yaExiste = await pool.query(
      'SELECT * FROM favoritos WHERE usuario_id = $1 AND emprendimiento_id = $2',
      [req.usuario.id, req.params.emprendimiento_id]
    );
    if (yaExiste.rows.length > 0) {
      await pool.query('DELETE FROM favoritos WHERE usuario_id = $1 AND emprendimiento_id = $2', [req.usuario.id, req.params.emprendimiento_id]);
      return res.json({ mensaje: 'Eliminado de favoritos', accion: 'eliminado' });
    }
    await pool.query('INSERT INTO favoritos (usuario_id, emprendimiento_id) VALUES ($1, $2)', [req.usuario.id, req.params.emprendimiento_id]);
    res.json({ mensaje: 'Agregado a favoritos', accion: 'agregado' });
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar favoritos' });
  }
});

module.exports = router;