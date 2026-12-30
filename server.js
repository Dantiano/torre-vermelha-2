// server.ts
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createServer as createViteServer } from "vite";

// src/torre/coopServidor.ts
import crypto from "node:crypto";
import { WebSocket, WebSocketServer } from "ws";

// src/torre/regras.ts
var ARSENAL = [
  {
    id: "p09",
    tecla: 1,
    codigo: "P-09",
    nome: "Protetor",
    categoria: "Pistola",
    danoBase: 34,
    cadencia: 0.19,
    alcance: 45,
    projeteis: 1,
    dispersaoQuadrilRad: 8e-3,
    dispersaoAdsRad: 2e-3,
    recuoCamera: 0.1,
    recuoPitchRad: 0.012,
    fovAds: 56,
    multiplicadorConeAssist: 1
  },
  {
    id: "ar04",
    tecla: 2,
    codigo: "AR-04",
    nome: "Sentinela",
    categoria: "Rifle",
    danoBase: 26,
    cadencia: 0.125,
    alcance: 52,
    projeteis: 1,
    dispersaoQuadrilRad: 0.014,
    dispersaoAdsRad: 3e-3,
    recuoCamera: 0.085,
    recuoPitchRad: 9e-3,
    fovAds: 50,
    multiplicadorConeAssist: 1
  },
  {
    id: "smg08",
    tecla: 3,
    codigo: "SMG-08",
    nome: "V\xEDbora",
    categoria: "SMG",
    danoBase: 17,
    cadencia: 0.078,
    alcance: 34,
    projeteis: 1,
    dispersaoQuadrilRad: 0.024,
    dispersaoAdsRad: 9e-3,
    recuoCamera: 0.055,
    recuoPitchRad: 7e-3,
    fovAds: 58,
    multiplicadorConeAssist: 1.15
  },
  {
    id: "sg12",
    tecla: 4,
    codigo: "SG-12",
    nome: "Demolidora",
    categoria: "Escopeta",
    danoBase: 16,
    cadencia: 0.62,
    alcance: 24,
    projeteis: 6,
    dispersaoQuadrilRad: 0.082,
    dispersaoAdsRad: 0.048,
    recuoCamera: 0.24,
    recuoPitchRad: 0.028,
    fovAds: 58,
    multiplicadorConeAssist: 1.25
  },
  {
    id: "sr20",
    tecla: 5,
    codigo: "SR-20",
    nome: "Alvorecer",
    categoria: "Precis\xE3o",
    danoBase: 92,
    cadencia: 0.72,
    alcance: 72,
    projeteis: 1,
    dispersaoQuadrilRad: 0.026,
    dispersaoAdsRad: 0,
    recuoCamera: 0.28,
    recuoPitchRad: 0.032,
    fovAds: 34,
    multiplicadorConeAssist: 0.85
  },
  {
    id: "mg45",
    tecla: 6,
    codigo: "MG-45",
    nome: "Tormenta",
    categoria: "Pesada",
    danoBase: 22,
    cadencia: 0.092,
    alcance: 46,
    projeteis: 1,
    dispersaoQuadrilRad: 0.028,
    dispersaoAdsRad: 0.011,
    recuoCamera: 0.095,
    recuoPitchRad: 0.011,
    fovAds: 52,
    multiplicadorConeAssist: 1.05
  }
];
function obterConfigArma(id) {
  return ARSENAL.find((a) => a.id === id) ?? ARSENAL[0];
}
var CONFIG = {
  // Arena (metros)
  arenaMeiaLargura: 13.5,
  arenaMeioComprimento: 16.5,
  arenaAltura: 6.4,
  // Jogador
  vidaMaxima: 100,
  raioJogador: 0.48,
  alturaOlhos: 1.62,
  alturaOlhosDeslize: 0.96,
  velocidadeAndar: 7.4,
  aceleracao: 46,
  desaceleracao: 32,
  velocidadeDeslize: 14.8,
  duracaoDeslize: 0.38,
  recargaDeslize: 0.95,
  invencibilidadeAposDano: 0.55,
  limiarMovimentoCalor: 1.4,
  // Arma (pistola infinita)
  danoBasePistola: 34,
  cadenciaPistola: 0.19,
  alcancePistola: 45,
  coneMiraAssistidaRad: 0.16,
  // ~9.2 graus
  // Calor
  calorPasso: 0.1,
  calorMaximo: 0.5,
  calorTempoDecaimento: 3,
  // Inimigos
  maxInimigosAtivos: 3,
  abatesVitoria: 10,
  vidaInimigo: 100,
  danoInimigo: 20,
  raioInimigo: 0.56,
  alcanceAtaqueInimigo: 2.05,
  tempoAvisoAtaque: 0.55,
  tempoRecuperacaoAtaque: 0.95,
  tempoSpawnInicial: 0.7,
  tempoEntreSpawns: 1.35
};
var OBSTACULOS_SALA = [
  // Pilares estruturais flanqueando o corredor central
  { id: "pilar-no", minX: -5.8, maxX: -4.2, minZ: -6.2, maxZ: -4.6, altura: 6.4, tipo: "pilar" },
  { id: "pilar-ne", minX: 4.2, maxX: 5.8, minZ: -6.2, maxZ: -4.6, altura: 6.4, tipo: "pilar" },
  { id: "pilar-so", minX: -5.8, maxX: -4.2, minZ: 4.6, maxZ: 6.2, altura: 6.4, tipo: "pilar" },
  { id: "pilar-se", minX: 4.2, maxX: 5.8, minZ: 4.6, maxZ: 6.2, altura: 6.4, tipo: "pilar" },
  // Coberturas médias laterais (caixas de carga do Edifício Meridiano)
  { id: "caixa-o1", minX: -10.8, maxX: -8.6, minZ: -1.6, maxZ: 0.8, altura: 1.75, tipo: "caixa" },
  { id: "caixa-l1", minX: 8.6, maxX: 10.8, minZ: -1.6, maxZ: 0.8, altura: 1.75, tipo: "caixa" },
  { id: "caixa-no", minX: -10.4, maxX: -8.2, minZ: -11.4, maxZ: -9.4, altura: 2.1, tipo: "caixa" },
  { id: "caixa-nl", minX: 8.2, maxX: 10.4, minZ: -11.4, maxZ: -9.4, altura: 2.1, tipo: "caixa" },
  // Barreiras baixas para deslize e quebra de linha de avanço
  { id: "barreira-c1", minX: -2, maxX: 2, minZ: -1.4, maxZ: -0.45, altura: 1.15, tipo: "barreira" },
  { id: "barreira-s1", minX: -9.6, maxX: -7.2, minZ: 9.2, maxZ: 10.1, altura: 1.15, tipo: "barreira" },
  { id: "barreira-s2", minX: 7.2, maxX: 9.6, minZ: 9.2, maxZ: 10.1, altura: 1.15, tipo: "barreira" },
  // Marco visual ao fundo (-Z): base do elevador de serviço da torre
  { id: "elevador-n", minX: -2.8, maxX: 2.8, minZ: -16.5, maxZ: -15.35, altura: 4.8, tipo: "elevador" }
];
var PONTOS_SPAWN_INIMIGOS = [
  { x: -10.8, z: -13.6 },
  { x: 10.8, z: -13.6 },
  { x: 0, z: -11.8 },
  { x: -11.4, z: 3.4 },
  { x: 11.4, z: 3.4 }
];
function calcularDanoArma(id, bonusCalor) {
  const cfg = obterConfigArma(id);
  const mult = 1 + Math.max(0, Math.min(CONFIG.calorMaximo, bonusCalor));
  return Math.round(cfg.danoBase * mult);
}
function aplicarDanoJogador(vidaAtual, dano) {
  return Math.max(0, vidaAtual - Math.max(0, dano));
}
function obterVidaMaximaInimigo(arquetipo) {
  if (arquetipo === "investida") return Math.round(CONFIG.vidaInimigo * 1.4);
  if (arquetipo === "flanqueador") return 80;
  if (arquetipo === "drone") return 40;
  return CONFIG.vidaInimigo;
}
function resolverColisaoCirculoArena(x, z, raio, obstaculos = OBSTACULOS_SALA, meiaLargura = CONFIG.arenaMeiaLargura, meioComprimento = CONFIG.arenaMeioComprimento) {
  let rx = x;
  let rz = z;
  let colidiu = false;
  const limX = meiaLargura - raio;
  const limZ = meioComprimento - raio;
  if (rx < -limX) {
    rx = -limX;
    colidiu = true;
  } else if (rx > limX) {
    rx = limX;
    colidiu = true;
  }
  if (rz < -limZ) {
    rz = -limZ;
    colidiu = true;
  } else if (rz > limZ) {
    rz = limZ;
    colidiu = true;
  }
  for (let i = 0; i < obstaculos.length; i++) {
    const b = obstaculos[i];
    const nearX = Math.max(b.minX, Math.min(rx, b.maxX));
    const nearZ = Math.max(b.minZ, Math.min(rz, b.maxZ));
    const dx = rx - nearX;
    const dz = rz - nearZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < raio * raio) {
      colidiu = true;
      if (distSq > 1e-5) {
        const dist = Math.sqrt(distSq);
        const push = raio - dist;
        rx += dx / dist * push;
        rz += dz / dist * push;
      } else {
        const distL = rx - b.minX;
        const distR = b.maxX - rx;
        const distN = rz - b.minZ;
        const distS = b.maxZ - rz;
        const minD = Math.min(distL, distR, distN, distS);
        if (minD === distL) rx = b.minX - raio;
        else if (minD === distR) rx = b.maxX + raio;
        else if (minD === distN) rz = b.minZ - raio;
        else rz = b.maxZ + raio;
      }
    }
  }
  return { x: rx, z: rz, colidiu };
}
function calcularDirecaoArquetipo(arquetipo, dirParaJogadorX, dirParaJogadorZ, distJogador, ladoFlanco, faseTempo) {
  const perpX = -dirParaJogadorZ * ladoFlanco;
  const perpZ = dirParaJogadorX * ladoFlanco;
  if (arquetipo === "drone") {
    const pesoFechar = distJogador > 7.5 ? 0.68 : distJogador > 3.5 ? 0.28 : -0.15;
    const pesoOrbita = distJogador > 2.4 ? 1 : 0.45;
    const vx2 = dirParaJogadorX * pesoFechar + perpX * pesoOrbita;
    const vz2 = dirParaJogadorZ * pesoFechar + perpZ * pesoOrbita;
    const m2 = Math.hypot(vx2, vz2) || 1;
    return { x: vx2 / m2, z: vz2 / m2 };
  }
  if (arquetipo === "flanqueador") {
    const pesoFechar = distJogador > 6.5 ? 0.72 : distJogador > 3.2 ? 0.42 : 0.85;
    const pesoOrbita = distJogador > 2.8 ? 0.92 : 0.25;
    const vx2 = dirParaJogadorX * pesoFechar + perpX * pesoOrbita;
    const vz2 = dirParaJogadorZ * pesoFechar + perpZ * pesoOrbita;
    const m2 = Math.hypot(vx2, vz2) || 1;
    return { x: vx2 / m2, z: vz2 / m2 };
  }
  if (arquetipo === "investida") {
    const balanco = Math.sin(faseTempo * 2.1) * 0.22;
    const vx2 = dirParaJogadorX + perpX * balanco;
    const vz2 = dirParaJogadorZ + perpZ * balanco;
    const m2 = Math.hypot(vx2, vz2) || 1;
    return { x: vx2 / m2, z: vz2 / m2 };
  }
  const onda = Math.sin(faseTempo * 2.6) * (distJogador > 3 ? 0.34 : 0.08);
  const vx = dirParaJogadorX + perpX * onda;
  const vz = dirParaJogadorZ + perpZ * onda;
  const m = Math.hypot(vx, vz) || 1;
  return { x: vx / m, z: vz / m };
}
var CONFIG_CHEFE_5 = {
  vidaMax: 600,
  duracaoFechado: 3,
  duracaoAbrindo: 0.7,
  duracaoVulneravel: 4,
  duracaoFechando: 0.7,
  multDanoBlindado: 0.15,
  multDanoPontoFraco: 1.5,
  corPontoFraco: 16764997
};
function criarEstadoChefe5() {
  return {
    vida: CONFIG_CHEFE_5.vidaMax,
    vidaMax: CONFIG_CHEFE_5.vidaMax,
    fase: "fechado",
    timerFase: CONFIG_CHEFE_5.duracaoFechado,
    abertura: 0,
    derrotado: false
  };
}
function avancarCicloChefe5(estado, dt) {
  if (estado.derrotado) return estado;
  const passo = Math.max(0, dt);
  let fase = estado.fase;
  let timer = estado.timerFase - passo;
  let abertura = estado.abertura;
  if (fase === "fechado") {
    abertura = 0;
    if (timer <= 0) {
      fase = "abrindo";
      timer = CONFIG_CHEFE_5.duracaoAbrindo + timer;
    }
  } else if (fase === "abrindo") {
    const progresso = 1 - Math.max(0, timer / CONFIG_CHEFE_5.duracaoAbrindo);
    abertura = Math.max(0, Math.min(1, progresso));
    if (timer <= 0) {
      fase = "vulneravel";
      abertura = 1;
      timer = CONFIG_CHEFE_5.duracaoVulneravel + timer;
    }
  } else if (fase === "vulneravel") {
    abertura = 1;
    if (timer <= 0) {
      fase = "fechando";
      timer = CONFIG_CHEFE_5.duracaoFechando + timer;
    }
  } else {
    const progresso = Math.max(0, timer / CONFIG_CHEFE_5.duracaoFechando);
    abertura = Math.max(0, Math.min(1, progresso));
    if (timer <= 0) {
      fase = "fechado";
      abertura = 0;
      timer = CONFIG_CHEFE_5.duracaoFechado + timer;
    }
  }
  return {
    ...estado,
    fase,
    timerFase: Math.max(0, timer),
    abertura
  };
}
function aplicarDanoChefe5(estado, danoBase, atingiuPontoFraco) {
  if (estado.derrotado || danoBase <= 0) {
    return { estado, danoAplicado: 0, derrotadoAgora: false };
  }
  const vulneravel = atingiuPontoFraco && estado.abertura >= 0.45;
  const mult = vulneravel ? CONFIG_CHEFE_5.multDanoPontoFraco : CONFIG_CHEFE_5.multDanoBlindado;
  const danoAplicado = Math.max(1, Math.round(danoBase * mult));
  const novaVida = Math.max(0, estado.vida - danoAplicado);
  const derrotado = novaVida <= 0;
  return {
    estado: {
      ...estado,
      vida: novaVida,
      derrotado
    },
    danoAplicado,
    derrotadoAgora: derrotado
  };
}
var OBSTACULO_PLATAFORMA_CHEFE_5 = {
  id: "chefe5-plataforma",
  minX: -2.85,
  maxX: 2.85,
  minZ: -10.35,
  maxZ: -4.65,
  altura: 4.5,
  tipo: "caixa"
};
var ANDARES_CAMPANHA = [
  {
    id: "b1",
    numero: 1,
    nome: "Setor B1",
    nomeCurto: "B1",
    subtitulo: "Sentinela & Pesado",
    temaSala: "b1",
    metaAbates: 6,
    arquetipos: ["perseguidor", "investida", "perseguidor"],
    maxAtivos: 3,
    ehChefe: false,
    corDestaqueHex: "#ff3b30",
    spawnsIniciais: [
      { x: -2.2, z: 4.4 },
      { x: 0, z: 1.9 },
      { x: 2.2, z: 3.3 }
    ]
  },
  {
    id: "datacenter",
    numero: 2,
    nome: "Data Center",
    nomeCurto: "Data Center",
    subtitulo: "Patrulheiro & Vespa",
    temaSala: "datacenter",
    metaAbates: 8,
    arquetipos: ["flanqueador", "drone", "perseguidor"],
    maxAtivos: 3,
    ehChefe: false,
    corDestaqueHex: "#38bdf8",
    spawnsIniciais: [
      { x: -3.2, z: 2.6 },
      { x: 0.4, z: -2.8 },
      { x: 3.2, z: 2.2 }
    ]
  },
  {
    id: "arsenal",
    numero: 3,
    nome: "Arsenal",
    nomeCurto: "Arsenal",
    subtitulo: "Pesado & Patrulheiro",
    temaSala: "arsenal",
    metaAbates: 8,
    arquetipos: ["investida", "flanqueador", "perseguidor"],
    maxAtivos: 3,
    ehChefe: false,
    corDestaqueHex: "#fb923c",
    spawnsIniciais: [
      { x: -2.6, z: 3.4 },
      { x: 0, z: 1.6 },
      { x: 2.8, z: 3.6 }
    ]
  },
  {
    id: "escritorios",
    numero: 4,
    nome: "Escrit\xF3rios",
    nomeCurto: "Escrit\xF3rios",
    subtitulo: "Assalto Completo",
    temaSala: "escritorios",
    metaAbates: 10,
    arquetipos: ["flanqueador", "drone", "investida"],
    maxAtivos: 3,
    ehChefe: false,
    corDestaqueHex: "#cbd5e1",
    spawnsIniciais: [
      { x: -3, z: 2.8 },
      { x: 0, z: -2.6 },
      { x: 3, z: 2.8 }
    ]
  },
  {
    id: "chefe5",
    numero: 5,
    nome: "Sistema Central",
    nomeCurto: "Chefe 5",
    subtitulo: "Blindagem & Pontos Fracos",
    temaSala: "b1",
    metaAbates: 0,
    arquetipos: ["drone"],
    maxAtivos: 2,
    ehChefe: true,
    corDestaqueHex: "#ffd045",
    spawnsIniciais: [{ x: -3.4, z: -3.8 }]
  }
];
var BONUS_CURA_PROXIMO_ANDAR = 35;
function obterConfigAndar(id) {
  return ANDARES_CAMPANHA.find((a) => a.id === id) ?? ANDARES_CAMPANHA[0];
}
function obterProximoAndar(id) {
  const idx = ANDARES_CAMPANHA.findIndex((a) => a.id === id);
  if (idx < 0 || idx >= ANDARES_CAMPANHA.length - 1) return null;
  return ANDARES_CAMPANHA[idx + 1];
}
function escolherArquetipoAndar(id, ordemSpawn) {
  const cfg = obterConfigAndar(id);
  const lista = cfg.arquetipos;
  return lista[(ordemSpawn % lista.length + lista.length) % lista.length];
}

