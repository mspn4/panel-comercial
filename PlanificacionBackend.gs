/**
 * PlanificacionBackend.gs — Planificación de Metodologías M&A
 * Persiste en Drive el estado del calendario de planificacion-metodologias.html, un archivo
 * JSON por sucursal (evita que un gerente pise los datos de otra sucursal al guardar — cada
 * sucursal es su propio archivo, no hay race condition entre sucursales).
 * Mismo patrón que VacacionesBackend.gs — sin este backend deployado, el HTML sigue funcionando
 * igual pero guarda solo en localStorage del navegador que lo usa.
 *
 * ───────────────────────────── SETUP (una sola vez) ─────────────────────────────
 * 1) script.google.com → proyecto nuevo, o archivo nuevo dentro de un proyecto existente
 *    de este mismo ecosistema (prefijo PLAN_ para no chocar con nada).
 * 2) Implementar → Nueva implementación → Aplicación web:
 *      Ejecutar como: Yo
 *      Quién tiene acceso: Cualquier usuario de myacomercial.com (mismo criterio que
 *      el resto de los backends de este panel)
 *    Copiar la URL que termina en /exec.
 * 3) Pegar esa URL en CONFIG.APPSSCRIPT_URL, arriba de planificacion-metodologias.html.
 * 4) CONFIG.PLAN_EDIT_KEY en el HTML tiene que coincidir con PLAN_EDIT_KEY de acá abajo.
 * ──────────────────────────────────────────────────────────────────────────────
 */

var PLAN_ROOT_FOLDER_ID = "1TYavYXNhLUAWShx60ICIC90UYjYZ4Tr6"; // misma carpeta base que Vacaciones / Nomina Produccion
var PLAN_SUBFOLDER_NAME = "Planificacion";
var PLAN_EDIT_KEY = "MAeditor2026"; // tiene que ser igual a CONFIG.PLAN_EDIT_KEY en el HTML

function doGet(e) {
  var accion = (e.parameter.accion || "leer");
  var out;
  try {
    if (accion === "leer") out = leerSucursal_(e.parameter.sucursal || "");
    else out = { error: "Acción desconocida: " + accion };
  } catch (err) {
    out = { error: String(err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var out;
  try {
    var body = JSON.parse(e.postData.contents || "{}");
    if (body.key !== PLAN_EDIT_KEY) throw new Error("Clave de edición incorrecta");
    if (!body.sucursal) throw new Error("Falta sucursal");
    out = guardarSucursal_(body.sucursal, body.data);
  } catch (err) {
    out = { error: String(err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function getPlanFolder_(crear) {
  var root = DriveApp.getFolderById(PLAN_ROOT_FOLDER_ID);
  var it = root.getFoldersByName(PLAN_SUBFOLDER_NAME);
  return it.hasNext() ? it.next() : (crear ? root.createFolder(PLAN_SUBFOLDER_NAME) : null);
}

function getSucursalFile_(sucursal, crear) {
  var folder = getPlanFolder_(crear);
  if (!folder) return null;
  var name = "plan-" + sucursal + ".json";
  var fit = folder.getFilesByName(name);
  if (fit.hasNext()) return fit.next();
  if (!crear) return null;
  return folder.createFile(name, JSON.stringify({ data: null, savedAt: null }), MimeType.PLAIN_TEXT);
}

function leerSucursal_(sucursal) {
  if (!sucursal) return { error: "Falta sucursal" };
  var file = getSucursalFile_(sucursal, false);
  if (!file) return { data: null, savedAt: null };
  var json = JSON.parse(file.getBlob().getDataAsString() || "{}");
  return { data: json.data || null, savedAt: json.savedAt || null };
}

function guardarSucursal_(sucursal, data) {
  var file = getSucursalFile_(sucursal, true);
  var payload = { data: data || null, savedAt: new Date().toISOString() };
  file.setContent(JSON.stringify(payload));
  return { ok: true, savedAt: payload.savedAt };
}
