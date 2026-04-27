const express = require('express');
const cors = require('cors');
const app = express();
require('dotenv').config();

app.use(cors());
app.use(express.json());

const authRouter = require('./routes/auth');
const emprendimientosRouter = require('./routes/emprendimientos');
const productosRouter = require('./routes/productos');
const eventosRouter = require('./routes/eventos');
const favoritosRouter = require('./routes/favoritos');
const adminRouter = require('./routes/admin');
const notificacionesRouter = require('./routes/notificaciones');

app.use('/auth', authRouter);
app.use('/emprendimientos', emprendimientosRouter);
app.use('/productos', productosRouter);
app.use('/eventos', eventosRouter);
app.use('/favoritos', favoritosRouter);
app.use('/admin', adminRouter);
app.use('/notificaciones', notificacionesRouter);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor Zonal corriendo en http://localhost:${PORT}`);
});