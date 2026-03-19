# Instrucciones para Activación y Pruebas

Este proyecto consta de una API Backend (Node.js/Express) y una Aplicación Frontend (React/Vite).

## Requisitos Previos
- Node.js instalado.
- Base de Datos PostgreSQL activa con las tablas creadas según `modelo_bbdd/definicion_de_entidades_20260108.sql`.
- El archivo `.env` en `api-backend/` debe tener la URL correcta de la base de datos.

## 1. Activación del Backend
1. Abra una terminal en el directorio `api-backend`.
2. Instale las dependencias:
   ```bash
   npm install
   ```
3. Inicie el servidor:
   ```bash
   npm run dev
   ```
   *Nota: Si no existe el script `dev`, puede usar:*
   ```bash
   npx tsx watch src/index.ts
   ```
   El servidor debería indicar: `🚀 API de Incidencias lista en http://localhost:3000`

## 2. Activación del Frontend
1. Abra una terminal en el directorio `frontend`.
2. Instale las dependencias:
   ```bash
   npm install
   ```
3. Inicie la aplicación en modo desarrollo:
   ```bash
   npm run dev
   ```
   La aplicación debería estar disponible en `http://localhost:5173`.

## 3. Pruebas de la Aplicación
1. **Acceso (Login):**
   - Use una cédula y clave de un usuario activo en la tabla `usuarios`.
   - Recuerde que el sistema usa hash MD5 para las claves.
2. **Navegación:**
   - Use la barra de navegación superior para alternar entre el Dashboard y los mantenimientos de cada tabla.
3. **Mantenimientos (CRUD):**
   - **Listar:** Al entrar a cada sección se cargarán automáticamente los datos.
   - **Crear:** Complete el formulario superior y presione "Agregar".
   - **Editar:** Presione el icono azul de lápiz en una fila, modifique los datos en el formulario y presione "Actualizar".
   - **Eliminar:** Presione el icono rojo de papelera y confirme la acción.
4. **Diseño Responsive:**
   - Reduzca el tamaño de la ventana del navegador o use las herramientas de desarrollo (F12) para simular un dispositivo móvil. Verá que las tablas tienen desplazamiento horizontal y la navegación se adapta.

## Solución de Problemas
- **Error de Conexión:** Verifique que PostgreSQL esté corriendo y que la URL en `api-backend/.env` sea correcta.
- **Error de CORS:** El backend ya incluye el middleware `cors()`, por lo que no debería haber problemas de este tipo.
- **Proxy en Frontend:** El archivo `frontend/vite.config.ts` está configurado para redirigir las peticiones `/api` al puerto 3000 del backend.
