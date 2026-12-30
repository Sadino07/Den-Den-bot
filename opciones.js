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
  $("hora").value = config?.hora ?? 12;
  $("activo").checked = config?.activo ?? false;
  $("registro").textContent = (registro || []).join("\n");
}

function armarConfig() {
  const redes = {};
  for (const id of Object.keys(REDES)) {
    redes[id] = { activa: $(`activa-${id}`).checked, contactos: lineas(`contactos-${id}`) };
  }
  return {
    redes,
    mensajes: lineas("mensajes"),
    dias: DIAS.map(([n]) => n).filter((n) => $(`dia-${n}`).checked),
    hora: Math.min(23, Math.max(0, parseInt($("hora").value, 10) || 0)),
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
chrome.storage.onChanged.addListener((c) => {
  if (c.registro) $("registro").textContent = c.registro.newValue.join("\n");
});
cargar();
