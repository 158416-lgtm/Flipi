# Flipi

Landing page con panel admin para Flipi.

## Requisitos

- Node.js 18+
- npm

## Ejecutar local

```bash
npm install
npm start
```

Sitio: `http://localhost:3030`  
Admin: `http://localhost:3030/admin`

## Variables de entorno

- `PORT`: puerto HTTP
- `JWT_SECRET`: secreto para autenticación admin
- `DATA_ROOT`: carpeta raíz persistente para base de datos y uploads

Si `DATA_ROOT` no está definido, la app usa la carpeta del proyecto.

## Railway

### Recomendación

Monta un volumen en:

```text
/app/storage
```

y configura esta variable:

```text
DATA_ROOT=/app/storage
```

Con eso Railway guardará de forma persistente:

- base de datos SQLite en `/app/storage/data/flipi.db`
- imágenes subidas en `/app/storage/uploads`

### Pasos

1. Sube este proyecto a GitHub.
2. En Railway, crea un proyecto desde el repo.
3. Agrega una variable:

```text
JWT_SECRET=un-secreto-largo-y-seguro
```

4. Crea un volumen y conéctalo al servicio.
5. Usa mount path:

```text
/app/storage
```

6. Agrega también:

```text
DATA_ROOT=/app/storage
```

7. En `Networking`, usa `Generate Domain`.

### Notas

- El endpoint de healthcheck es `/health`
- La app escucha en `process.env.PORT`
- No subas `node_modules`, `data/*.db` ni `uploads/` al repo
