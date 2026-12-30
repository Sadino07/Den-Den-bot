# <img src="iconos/icono-48.png" alt="" width="40"> Den-Den-Bot

Extensión para navegadores basados en Chromium que manda un mensaje a los contactos que elijas, los días y a partir de la hora que configures. Sirve para no cortar una racha cuando no tenés el celular.

## Instalación

1. Descargá o cloná este repositorio.
2. Abrí la página de extensiones del navegador (brave://extensions/ por ejemplo) y activá **Modo de desarrollador**.
3. Tocá **Cargar descomprimida** y elegí la carpeta del proyecto.
4. Iniciá sesión en las redes que vayas a usar, en ese mismo navegador.
5. Hacé clic en el ícono de la extensión, configurá redes, contactos, mensajes, días y hora.
6. Usá **Probar sin enviar** antes del primer envío real.

La computadora tiene que quedar prendida, con el navegador abierto y las sesiones iniciadas.

## Si una red no funciona

**Probar sin enviar** deja en el registro una descripción de cómo está armada la página. Con eso se ajustan los selectores en [`redes.js`](redes.js). El diagnóstico no copia mensajes, pero revisalo antes de compartirlo.

## Avisos

- TikTok, Instagram y WhatsApp no permiten automatizar mensajes y pueden limitar o suspender la cuenta. Usalo bajo tu responsabilidad y con pocos contactos.
