// Solo nell'app del Quest: consegna al visore immagini dichiarate sRGB, così il nero resta nero.
// Il gioco scrive colori già in sRGB, ma il motore dell'app li mette in immagini RGBA8 semplici: se il compositore del visore le legge come luce lineare
// schiarisce tutti i toni scuri (42 diventa circa 113) e toglie contrasto. Qui si chiedono immagini SRGB8_ALPHA8. Due strade, entrambe danno gli stessi valori della pagina:
// - la scheda grafica sa spegnere la conversione in scrittura: il gioco scrive come sempre e nulla cambia nelle sfumature;
// - altrimenti il gioco scrive luce lineare e la conversione la fa la scheda.
const SRGB8_ALPHA8 = 0x8C43, FRAMEBUFFER_SRGB = 0x8DB9;
let how = null;
/** Prova vera: con la conversione spenta un grigio scuro scritto in un'immagine sRGB deve restare lo stesso numero. */
function raw(gl, n) {
  if (!n?.disable || !gl._driverExt?.has?.('GL_EXT_sRGB_write_control')) return false; n.disable(FRAMEBUFFER_SRGB);
  const t = gl.createTexture(), f = gl.createFramebuffer(), p = new Uint8Array(4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, SRGB8_ALPHA8, 4, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); gl.clearColor(.2, .2, .2, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.deleteFramebuffer(f); gl.deleteTexture(t);
  const ok = Math.abs(p[0] - 51) < 3; if (!ok) n.enable(FRAMEBUFFER_SRGB); return ok;
}
/** Da chiamare prima di aprire la sessione. Restituisce come verranno trattati i colori, per il registro. */
export function srgbEyes(renderer) {
  if (how) return how; const gl = renderer.getContext(), n = gl._n, P = globalThis.XRWebGLBinding?.prototype; if (!P?.createProjectionLayer) return how = 'originale';
  const make = P.createProjectionLayer; P.createProjectionLayer = function (o) { return make.call(this, { ...o, colorFormat: SRGB8_ALPHA8 }); };
  if (raw(gl, n)) { const mip = gl.generateMipmap; gl.generateMipmap = function (t) { n.enable(FRAMEBUFFER_SRGB); mip.call(gl, t); n.disable(FRAMEBUFFER_SRGB); }; how = 'sRGB diretto'; } // le riduzioni delle texture a colori vogliono la conversione accesa
  else how = 'sRGB dalla scheda';
  const set = renderer.setRenderTarget; renderer.setRenderTarget = function (t, ...r) { if (t?.isXRRenderTarget && t.texture.internalFormat !== 'SRGB8_ALPHA8') { t.texture.internalFormat = 'SRGB8_ALPHA8'; if (how === 'sRGB dalla scheda') t.texture.colorSpace = 'srgb-linear'; } return set.call(this, t, ...r); };
  renderer.resetState(); return how;
}
