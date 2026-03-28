# Subscription Tracker - Setup

## 1. Crear credenciales en Google Cloud Console

1. Ve a https://console.cloud.google.com/
2. Crea un nuevo proyecto o usa uno existente
3. **APIs & Services > Library** -> busca **Gmail API** y habilitala
4. **APIs & Services > OAuth consent screen**:
   - User Type: **External**
   - App name: cualquiera (ej. "Sub Tracker")
   - User support email: tu email
   - Scopes: agrega `https://www.googleapis.com/auth/gmail.readonly`
   - Test users: agrega AMBAS cuentas de Gmail que quieras escanear
   - Guarda
5. **APIs & Services > Credentials > Create Credentials > OAuth client ID**:
   - Application type: **Web application**
   - Authorized redirect URIs: `http://localhost:3000/api/auth/callback`
   - Click **Create**
6. Copia el **Client ID** y **Client Secret**

## 2. Configurar .env.local

Edita `.env.local` en la raiz del proyecto:

```
GOOGLE_CLIENT_ID=123456789-xxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxx
GMAIL_REFRESH_TOKEN_1=
GMAIL_REFRESH_TOKEN_2=
```

## 3. Obtener Refresh Tokens (uno por cuenta)

```bash
npm run dev
```

### Cuenta 1:
1. Abre http://localhost:3000
2. Click "Escanear Gmail" (va a fallar)
3. En el error, click "Obtener refresh token"
4. Inicia sesion con tu **primera cuenta de Gmail**
5. Autoriza el acceso
6. Copia el refresh_token que aparece
7. Pegalo en `.env.local` como `GMAIL_REFRESH_TOKEN_1=...`

### Cuenta 2:
1. Abre una ventana de incognito (o cierra sesion de Google)
2. Ve a http://localhost:3000/api/auth/url
3. Copia la URL del JSON y abrela
4. Inicia sesion con tu **segunda cuenta de Gmail**
5. Autoriza el acceso
6. Copia el refresh_token
7. Pegalo en `.env.local` como `GMAIL_REFRESH_TOKEN_2=...`

8. **Reinicia el servidor** (`Ctrl+C` y `npm run dev`)

> **Nota:** En modo "Testing" de Google Cloud, los refresh tokens expiran cada 7 dias.
> Para evitarlo, publica la app en la consent screen (no necesita verificacion si eres el unico usuario).

## 4. Usar la app

1. `npm run dev`
2. Abre http://localhost:3000
3. Click "Escanear Gmail" - escanea ambas cuentas en paralelo
4. Ajusta frecuencia (mensual/anual) haciendo click en el boton de cada fila
5. Oculta suscripciones irrelevantes con "ocultar"

## Notas

- Los datos se guardan en `data/subscriptions.json` (se crea automaticamente)
- Solo se usa el scope `gmail.readonly` - la app NO puede modificar tus emails
- No se envia ningun dato a servidores externos
- Si solo tienes una cuenta, deja `GMAIL_REFRESH_TOKEN_2` vacio o con el valor placeholder
