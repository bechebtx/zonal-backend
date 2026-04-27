const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');
const { upload } = require('../cloudinary');

router.get('/', async (req, res) => {
  try {
    const { provincia, localidad } = req.query;
    let query = `SELECT emprendimientos.*, 
      ARRAY_AGG(DISTINCT categorias_emprendimiento.categoria) AS categorias
      FROM emprendimientos
      LEFT JOIN categorias_emprendimiento ON emprendimientos.id = categorias_emprendimiento.emprendimiento_id
      WHERE 1=1`;
    const valores = [];
    if (provincia) { valores.push(provincia); query += ` AND LOWER(emprendimientos.provincia) = LOWER($${valores.length})`; }
    if (localidad) { valores.push(localidad); query += ` AND LOWER(emprendimientos.localidad) = LOWER($${valores.length})`; }
    query += ' GROUP BY emprendimientos.id ORDER BY emprendimientos.created_at DESC';
    const resultado = await pool.query(query, valores);
    res.json(resultado.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener emprendimientos' });
  }
});

router.get('/mio', verificarToken, async (req, res) => {
  try {
    const resultado = await pool.query('SELECT * FROM emprendimientos WHERE usuario_id = $1', [req.usuario.id]);
    if (resultado.rows.length === 0) return res.status(404).json({ error: 'No tenés emprendimiento' });
    res.json(resultado.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener tu emprendimiento' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT emprendimientos.*, ARRAY_AGG(DISTINCT categorias_emprendimiento.categoria) AS categorias
      FROM emprendimientos
      LEFT JOIN categorias_emprendimiento ON emprendimientos.id = categorias_emprendimiento.emprendimiento_id
      WHERE emprendimientos.id = $1
      GROUP BY emprendimientos.id`, [req.params.id]
    );
    if (resultado.rows.length === 0) return res.status(404).json({ error: 'Emprendimiento no encontrado' });
    res.json(resultado.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener el emprendimiento' });
  }
});

router.post('/', verificarToken, async (req, res) => {
  try {
    const { nombre, descripcion, provincia, localidad, whatsapp, instagram, pagina_web, categorias } = req.body;
    const resultado = await pool.query(
      'INSERT INTO emprendimientos (nombre, descripcion, provincia, localidad, whatsapp, instagram, pagina_web, usuario_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *',
      [nombre, descripcion, provincia, localidad, whatsapp, instagram, pagina_web, req.usuario.id]
    );
    const emprendimiento = resultado.rows[0];
    if (categorias && categorias.length > 0) {
      for (const cat of categorias) {
        await pool.query('INSERT INTO categorias_emprendimiento (emprendimiento_id, categoria) VALUES ($1, $2)', [emprendimiento.id, cat]);
      }
    }
    res.status(201).json(emprendimiento);
  } catch (error) {
    res.status(500).json({ error: 'Error al crear el emprendimiento' });
  }
});

router.delete('/:id', verificarToken, async (req, res) => {
  try {
    const emp = await pool.query('SELECT * FROM emprendimientos WHERE id = $1', [req.params.id]);
    if (emp.rows.length === 0) return res.status(404).json({ error: 'Emprendimiento no encontrado' });
    if (emp.rows[0].usuario_id !== req.usuario.id) return res.status(403).json({ error: 'No podés borrar este emprendimiento' });
    await pool.query('DELETE FROM emprendimientos WHERE id = $1', [req.params.id]);
    res.json({ mensaje: 'Emprendimiento eliminado' });
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar el emprendimiento' });
  }
});
router.put('/:id', verificarToken, upload.fields([{ name: 'foto_perfil', maxCount: 1 }, { name: 'foto_muro', maxCount: 1 }]), async (req, res) => {
  try {
    const emp = await pool.query('SELECT * FROM emprendimientos WHERE id = $1', [req.params.id]);
    if (emp.rows.length === 0) return res.status(404).json({ error: 'Emprendimiento no encontrado' });
    if (emp.rows[0].usuario_id !== req.usuario.id) return res.status(403).json({ error: 'No podés editar este emprendimiento' });
    const { nombre, descripcion, provincia, localidad, whatsapp, instagram, pagina_web, categorias } = req.body;
    const foto_perfil = req.files?.foto_perfil ? req.files.foto_perfil[0].path : emp.rows[0].foto_perfil;
    const foto_muro = req.files?.foto_muro ? req.files.foto_muro[0].path : emp.rows[0].foto_muro;
    const resultado = await pool.query(
      'UPDATE emprendimientos SET nombre = $1, descripcion = $2, provincia = $3, localidad = $4, whatsapp = $5, instagram = $6, pagina_web = $7, foto_perfil = $8, foto_muro = $9 WHERE id = $10 RETURNING *',
      [nombre, descripcion, provincia, localidad, whatsapp, instagram, pagina_web, foto_perfil, foto_muro, req.params.id]
    );
    if (categorias) {
      await pool.query('DELETE FROM categorias_emprendimiento WHERE emprendimiento_id = $1', [req.params.id]);
      const categoriasArray = typeof categorias === 'string' ? JSON.parse(categorias) : categorias;
      for (const cat of categoriasArray) {
        await pool.query('INSERT INTO categorias_emprendimiento (emprendimiento_id, categoria) VALUES ($1, $2)', [req.params.id, cat]);
      }
    }
    res.json(resultado.rows[0]);
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ error: 'Error al editar el emprendimiento' });
  }
});
module.exports = router;