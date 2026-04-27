const express = require('express');
const router = express.Router();
const pool = require('../db');
const { verificarToken } = require('../middleware/auth');
const { upload } = require('../cloudinary');

router.get('/feed', async (req, res) => {
  try {
    const pagina = parseInt(req.query.pagina) || 1
    const limite = 20
    const offset = (pagina - 1) * limite

    const resultado = await pool.query(
      `SELECT productos.*, emprendimientos.nombre AS emprendimiento_nombre,
      emprendimientos.provincia, emprendimientos.localidad,
      ARRAY_AGG(DISTINCT tags.nombre) AS tags
      FROM productos
      JOIN emprendimientos ON productos.emprendimiento_id = emprendimientos.id
      LEFT JOIN producto_tags ON productos.id = producto_tags.producto_id
      LEFT JOIN tags ON producto_tags.tag_id = tags.id
      WHERE productos.disponible = TRUE
      GROUP BY productos.id, emprendimientos.nombre, emprendimientos.provincia, emprendimientos.localidad
      ORDER BY productos.created_at DESC
      LIMIT $1 OFFSET $2`,
      [limite, offset]
    );

    const total = await pool.query('SELECT COUNT(*) FROM productos WHERE disponible = TRUE')
    const hayMas = offset + limite < parseInt(total.rows[0].count)

    res.json({ productos: resultado.rows, hayMas, pagina })
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener el feed' });
  }
});

router.get('/emprendimiento/:emprendimiento_id', async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT productos.*, ARRAY_AGG(DISTINCT tags.nombre) AS tags
      FROM productos
      LEFT JOIN producto_tags ON productos.id = producto_tags.producto_id
      LEFT JOIN tags ON producto_tags.tag_id = tags.id
      WHERE productos.emprendimiento_id = $1
      GROUP BY productos.id
      ORDER BY productos.created_at DESC`,
      [req.params.emprendimiento_id]
    );
    res.json(resultado.rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener los productos' });
  }
});

router.post('/', verificarToken, upload.single('imagen'), async (req, res) => {
  try {
    const { nombre, descripcion, precio, emprendimiento_id, tags, talles } = req.body;
    const imagen = req.file ? req.file.path : null;
    const emp = await pool.query(
      'SELECT * FROM emprendimientos WHERE id = $1 AND usuario_id = $2',
      [emprendimiento_id, req.usuario.id]
    );
    if (emp.rows.length === 0) return res.status(403).json({ error: 'No podés agregar productos a este emprendimiento' });
    const resultado = await pool.query(
      'INSERT INTO productos (nombre, descripcion, precio, imagen, emprendimiento_id, talles) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [nombre, descripcion, precio, imagen, emprendimiento_id, talles || null]
    );
    const producto = resultado.rows[0];
    if (tags) {
      const tagsArray = typeof tags === 'string' ? tags.split(',') : tags;
      for (const tagNombre of tagsArray) {
        const tag = await pool.query(
          'INSERT INTO tags (nombre) VALUES ($1) ON CONFLICT (nombre) DO UPDATE SET nombre = EXCLUDED.nombre RETURNING id',
          [tagNombre.trim().toLowerCase()]
        );
        await pool.query('INSERT INTO producto_tags (producto_id, tag_id) VALUES ($1, $2)', [producto.id, tag.rows[0].id]);
      }
    }
    res.status(201).json(producto);
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ error: 'Error al crear el producto' });
  }
});

router.put('/:id', verificarToken, async (req, res) => {
  try {
    const { nombre, descripcion, precio, talles, disponible } = req.body;
    const producto = await pool.query(
      `SELECT productos.*, emprendimientos.usuario_id FROM productos
      JOIN emprendimientos ON productos.emprendimiento_id = emprendimientos.id
      WHERE productos.id = $1`, [req.params.id]
    );
    if (producto.rows.length === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    if (producto.rows[0].usuario_id !== req.usuario.id) return res.status(403).json({ error: 'No podés editar este producto' });
    const resultado = await pool.query(
      'UPDATE productos SET nombre = $1, descripcion = $2, precio = $3, talles = $4, disponible = $5 WHERE id = $6 RETURNING *',
      [nombre, descripcion, precio, talles, disponible, req.params.id]
    );
    res.json(resultado.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al editar el producto' });
  }
});

router.delete('/:id', verificarToken, async (req, res) => {
  try {
    const producto = await pool.query(
      'SELECT productos.*, emprendimientos.usuario_id FROM productos JOIN emprendimientos ON productos.emprendimiento_id = emprendimientos.id WHERE productos.id = $1',
      [req.params.id]
    );
    if (producto.rows.length === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    if (producto.rows[0].usuario_id !== req.usuario.id) return res.status(403).json({ error: 'No podés borrar este producto' });
    await pool.query('DELETE FROM productos WHERE id = $1', [req.params.id]);
    res.json({ mensaje: 'Producto eliminado' });
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar el producto' });
  }
});

module.exports = router;