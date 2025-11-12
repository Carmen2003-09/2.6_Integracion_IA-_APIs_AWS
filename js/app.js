// Usa SIEMPRE la URL de producción (evita CORS del test URL)
  const WEBHOOK_URL = 'https://covadonga1.app.n8n.cloud/webhook-test/operaciones_aritmeticas';
  const PY_API_URL  = ''; // opcional

  const btn      = document.getElementById('btnCalcular');
  const input    = document.getElementById('textoOperacion');
  const resWrap  = document.getElementById('resultadoWrap');
  const resText  = document.getElementById('resultadoTexto');
  const errWrap  = document.getElementById('errorWrap');
  const errText  = document.getElementById('errorTexto');
  const btnTheme = document.getElementById('btnTheme');
  const originalBtnHTML = btn.innerHTML;

  input.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') btn.click();
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) { e.preventDefault(); btn.click(); }
  });

  btn.addEventListener('click', async () => {
    const prompt = input.value.trim();
    if (!prompt) return showError('Escribe una operación primero.');

    setLoading(true); clearUI();
    try {
      let data = await callN8N(prompt);
      if (!isValidPayload(data) && PY_API_URL) data = await callPythonAPI(prompt);
      if (!isValidPayload(data)) throw new Error('Respuesta inválida del servidor.');

      const { operacion, resultado, id, creado_en_cdmx } = normalize(data);
      showResult(formatOutput(operacion, resultado, id, creado_en_cdmx));
    } catch (err) {
      showError(err.message || 'Ocurrió un problema al procesar tu consulta.');
    } finally { setLoading(false); }
  });

  async function callN8N(prompt) {
    // IMPORTANTE: mode:'cors' y manejo de errores de red
    const r = await fetch(WEBHOOK_URL, {
      method: 'POST',
      mode: 'cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt })
    });
    const text = await r.text();
    // Log útil para depurar si algo llega mal desde n8n
    console.log('[n8n RAW]', r.status, text);
    if (!r.ok) throw new Error('Servidor respondió ' + r.status);
    try { return JSON.parse(text); } catch { return { raw:text }; }
  }

  async function callPythonAPI(prompt) {
    const r = await fetch(PY_API_URL, {
      method: 'POST',
      mode: 'cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt })
    });
    if (!r.ok) throw new Error('API Python respondió ' + r.status);
    return await r.json();
  }

  function isValidPayload(obj = {}) {
    const o = normalize(obj);
    return !!(o.operacion && typeof o.resultado === 'number' && !Number.isNaN(o.resultado));
  }

  function normalize(obj = {}) {
    if (obj.data && typeof obj.data === 'string') { try { obj = JSON.parse(obj.data); } catch {} }
    return {
      operacion: obj.operacion ?? obj.expression ?? '',
      resultado: typeof obj.resultado === 'number' ? obj.resultado : Number(obj.resultado),
      id: obj.id ?? obj.inserted_id ?? null,
      creado_en_cdmx: obj.creado_en_cdmx ?? obj.timestamp ?? null
    };
  }

  function setLoading(state) { btn.disabled = state; btn.innerHTML = state ? 'Procesando…' : originalBtnHTML; }
  function clearUI() { resWrap.classList.add('d-none'); errWrap.classList.add('d-none'); resText.textContent=''; errText.textContent=''; }
  function showResult(msg) { errWrap.classList.add('d-none'); resText.innerHTML = msg; resWrap.classList.remove('d-none'); }
  function showError(msg) { resWrap.classList.add('d-none'); errText.textContent = msg; errWrap.classList.remove('d-none'); }

  function formatOutput(operacion, resultado, id, creado) {
    const main = `<strong>${escapeHTML(operacion)}</strong> = <strong>${formatNumber(resultado)}</strong>`;
    const meta = [];
    if (id !== null && id !== undefined) meta.push(`id #${id}`);
    if (creado) meta.push(`CDMX: ${escapeHTML(creado)}`);
    return meta.length ? `${main}<div class="text-secondary small mt-1">${meta.join(' • ')}</div>` : main;
  }
  function formatNumber(n) { if (!Number.isFinite(n)) return String(n); let s=n.toFixed(10); return s.replace(/\.?0+$/,''); }
  function escapeHTML(s=''){return s.replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}

  btnTheme?.addEventListener('click', () => document.body.classList.toggle('alt-theme'));