// src/torre/coopProtocolo.ts
var MAX_JOGADORES_SALA = 4;
var RAIO_REANIMACAO = 2.8;
var TEMPO_REANIMACAO_S = 2.5;
var VIDA_POS_REANIMACAO = 55;
var TICK_SIMULACAO_HZ = 20;
var TICK_BROADCAST_HZ = 15;
var CORES_COOP = ["#ff4236", "#38bdf8", "#ffd045", "#4ade80"];
var ALFABETO_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function gerarCodigoSala(rng = Math.random) {
  let out = "";
  for (let i = 0; i < 5; i++) {
    out += ALFABETO_CODIGO[Math.floor(rng() * ALFABETO_CODIGO.length) % ALFABETO_CODIGO.length];
  }
  return out;
}
function normalizarCodigoSala(raw) {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}
function sanitizarNomeJogador(raw, fallback = "Operador") {
  const limpo = raw.replace(/\s+/g, " ").replace(/[^\p{L}\p{N}\s._-]/gu, "").trim().slice(0, 18);
  return limpo || fallback;
}
function calcularDanoPermitidoRede(armaId, calorPct) {
  const cfg = obterConfigArma(armaId);
  const calorSeguro = Math.max(0, Math.min(0.5, Number.isFinite(calorPct) ? calorPct / 100 : 0));
  return calcularDanoArma(cfg.id, calorSeguro);
}

