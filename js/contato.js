/**
 * Formulário de Contato — AECS Gigantes
 *
 * Proteções implementadas:
 *  1. Honeypot: campo oculto _honey — se preenchido, é bot. Bloqueia silenciosamente.
 *  2. Rate limiting via localStorage: máx. 3 envios por janela de 1 hora por formulário.
 *  3. Cooldown entre envios: mínimo 30 segundos entre mensagens consecutivas.
 *  4. Feedback de erro visível ao usuário (sem depender de console).
 *  5. Botão desabilitado durante o envio e durante o cooldown.
 */

(function () {
  // ─── Configurações ────────────────────────────────────────────────────────
  const STORAGE_KEY   = 'gigantes_contato_envios';  // chave no localStorage
  const MAX_ENVIOS    = 3;                           // máx. envios por janela
  const JANELA_MS     = 60 * 60 * 1000;             // janela: 1 hora (ms)
  const COOLDOWN_MS   = 30 * 1000;                  // cooldown entre envios: 30s

  // ─── Utilitários de rate limit ────────────────────────────────────────────

  /** Retorna o array de timestamps de envios dentro da janela atual. */
  function lerEnvios() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const lista = raw ? JSON.parse(raw) : [];
      const agora = Date.now();
      // Mantém apenas os timestamps dentro da janela de 1 hora
      return lista.filter(ts => agora - ts < JANELA_MS);
    } catch {
      return [];
    }
  }

  /** Registra um novo timestamp de envio. */
  function registrarEnvio() {
    const lista = lerEnvios();
    lista.push(Date.now());
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
    } catch { /* localStorage cheio — ignora */ }
  }

  /** Verifica se o usuário pode enviar agora. Retorna { permitido, motivo }. */
  function verificarRateLimit() {
    const lista = lerEnvios();

    if (lista.length >= MAX_ENVIOS) {
      const mais_antigo = Math.min(...lista);
      const restante_ms = JANELA_MS - (Date.now() - mais_antigo);
      const restante_min = Math.ceil(restante_ms / 60000);
      return {
        permitido: false,
        motivo: `Limite de ${MAX_ENVIOS} mensagens por hora atingido. Tente novamente em ${restante_min} minuto(s) ou ligue: (19) 99748-7329.`
      };
    }

    if (lista.length > 0) {
      const ultimo_envio = Math.max(...lista);
      const decorrido_ms = Date.now() - ultimo_envio;
      if (decorrido_ms < COOLDOWN_MS) {
        const restante_s = Math.ceil((COOLDOWN_MS - decorrido_ms) / 1000);
        return {
          permitido: false,
          motivo: `Aguarde ${restante_s} segundo(s) antes de enviar outra mensagem.`
        };
      }
    }

    return { permitido: true };
  }

  // ─── Inicialização ────────────────────────────────────────────────────────

  document.addEventListener('DOMContentLoaded', () => {
    const formulario  = document.getElementById('meu-formulario');
    const popup       = document.getElementById('agradecimento-popup');
    const fecharBotao = document.getElementById('fechar-popup');
    const btnEnviar   = document.getElementById('btn-enviar');
    const erroDiv     = document.getElementById('erro-formulario');

    if (!formulario) return; // página sem formulário — sai

    /** Exibe mensagem de erro visível ao usuário. */
    function mostrarErro(msg) {
      erroDiv.textContent = msg;
      erroDiv.style.display = 'block';
      erroDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    /** Limpa a mensagem de erro. */
    function limparErro() {
      erroDiv.textContent = '';
      erroDiv.style.display = 'none';
    }

    formulario.addEventListener('submit', (e) => {
      e.preventDefault();
      limparErro();

      // 1. Verificação honeypot — bots preenchem campos ocultos
      const honey = formulario.querySelector('input[name="_honey"]');
      if (honey && honey.value.trim() !== '') {
        // Bot detectado: simula sucesso sem enviar nada
        popup && popup.classList.add('mostrar');
        formulario.reset();
        return;
      }

      // 2. Rate limiting
      const { permitido, motivo } = verificarRateLimit();
      if (!permitido) {
        mostrarErro(motivo);
        return;
      }

      // 3. Desabilita botão durante o envio
      btnEnviar.disabled = true;
      btnEnviar.textContent = 'Enviando…';

      fetch(formulario.action, {
        method: 'POST',
        body: new FormData(formulario),
        headers: { 'Accept': 'application/json' }
      })
      .then(response => {
        if (response.ok) {
          registrarEnvio();
          popup && popup.classList.add('mostrar');
          formulario.reset();
        } else {
          mostrarErro('Houve um problema ao enviar sua mensagem. Tente novamente ou entre em contato pelo WhatsApp: (19) 99748-7329.');
        }
      })
      .catch(() => {
        mostrarErro('Sem conexão ou erro de rede. Verifique sua internet e tente novamente.');
      })
      .finally(() => {
        btnEnviar.disabled = false;
        btnEnviar.textContent = 'Enviar Mensagem';
      });
    });

    // Fecha o popup ao clicar em "Fechar"
    fecharBotao && fecharBotao.addEventListener('click', () => {
      popup.classList.remove('mostrar');
    });

    // Fecha o popup ao clicar fora do balão
    popup && popup.addEventListener('click', (e) => {
      if (e.target === popup) popup.classList.remove('mostrar');
    });
  });
})();
