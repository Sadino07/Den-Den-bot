importScripts("redes.js", "pagina.js");

const MAX_INTENTOS = 4; // por contacto y por día, para no insistir sin fin
const ESPERA_REINTENTO = 15 * 60 * 1000; // entre intentos fallidos del envío diario
const CONFIG_INICIAL = { redes: {}, mensajes: [], hora: 12, minuto: 0, dias: [0, 1, 2, 3, 4, 5, 6], activo: false };
let ocupado = false;

const hoy = () => new Date().toLocaleDateString("sv-SE"); // AAAA-MM-DD local
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function leer() {
  const d = await chrome.storage.local.get(["config", "estado", "registro"]);
  return { config: d.config || CONFIG_INICIAL, estado: d.estado || {}, registro: d.registro || [] };
}

async function anotar(texto) {
  const { registro } = await leer();
  registro.unshift(`${new Date().toLocaleString("es-AR")} · ${texto}`);
  await chrome.storage.local.set({ registro: registro.slice(0, 100) });
}

async function esperarCarga(tabId) {
  for (let i = 0; i < 60; i++) {
    const tab = await chrome.tabs.get(tabId);
    if (tab.status === "complete") return;
    await dormir(1000);
  }
  throw new Error("la página no terminó de cargar");
}

async function procesar(red, contacto, texto, enviar) {
  const tab = await chrome.tabs.create({ url: red.url, active: true });
  try {
    await esperarCarga(tab.id);
    const [respuesta] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: "MAIN", // junto al código de la página, para que su editor reciba el texto pegado
      func: enviarEnPagina,
      args: [red, contacto, texto, enviar],
    });
    if (!respuesta?.result) throw new Error(respuesta?.error?.message || "la página no devolvió resultado");
    await dormir(5000); // dar tiempo a que el mensaje salga antes de cerrar
    return respuesta.result;
  } finally {
    await chrome.tabs.remove(tab.id).catch(() => {});
  }
}

// modo: "diario" (alarma), "ahora" (botón) o "prueba" (no envía nada)
async function correr(modo) {
  if (ocupado) {
    if (modo !== "diario") await anotar("Todavía hay un envío en curso; esperá un minuto y probá de nuevo.");
    return;
  }
  ocupado = true;
  // Evita que el navegador duerma el service worker a mitad de un envío.
  const latido = setInterval(() => chrome.runtime.getPlatformInfo(), 20000);
  try {
    const { config, estado } = await leer();
    if (modo === "diario") {
      const ahora = new Date();
      const antesDeHora = ahora.getHours() * 60 + ahora.getMinutes() < config.hora * 60 + (config.minuto || 0);
      if (!config.activo || !config.dias.includes(ahora.getDay()) || antesDeHora) return;
    }
    const tareas = Object.entries(config.redes)
      .filter(([id, r]) => REDES[id] && r.activa)
      .flatMap(([id, r]) => r.contactos.map((contacto) => ({ id, contacto })));
    if (!tareas.length || !config.mensajes.length) {
      if (modo !== "diario") await anotar("Falta activar una red o cargar contactos y mensajes.");
      return;
    }

    let fallo = false;
    for (const { id, contacto } of tareas) {
      const clave = `${id}:${contacto}`;
      const previo = estado[clave]?.dia === hoy() ? estado[clave] : { dia: hoy(), enviado: false, intentos: 0 };
      // Solo el envío diario saltea a quien ya recibió hoy. "Enviar ahora" avisa antes y reenvía.
      if (modo === "diario" && previo.enviado) continue;
      if (modo === "diario" && previo.intentos >= MAX_INTENTOS) { fallo = true; continue; }
      if (modo === "diario" && Date.now() - (previo.ultimo || 0) < ESPERA_REINTENTO) { fallo = true; continue; }

      const texto = config.mensajes[Math.floor(Math.random() * config.mensajes.length)];
      let r;
      try {
        r = await procesar(REDES[id], contacto, texto, modo !== "prueba");
      } catch (e) {
        r = { ok: false, detalle: e.message };
      }
      if (modo !== "prueba") {
        previo.intentos++;
        previo.ultimo = Date.now();
        // "quizas": se apretó enviar pero no se pudo confirmar. No se reintenta, para no duplicar.
        previo.enviado = previo.enviado || r.ok || !!r.quizas; // un reenvío fallido no borra el anterior
        estado[clave] = previo;
        await chrome.storage.local.set({ estado });
      }
      if (!r.ok) fallo = true;
      await anotar(`${modo === "prueba" ? "[prueba] " : ""}${REDES[id].titulo} · ${contacto}: ${r.ok ? "OK" : "ERROR"} · ${r.detalle}`);
      await dormir(8000 + Math.random() * 7000);
    }
    await chrome.action.setBadgeText({ text: fallo ? "!" : "" });
  } finally {
    clearInterval(latido);
    ocupado = false;
  }
}

async function preparar() {
  const { config } = await leer();
  if (config.activo) chrome.power.requestKeepAwake("system"); // que la PC no se suspenda
  else chrome.power.releaseKeepAwake();
  // Revisa cada minuto, para respetar los minutos elegidos.
  if ((await chrome.alarms.get("tic"))?.periodInMinutes !== 1) chrome.alarms.create("tic", { periodInMinutes: 1 });
}

chrome.alarms.onAlarm.addListener(async () => {
  await preparar();
  await correr("diario");
});
chrome.runtime.onInstalled.addListener(preparar);
chrome.runtime.onStartup.addListener(preparar);
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
chrome.runtime.onMessage.addListener((msg) => {
  if (msg === "config") preparar(); // guardar no envía: de eso se ocupa la alarma
  else if (msg === "prueba" || msg === "ahora") correr(msg);
});