// src/torre/coopServidor.ts
var OBSTACULOS_CHEFE_5 = [...OBSTACULOS_SALA, OBSTACULO_PLATAFORMA_CHEFE_5];
var DANO_TORRETA_CHEFE_5 = 16;
var CENTRO_Z_CHEFE_5 = -7.5;
var GRACE_RECONEXAO_MS = 25e3;
var RAIO_INIMIGO = 0.52;
var VEL_BASE_INIMIGO = {
  perseguidor: 3.1,
  flanqueador: 4.1,
  investida: 2.35,
  drone: 3.7
};
function enviarWs(ws, msg) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(msg));
  } catch {
  }
}
var ServidorCoopTorre = class {
  constructor(httpServer) {
    this.salas = /* @__PURE__ */ new Map();
    this.clienteSala = /* @__PURE__ */ new WeakMap();
    this.seqEvento = 1;
    this.wss = new WebSocketServer({ server: httpServer, path: "/ws" });
    this.wss.on("connection", (ws, req) => this.onConnection(ws, req));
    const dt = 1 / TICK_SIMULACAO_HZ;
    this.interval = setInterval(() => this.tick(dt), Math.round(dt * 1e3));
  }
  fechar() {
    clearInterval(this.interval);
    this.wss.close();
  }
  gerarIdUnico(prefixo) {
    return `${prefixo}_${crypto.randomBytes(6).toString("hex")}`;
  }
  criarCodigoUnico() {
    for (let i = 0; i < 20; i++) {
      const c = gerarCodigoSala();
      if (!this.salas.has(c)) return c;
    }
    return gerarCodigoSala() + String(this.salas.size);
  }
  snapshot(sala) {
    const jogadores = Array.from(sala.jogadores.values()).map((j) => ({
      id: j.id,
      nome: j.nome,
      corHex: j.corHex,
      host: j.id === sala.hostId,
      pronto: j.pronto,
      conectado: j.conectado,
      x: Number(j.x.toFixed(2)),
      y: Number(j.y.toFixed(2)),
      z: Number(j.z.toFixed(2)),
      yaw: Number(j.yaw.toFixed(3)),
      pitch: Number(j.pitch.toFixed(3)),
      armaId: j.armaId,
      vida: Math.round(j.vida),
      abatido: j.abatido,
      progressoReanimacao: Number(j.progressoReanimacao.toFixed(2)),
      deslizando: j.deslizando,
      calorPct: Math.round(j.calorPct),
      abates: j.abates
    }));
    return {
      codigo: sala.codigo,
      andarId: sala.andarId,
      fase: sala.fase,
      hostId: sala.hostId,
      abates: sala.abates,
      metaAbates: sala.metaAbates,
      tempoPartida: Number(sala.tempoPartida.toFixed(1)),
      jogadores,
      inimigos: sala.inimigos.map((e) => ({
        id: e.id,
        arquetipo: e.arquetipo,
        x: Number(e.x.toFixed(2)),
        y: Number(e.y.toFixed(2)),
        z: Number(e.z.toFixed(2)),
        yaw: Number(e.yaw.toFixed(3)),
        vida: Math.round(e.vida),
        vidaMax: e.vidaMax,
        atacando: e.atacando
      })),
      chefe: sala.chefeEstado ? {
        vida: Math.round(sala.chefeEstado.vida),
        vidaMax: sala.chefeEstado.vidaMax,
        abertura: Number(sala.chefeEstado.abertura.toFixed(2)),
        avisoAtaque: sala.chefeAvisoAtivo,
        torretaLado: sala.chefeTorretaLado
      } : null
    };
  }
  broadcastEstado(sala) {
    const msg = { tipo: "sala:estado", snapshot: this.snapshot(sala) };
    for (const j of sala.jogadores.values()) {
      enviarWs(j.ws, msg);
    }
    sala.ultimoBroadcastMs = Date.now();
  }
  broadcastEvento(sala, evento, excluirJogadorId) {
    const msg = {
      id: `ev_${this.seqEvento++}`,
      tipo: "sala:evento",
      ...evento
    };
    for (const j of sala.jogadores.values()) {
      if (excluirJogadorId && j.id === excluirJogadorId) continue;
      enviarWs(j.ws, msg);
    }
  }
  escolherCorDisponivel(sala) {
    const usadas = new Set(Array.from(sala.jogadores.values()).map((j) => j.corHex));
    return CORES_COOP.find((c) => !usadas.has(c)) ?? CORES_COOP[sala.jogadores.size % CORES_COOP.length];
  }
  posicionarSpawnJogadores(sala) {
    const lista = Array.from(sala.jogadores.values());
    const espaco = 1.6;
    lista.forEach((j, idx) => {
      const offset = (idx - (lista.length - 1) / 2) * espaco;
      j.x = offset;
      j.y = 0;
      j.z = 9.2;
      j.yaw = 0;
      j.pitch = 0;
      j.deslizando = false;
      j.progressoReanimacao = 0;
    });
  }
  iniciarAndar(sala, andarId, preservarVida) {
    const cfg = obterConfigAndar(andarId);
    sala.andarId = cfg.id;
    sala.fase = "playing";
    sala.abates = 0;
    sala.metaAbates = cfg.metaAbates;
    sala.spawnedTotal = 0;
    sala.spawnTimer = 0.6;
    sala.tempoPartida = 0;
    sala.inimigos = [];
    if (cfg.ehChefe) {
      sala.chefeEstado = criarEstadoChefe5();
      sala.chefeAtaqueTimer = 2.6;
      sala.chefeAvisoAtivo = false;
      sala.chefeTorretaLado = "esquerda";
    } else {
      sala.chefeEstado = null;
      sala.chefeAvisoAtivo = false;
    }
    for (const j of sala.jogadores.values()) {
      j.abatido = false;
      j.progressoReanimacao = 0;
      j.vida = preservarVida ? Math.min(CONFIG.vidaMaxima, Math.max(40, j.vida + BONUS_CURA_PROXIMO_ANDAR)) : CONFIG.vidaMaxima;
      if (!preservarVida) j.abates = 0;
    }
    this.posicionarSpawnJogadores(sala);
    if (!cfg.ehChefe) {
      const iniciais = Math.min(2, cfg.metaAbates);
      for (let i = 0; i < iniciais; i++) {
        this.spawnarInimigoSala(sala);
      }
    }
    this.broadcastEvento(sala, {
      evento: "aviso",
      texto: `Andar 0${cfg.numero} \xB7 ${cfg.nome} iniciado!`,
      corHex: cfg.corDestaqueHex
    });
    this.broadcastEstado(sala);
  }
  spawnarInimigoSala(sala) {
    const cfg = obterConfigAndar(sala.andarId);
    if (cfg.ehChefe) return;
    if (sala.inimigos.length >= CONFIG.maxInimigosAtivos) return;
    if (sala.spawnedTotal >= sala.metaAbates) return;
    const arquetipo = escolherArquetipoAndar(sala.andarId, sala.spawnedTotal);
    const vidaMax = obterVidaMaximaInimigo(arquetipo);
    const ponto = PONTOS_SPAWN_INIMIGOS[sala.spawnedTotal % PONTOS_SPAWN_INIMIGOS.length];
    const ini = {
      id: sala.proximoInimigoId++,
      arquetipo,
      x: ponto.x,
      y: arquetipo === "drone" ? 1.85 : 0,
      z: ponto.z,
      yaw: 0,
      vida: vidaMax,
      vidaMax,
      atacando: false,
      timerAtaque: 1.5 + Math.random() * 0.9,
      ladoFlanco: Math.random() < 0.5 ? -1 : 1,
      timerTrocaFlanco: 2.2 + Math.random() * 1.4
    };
    sala.inimigos.push(ini);
    sala.spawnedTotal++;
  }
  onConnection(ws, _req) {
    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (!msg || typeof msg !== "object" || typeof msg.tipo !== "string") return;
        this.processarMensagem(ws, msg);
      } catch {
        enviarWs(ws, { tipo: "sala:erro", mensagem: "Mensagem inv\xE1lida recebida pelo servidor." });
      }
    });
    ws.on("close", () => this.onDisconnect(ws));
  }
  onDisconnect(ws) {
    const ref = this.clienteSala.get(ws);
    if (!ref) return;
    this.clienteSala.delete(ws);
    const sala = this.salas.get(ref.codigo);
    if (!sala) return;
    const jogador = sala.jogadores.get(ref.jogadorId);
    if (!jogador || jogador.ws !== ws) return;
    jogador.ws = null;
    jogador.conectado = false;
    jogador.desconectadoEm = Date.now();
    if (sala.hostId === jogador.id) {
      const outro = Array.from(sala.jogadores.values()).find((j) => j.conectado && j.id !== jogador.id);
      if (outro) {
        sala.hostId = outro.id;
      }
    }
    this.broadcastEvento(sala, {
      evento: "aviso",
      texto: `${jogador.nome} desconectou.`,
      corHex: jogador.corHex
    });
    this.broadcastEstado(sala);
  }
  removerDaSalaAtual(ws) {
    const ref = this.clienteSala.get(ws);
    if (!ref) return;
    this.clienteSala.delete(ws);
    const sala = this.salas.get(ref.codigo);
    if (!sala) return;
    sala.jogadores.delete(ref.jogadorId);
    if (sala.jogadores.size === 0) {
      this.salas.delete(sala.codigo);
      return;
    }
    if (sala.hostId === ref.jogadorId) {
      const next = Array.from(sala.jogadores.values())[0];
      sala.hostId = next.id;
    }
    this.broadcastEstado(sala);
  }
  processarMensagem(ws, msg) {
    if (msg.tipo === "sala:criar") {
      this.removerDaSalaAtual(ws);
      const codigo = this.criarCodigoUnico();
      const cfg = obterConfigAndar(msg.andarId ?? ANDARES_CAMPANHA[0].id);
      const jogadorId = this.gerarIdUnico("p");
      const nome = sanitizarNomeJogador(msg.nome, "Host");
      const sala2 = {
        codigo,
        andarId: cfg.id,
        fase: "lobby",
        hostId: jogadorId,
        abates: 0,
        metaAbates: cfg.metaAbates,
        spawnedTotal: 0,
        proximoInimigoId: 1,
        spawnTimer: 1,
        tempoPartida: 0,
        chefeEstado: null,
        chefeAtaqueTimer: 2.6,
        chefeAvisoAtivo: false,
        chefeTorretaLado: "esquerda",
        jogadores: /* @__PURE__ */ new Map(),
        inimigos: [],
        ultimoBroadcastMs: 0
      };
      const jogador2 = {
        id: jogadorId,
        nome,
        corHex: CORES_COOP[0],
        host: true,
        pronto: true,
        conectado: true,
        x: 0,
        y: 0,
        z: 9.2,
        yaw: 0,
        pitch: 0,
        armaId: "ar04",
        vida: CONFIG.vidaMaxima,
        abatido: false,
        progressoReanimacao: 0,
        deslizando: false,
        calorPct: 0,
        abates: 0,
        ws,
        desconectadoEm: null
      };
      sala2.jogadores.set(jogadorId, jogador2);
      this.salas.set(codigo, sala2);
      this.clienteSala.set(ws, { codigo, jogadorId });
      enviarWs(ws, { tipo: "sala:bem_vindo", jogadorId, snapshot: this.snapshot(sala2) });
      return;
    }
    if (msg.tipo === "sala:entrar") {
      const codigo = normalizarCodigoSala(msg.codigo);
      const sala2 = this.salas.get(codigo);
      if (!sala2) {
        enviarWs(ws, { tipo: "sala:erro", mensagem: `Sala "${codigo || "?"}" n\xE3o encontrada.` });
        return;
      }
      if (msg.jogadorId && sala2.jogadores.has(msg.jogadorId)) {
        const existente = sala2.jogadores.get(msg.jogadorId);
        existente.ws = ws;
        existente.conectado = true;
        existente.desconectadoEm = null;
        this.clienteSala.set(ws, { codigo, jogadorId: existente.id });
        enviarWs(ws, { tipo: "sala:bem_vindo", jogadorId: existente.id, snapshot: this.snapshot(sala2) });
        this.broadcastEstado(sala2);
        return;
      }
      if (sala2.jogadores.size >= MAX_JOGADORES_SALA) {
        enviarWs(ws, { tipo: "sala:erro", mensagem: "Esta sala j\xE1 est\xE1 cheia (m\xE1ximo 4 jogadores)." });
        return;
      }
      this.removerDaSalaAtual(ws);
      const jogadorId = this.gerarIdUnico("p");
      const nome = sanitizarNomeJogador(msg.nome, `Operador ${sala2.jogadores.size + 1}`);
      const corHex = this.escolherCorDisponivel(sala2);
      const jogador2 = {
        id: jogadorId,
        nome,
        corHex,
        host: false,
        pronto: true,
        conectado: true,
        x: (sala2.jogadores.size - 1) * 1.4,
        y: 0,
        z: 9.2,
        yaw: 0,
        pitch: 0,
        armaId: "ar04",
        vida: CONFIG.vidaMaxima,
        abatido: false,
        progressoReanimacao: 0,
        deslizando: false,
        calorPct: 0,
        abates: 0,
        ws,
        desconectadoEm: null
      };
      sala2.jogadores.set(jogadorId, jogador2);
      this.clienteSala.set(ws, { codigo, jogadorId });
      enviarWs(ws, { tipo: "sala:bem_vindo", jogadorId, snapshot: this.snapshot(sala2) });
      this.broadcastEvento(sala2, {
        evento: "aviso",
        texto: `${nome} entrou na sala.`,
        corHex
      });
      this.broadcastEstado(sala2);
      return;
    }
    const ref = this.clienteSala.get(ws);
    if (!ref) return;
    const sala = this.salas.get(ref.codigo);
    if (!sala) return;
    const jogador = sala.jogadores.get(ref.jogadorId);
    if (!jogador) return;
    if (msg.tipo === "sala:sair") {
      this.removerDaSalaAtual(ws);
      return;
    }
    if (msg.tipo === "sala:andar" && sala.hostId === jogador.id && sala.fase === "lobby") {
      const cfg = obterConfigAndar(msg.andarId);
      sala.andarId = cfg.id;
      sala.metaAbates = cfg.metaAbates;
      this.broadcastEstado(sala);
      return;
    }
    if (msg.tipo === "sala:pronto") {
      jogador.pronto = Boolean(msg.pronto);
      this.broadcastEstado(sala);
      return;
    }
    if (msg.tipo === "sala:iniciar" && sala.hostId === jogador.id) {
      this.iniciarAndar(sala, sala.andarId, false);
      return;
    }
    if (msg.tipo === "sala:avancar" && sala.hostId === jogador.id) {
      if (msg.modo === "proximo" && sala.fase === "floor_clear") {
        const prox = obterProximoAndar(sala.andarId);
        if (prox) {
          this.iniciarAndar(sala, prox.id, true);
        } else {
          this.iniciarAndar(sala, "b1", false);
        }
      } else {
        this.iniciarAndar(sala, sala.andarId, false);
      }
      return;
    }
    if (msg.tipo === "player:estado") {
      if (!Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
      const obs = sala.andarId === "chefe5" ? OBSTACULOS_CHEFE_5 : OBSTACULOS_SALA;
      const col = resolverColisaoCirculoArena(msg.x, msg.z, 0.48, obs);
      jogador.x = col.x;
      jogador.z = col.z;
      jogador.y = Math.max(-0.6, Math.min(2.5, Number.isFinite(msg.y) ? msg.y : 0));
      jogador.yaw = Number.isFinite(msg.yaw) ? msg.yaw : jogador.yaw;
      jogador.pitch = Number.isFinite(msg.pitch) ? Math.max(-1.4, Math.min(1.4, msg.pitch)) : jogador.pitch;
      jogador.armaId = obterConfigArma(msg.armaId).id;
      jogador.deslizando = Boolean(msg.deslizando);
      jogador.calorPct = Math.max(0, Math.min(50, Number.isFinite(msg.calorPct) ? msg.calorPct : 0));
      return;
    }
    if (msg.tipo === "player:tiro" && sala.fase === "playing" && !jogador.abatido) {
      this.processarTiro(sala, jogador, msg);
    }
  }
  processarTiro(sala, jogador, msg) {
    const armaId = obterConfigArma(msg.armaId).id;
    const dano = calcularDanoPermitidoRede(armaId, jogador.calorPct);
    this.broadcastEvento(
      sala,
      {
        evento: "tiro_aliado",
        texto: "",
        jogadorId: jogador.id,
        corHex: jogador.corHex,
        pos: { x: msg.origemX, y: msg.origemY, z: msg.origemZ },
        dir: { x: msg.dirX, y: msg.dirY, z: msg.dirZ }
      },
      jogador.id
    );
    if (typeof msg.alvoInimigoId === "number") {
      const idx = sala.inimigos.findIndex((e) => e.id === msg.alvoInimigoId);
      if (idx !== -1) {
        const ini = sala.inimigos[idx];
        ini.vida = Math.max(0, ini.vida - dano);
        if (ini.vida <= 0) {
          sala.inimigos.splice(idx, 1);
          sala.abates++;
          jogador.abates++;
          this.broadcastEvento(sala, {
            evento: "inimigo_morto",
            texto: `${jogador.nome} abateu ${ini.arquetipo}`,
            jogadorId: jogador.id,
            inimigoId: ini.id,
            corHex: jogador.corHex,
            pos: { x: ini.x, y: ini.y + 1, z: ini.z }
          });
          if (sala.abates >= sala.metaAbates && !obterConfigAndar(sala.andarId).ehChefe) {
            const prox = obterProximoAndar(sala.andarId);
            sala.fase = prox ? "floor_clear" : "victory";
          }
          this.broadcastEstado(sala);
        }
      }
      return;
    }
    if (msg.acertouChefe && sala.chefeEstado) {
      const res = aplicarDanoChefe5(sala.chefeEstado, dano, Boolean(msg.pontoFracoChefe));
      sala.chefeEstado = res.estado;
      if (res.derrotadoAgora) {
        sala.fase = "victory";
        this.broadcastEvento(sala, {
          evento: "aviso",
          texto: "Sistema Central derrotado pela equipe!",
          corHex: "#ffd045"
        });
        this.broadcastEstado(sala);
      }
    }
  }
  tick(dt) {
    const agora = Date.now();
    const minIntervaloBroadcast = Math.round(1e3 / TICK_BROADCAST_HZ);
    for (const [codigo, sala] of this.salas.entries()) {
      for (const [jid, j] of sala.jogadores.entries()) {
        if (!j.conectado && j.desconectadoEm && agora - j.desconectadoEm > GRACE_RECONEXAO_MS) {
          sala.jogadores.delete(jid);
        }
      }
      if (sala.jogadores.size === 0) {
        this.salas.delete(codigo);
        continue;
      }
      if (sala.fase === "playing") {
        sala.tempoPartida += dt;
        this.atualizarReanimacoes(sala, dt);
        this.atualizarInimigos(sala, dt);
        this.atualizarChefe(sala, dt);
        this.verificarDerrota(sala);
      }
      if (agora - sala.ultimoBroadcastMs >= minIntervaloBroadcast) {
        this.broadcastEstado(sala);
      }
    }
  }
  atualizarReanimacoes(sala, dt) {
    const ativos = Array.from(sala.jogadores.values()).filter((j) => j.conectado && !j.abatido);
    for (const alvo of sala.jogadores.values()) {
      if (!alvo.abatido || !alvo.conectado) continue;
      const socorrista = ativos.find(
        (s) => s.id !== alvo.id && Math.hypot(s.x - alvo.x, s.z - alvo.z) <= RAIO_REANIMACAO
      );
      if (socorrista) {
        alvo.progressoReanimacao += dt / TEMPO_REANIMACAO_S;
        if (alvo.progressoReanimacao >= 1) {
          alvo.abatido = false;
          alvo.progressoReanimacao = 0;
          alvo.vida = VIDA_POS_REANIMACAO;
          this.broadcastEvento(sala, {
            evento: "reanimado",
            texto: `${socorrista.nome} reanimou ${alvo.nome}!`,
            jogadorId: alvo.id,
            corHex: socorrista.corHex
          });
        }
      } else {
        alvo.progressoReanimacao = Math.max(0, alvo.progressoReanimacao - dt * 0.45);
      }
    }
  }
  atualizarInimigos(sala, dt) {
    const cfg = obterConfigAndar(sala.andarId);
    if (cfg.ehChefe) return;
    const alvos = Array.from(sala.jogadores.values()).filter((j) => j.conectado && !j.abatido);
    if (alvos.length === 0) return;
    sala.spawnTimer -= dt;
    if (sala.spawnTimer <= 0 && sala.inimigos.length < CONFIG.maxInimigosAtivos && sala.spawnedTotal < sala.metaAbates) {
      this.spawnarInimigoSala(sala);
      sala.spawnTimer = 1.6;
    }
    for (const ini of sala.inimigos) {
      let alvo = alvos[0];
      let menorDist = Infinity;
      for (const j of alvos) {
        const d = Math.hypot(j.x - ini.x, j.z - ini.z);
        if (d < menorDist) {
          menorDist = d;
          alvo = j;
        }
      }
      const dx = alvo.x - ini.x;
      const dz = alvo.z - ini.z;
      const dist = Math.hypot(dx, dz) || 1;
      ini.yaw = Math.atan2(dx, dz);
      if (ini.arquetipo === "flanqueador" || ini.arquetipo === "drone") {
        ini.timerTrocaFlanco -= dt;
        if (ini.timerTrocaFlanco <= 0) {
          ini.ladoFlanco *= -1;
          ini.timerTrocaFlanco = 2.4 + Math.random() * 1.4;
        }
      }
      const dir = calcularDirecaoArquetipo(
        ini.arquetipo,
        dx / dist,
        dz / dist,
        dist,
        ini.ladoFlanco,
        sala.tempoPartida
      );
      const vel = VEL_BASE_INIMIGO[ini.arquetipo] ?? 3;
      const nx = ini.x + dir.x * vel * dt;
      const nz = ini.z + dir.z * vel * dt;
      const obs = sala.andarId === "chefe5" ? OBSTACULOS_CHEFE_5 : OBSTACULOS_SALA;
      const col = resolverColisaoCirculoArena(nx, nz, RAIO_INIMIGO, obs);
      ini.x = col.x;
      ini.z = col.z;
      if (ini.arquetipo === "drone") {
        ini.y = 1.85 + Math.sin(sala.tempoPartida * 3.2 + ini.id) * 0.25;
      }
      ini.timerAtaque -= dt;
      ini.atacando = ini.timerAtaque < 0.35;
      if (ini.timerAtaque <= 0 && dist < 17) {
        ini.timerAtaque = ini.arquetipo === "flanqueador" ? 1.55 : ini.arquetipo === "drone" ? 1.35 : 2.15;
        const dano = ini.arquetipo === "drone" ? 10 : ini.arquetipo === "investida" ? 20 : 12;
        this.aplicarDanoAJogador(sala, alvo, dano, { x: ini.x, y: ini.y + 1, z: ini.z });
      }
    }
  }
  atualizarChefe(sala, dt) {
    if (!sala.chefeEstado) return;
    sala.chefeEstado = avancarCicloChefe5(sala.chefeEstado, dt);
    const alvos = Array.from(sala.jogadores.values()).filter((j) => j.conectado && !j.abatido);
    if (alvos.length === 0) return;
    sala.chefeAtaqueTimer -= dt;
    sala.chefeAvisoAtivo = sala.chefeAtaqueTimer <= 0.7 && sala.chefeAtaqueTimer > 0;
    if (sala.chefeAtaqueTimer <= 0) {
      sala.chefeAtaqueTimer = sala.chefeEstado.abertura > 0.35 ? 1.9 : 2.7;
      sala.chefeAvisoAtivo = false;
      const alvo = alvos[Math.floor(Math.random() * alvos.length)];
      this.aplicarDanoAJogador(sala, alvo, DANO_TORRETA_CHEFE_5, {
        x: sala.chefeTorretaLado === "esquerda" ? -3.2 : 3.2,
        y: 3.1,
        z: CENTRO_Z_CHEFE_5
      });
      this.broadcastEvento(sala, {
        evento: "chefe_ataque",
        texto: "",
        jogadorId: alvo.id,
        pos: {
          x: sala.chefeTorretaLado === "esquerda" ? -3.2 : 3.2,
          y: 3.1,
          z: CENTRO_Z_CHEFE_5
        }
      });
      sala.chefeTorretaLado = sala.chefeTorretaLado === "esquerda" ? "direita" : "esquerda";
    }
  }
  aplicarDanoAJogador(sala, alvo, dano, origem) {
    if (alvo.abatido) return;
    alvo.vida = aplicarDanoJogador(alvo.vida, dano);
    this.broadcastEvento(sala, {
      evento: "dano_jogador",
      texto: "",
      jogadorId: alvo.id,
      dano,
      pos: origem
    });
    if (alvo.vida <= 0) {
      alvo.abatido = true;
      alvo.progressoReanimacao = 0;
      const vivos = Array.from(sala.jogadores.values()).filter((j) => j.conectado && !j.abatido).length;
      if (vivos > 0) {
        this.broadcastEvento(sala, {
          evento: "aviso",
          texto: `${alvo.nome} foi abatido! Aproxime-se para reanimar.`,
          corHex: alvo.corHex
        });
      }
    }
  }
  verificarDerrota(sala) {
    const conectados = Array.from(sala.jogadores.values()).filter((j) => j.conectado);
    if (conectados.length === 0) return;
    if (conectados.every((j) => j.abatido)) {
      sala.fase = "defeat";
      this.broadcastEstado(sala);
    }
  }
};

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT ?? 3e3);
var isProd = process.env.NODE_ENV === "production";
async function bootstrap() {
  const app = express();
  const server = http.createServer(app);
  new ServidorCoopTorre(server);
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Torre Vermelha rodando em http://0.0.0.0:${PORT} (Co-op WS em /ws)`);
  });
}
bootstrap().catch((err) => {
  console.error("Falha ao iniciar servidor:", err);
  process.exit(1);
});
