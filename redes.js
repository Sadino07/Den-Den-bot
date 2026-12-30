// Cómo encontrar cada cosa en cada red. Si una red cambia su página, se arregla acá.
//   item:          cada chat de la lista
//   nombre:        dónde está el nombre dentro del chat (vacío = en cualquier parte)
//   encabezado:    zona del chat abierto donde figura con quién hablás
//   caja:          la caja de texto
//   boton:         botón de enviar (vacío = se usa Enter)
//   clicEnNombre:  hacer clic sobre el nombre en vez de sobre el bloque entero
const REDES = {
  tiktok: {
    titulo: "TikTok",
    probada: true,
    url: "https://www.tiktok.com/messages",
    item: '[data-e2e="dm-new-conversation-item"]',
    nombre: '[data-e2e="dm-new-conversation-nickname"]',
    encabezado: '[data-e2e="dm-new-chat-nickname"], [data-e2e="chat-uniqueid"]',
    caja: '[data-e2e="message-input-area"] [contenteditable="true"]',
    boton: '[data-e2e="message-send"], [data-e2e*="send"]',
    clicEnNombre: false,
  },
  instagram: {
    titulo: "Instagram",
    probada: false,
    url: "https://www.instagram.com/direct/inbox/",
    item: 'div[role="listitem"], div[role="button"]',
    nombre: "",
    encabezado: '[role="main"] header, [role="main"] h2',
    caja: 'div[role="textbox"][contenteditable="true"]',
    boton: "",
    clicEnNombre: true,
  },
  whatsapp: {
    titulo: "WhatsApp Web",
    probada: false,
    url: "https://web.whatsapp.com/",
    item: '#pane-side [role="listitem"], #pane-side [role="row"]',
    nombre: "span[title]",
    encabezado: "#main header",
    caja: '#main footer [contenteditable="true"]',
    boton: 'button[aria-label="Send"], button[aria-label="Enviar"], span[data-icon="send"]',
    clicEnNombre: true,
  },
};
