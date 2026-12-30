const $ = (id) => document.getElementById(id);
const lineas = (id) => $(id).value.split("\n").map((s) => s.trim()).filter(Boolean);
const DIAS = [[1, "Lun"], [2, "Mar"], [3, "Mié"], [4, "Jue"], [5, "Vie"], [6, "Sáb"], [0, "Dom"]]; // número según Date.getDay()

for (const [id, red] of Object.entries(REDES)) {
  $("redes").insertAdjacentHTML(
    "beforeend",
    `<fieldset><legend>${red.titulo}${red.probada ? "" : " (experimental)"}</legend>
       <label><input type="checkbox" id="activa-${id}"> Usar esta red</label>
       <textarea id="contactos-${id}" rows="2" aria-label="Contactos de ${red.titulo}"></textarea>
     </fieldset>`
  );
}
$("dias").innerHTML = DIAS.map(([n, t]) => `<label><input type="checkbox" id="dia-${n}"> ${t}</label>`).join("");

async function cargar() {
  const { config, registro } = await chrome.storage.local.get(["config", "registro"]);
  for (const id of Object.keys(REDES)) {
    $(`activa-${id}`).checked = config?.redes?.[id]?.activa ?? false;
    $(`contactos-${id}`).value = (config?.redes?.[id]?.contactos || []).join("\n");
  }
  for (const [n] of DIAS) $(`dia-${n}`).checked = config?.dias?.includes(n) ?? true;
  $("mensajes").value = (config?.mensajes || ["holaa 🔥", "racha!! 🔥", "buen día ✨"]).join("\n");
  $("hora").value = [config?.hora ?? 12, config?.minuto ?? 0].map((n) => String(n).padStart(2, "0")).join(":");
  $("activo").checked = config?.activo ?? false;
  $("registro").textContent = (registro || []).join("\n");
}

function armarConfig() {
  const redes = {};
  for (const id of Object.keys(REDES)) {
    redes[id] = { activa: $(`activa-${id}`).checked, contactos: lineas(`contactos-${id}`) };
  }
  const [hora, minuto] = ($("hora").value || "12:00").split(":").map(Number);
  return {
    redes,
    mensajes: lineas("mensajes"),
    dias: DIAS.map(([n]) => n).filter((n) => $(`dia-${n}`).checked),
    hora,
    minuto,
    activo: $("activo").checked,
  };
}

const guardar = () => chrome.storage.local.set({ config: armarConfig() });

$("guardar").onclick = async () => { await guardar(); chrome.runtime.sendMessage("config"); };
$("prueba").onclick = async () => { await guardar(); chrome.runtime.sendMessage("prueba"); };
$("ahora").onclick = async () => {
  const { estado } = await chrome.storage.local.get("estado");
  const hoy = new Date().toLocaleDateString("sv-SE");
  const destinos = Object.entries(armarConfig().redes)
    .filter(([, r]) => r.activa)
    .flatMap(([id, r]) => r.contactos.map((c) => ({ nombre: `${c} (${REDES[id].titulo})`, previo: estado?.[`${id}:${c}`] })));
  const repetidos = destinos.filter(({ previo }) => previo?.dia === hoy && previo.enviado).map((d) => d.nombre);
  const aviso = repetidos.length ? `\n\nOjo: hoy ya se le envió a ${repetidos.join(", ")}. Si aceptás, le llega otro.` : "";
  if (!confirm(`Se va a mandar un mensaje ahora a: ${destinos.map((d) => d.nombre).join(", ") || "nadie"}${aviso}`)) return;
  await guardar();
  chrome.runtime.sendMessage("ahora");
};
// Borra la marca de "ya enviado hoy" para probar el envío automático otra vez.
$("repetir").onclick = async () => {
  if (!$("activo").checked) return alert("Primero marcá «Envío automático activado».");
  if (!$(`dia-${new Date().getDay()}`).checked) return alert("Hoy no está entre los días elegidos.");
  const hora = $("hora").value || "12:00";
  if (!confirm(`El envío automático va a volver a mandar hoy a las ${hora} (o en un minuto, si ya pasó). A quien ya recibió le llega otro mensaje.`)) return;
  await guardar();
  await chrome.storage.local.remove("estado");
  chrome.runtime.sendMessage("config");
};
chrome.storage.onChanged.addListener((c) => {
  if (c.registro) $("registro").textContent = c.registro.newValue.join("\n");
});
cargar();
