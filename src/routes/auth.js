const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { upload } = require('../cloudinary');
require('dotenv').config();

router.post('/registro/cliente', async (req, res) => {
  try {
    const { username, email, password, latitud, longitud } = req.body;
    const usuarioExiste = await pool.query('SELECT * FROM usuarios WHERE email = $1', [email]);
    if (usuarioExiste.rows.length > 0) {
      return res.status(400).json({ error: 'El email ya está registrado' });
    }
    const passwordEncriptada = await bcrypt.hash(password, 10);
    const resultado = await pool.query(
      'INSERT INTO usuarios (username, email, password, tipo, latitud, longitud) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, username, email, tipo',
      [username, email, passwordEncriptada, 'cliente', latitud || null, longitud || null]
    );
    res.status(201).json(resultado.rows[0]);
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ error: 'Error al registrar usuario' });
  }
});

router.post('/registro/emprendedor', upload.array('imagenes', 10), async (req, res) => {
  try {
    const {
      username, email, password, latitud, longitud,
      nombre_emprendimiento, descripcion, provincia, localidad,
      whatsapp, instagram, pagina_web, categorias,
      nombres_productos, descripciones_productos, precios_productos, tags_productos
    } = req.body;

    const usuarioExiste = await pool.query('SELECT * FROM usuarios WHERE email = $1', [email]);
    if (usuarioExiste.rows.length > 0) {
      return res.status(400).json({ error: 'El email ya está registrado' });
    }

    const passwordEncriptada = await bcrypt.hash(password, 10);
    const usuario = await pool.query(
      'INSERT INTO usuarios (username, email, password, tipo, latitud, longitud) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [username, email, passwordEncriptada, 'emprendedor', latitud || null, longitud || null]
    );

    const emprendimiento = await pool.query(
      'INSERT INTO emprendimientos (nombre, descripcion, provincia, localidad, whatsapp, instagram, pagina_web, usuario_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *',
      [nombre_emprendimiento, descripcion, provincia, localidad, whatsapp, instagram, pagina_web, usuario.rows[0].id]
    );

    const categoriasArray = typeof categorias === 'string' ? JSON.parse(categorias) : categorias;
    for (const cat of categoriasArray) {
      await pool.query('INSERT INTO categorias_emprendimiento (emprendimiento_id, categoria) VALUES ($1, $2)', [emprendimiento.rows[0].id, cat]);
    }

    const nombresArray = typeof nombres_productos === 'string' ? JSON.parse(nombres_productos) : nombres_productos;
    const descripcionesArray = typeof descripciones_productos === 'string' ? JSON.parse(descripciones_productos) : descripciones_productos;
    const preciosArray = typeof precios_productos === 'string' ? JSON.parse(precios_productos) : precios_productos;
    const tagsArray = typeof tags_productos === 'string' ? JSON.parse(tags_productos) : tags_productos;

    for (let i = 0; i < nombresArray.length; i++) {
      const imagen = req.files[i] ? req.files[i].path : null;
      const producto = await pool.query(
        'INSERT INTO productos (nombre, descripcion, precio, imagen, emprendimiento_id) VALUES ($1, $2, $3, $4, $5) RETURNING *',
        [nombresArray[i], descripcionesArray[i], preciosArray[i], imagen, emprendimiento.rows[0].id]
      );
      if (tagsArray && tagsArray[i]) {
        const tags = tagsArray[i].split(',');
        for (const tagNombre of tags) {
          const tag = await pool.query(
            'INSERT INTO tags (nombre) VALUES ($1) ON CONFLICT (nombre) DO UPDATE SET nombre = EXCLUDED.nombre RETURNING id',
            [tagNombre.trim().toLowerCase()]
          );
          await pool.query('INSERT INTO producto_tags (producto_id, tag_id) VALUES ($1, $2)', [producto.rows[0].id, tag.rows[0].id]);
        }
      }
    }

    res.status(201).json({ mensaje: 'Registro exitoso', usuario: usuario.rows[0] });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ error: 'Error al registrar emprendedor' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const resultado = await pool.query('SELECT * FROM usuarios WHERE email = $1', [email]);
    if (resultado.rows.length === 0) {
      return res.status(401).json({ error: 'Email o contraseña incorrectos' });
    }
    const usuario = resultado.rows[0];
    const passwordValida = await bcrypt.compare(password, usuario.password);
    if (!passwordValida) {
      return res.status(401).json({ error: 'Email o contraseña incorrectos' });
    }
    const token = jwt.sign(
      { id: usuario.id, username: usuario.username, es_admin: usuario.es_admin, tipo: usuario.tipo },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    res.json({ token, username: usuario.username, id: usuario.id, tipo: usuario.tipo, es_admin: usuario.es_admin });
  } catch (error) {
    console.log('ERROR LOGIN:', error.message);
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
});

module.exports = router;