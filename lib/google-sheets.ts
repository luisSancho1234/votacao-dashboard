import { google } from "googleapis";

export interface OpcaoVoto {
  nome: string;
  votos: number;
  percentual: number;
}

export interface PerguntaRanking {
  coluna: string;
  titulo: string;
  totalVotos: number;
  top3: OpcaoVoto[];
}

export interface PlacarResponse {
  totalRespostas: number;
  totalVotos: number;
  atualizadoEm: string;
  perguntas: PerguntaRanking[];
}

/**
 * Normaliza a chave privada da Service Account.
 * No painel da Vercel (ou em um .env sem suporte a multilinha), as quebras de
 * linha costumam ser salvas como a sequência literal "\n". Aqui convertemos
 * essa sequência de volta para quebras de linha reais, que é o formato que o
 * algoritmo de assinatura JWT da biblioteca googleapis espera.
 */
function normalizarPrivateKey(key: string): string {
  let normalizada = key.trim();

  // Caso a variável tenha sido colada entre aspas, remove as aspas externas.
  if (
    (normalizada.startsWith('"') && normalizada.endsWith('"')) ||
    (normalizada.startsWith("'") && normalizada.endsWith("'"))
  ) {
    normalizada = normalizada.slice(1, -1);
  }

  return normalizada.replace(/\\n/g, "\n");
}

function getEnvObrigatoria(nome: string): string {
  const valor = process.env[nome];
  if (!valor) {
    throw new Error(
      `Variável de ambiente ausente: ${nome}. Configure-a no arquivo .env.local (local) ou nas Environment Variables do projeto na Vercel.`
    );
  }
  return valor;
}

async function getSheetsClient() {
  const clientEmail = getEnvObrigatoria("GOOGLE_CLIENT_EMAIL");
  const privateKeyRaw = getEnvObrigatoria("GOOGLE_PRIVATE_KEY");
  const privateKey = normalizarPrivateKey(privateKeyRaw);

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });

  return google.sheets({ version: "v4", auth });
}

const RANGE_PADRAO = "'Respostas ao formulário 1'!B1:E";
const TOP_LIMIT = 3;

function colLetraParaIndice(col: string): number {
  let indice = 0;
  for (const ch of col.toUpperCase()) {
    indice = indice * 26 + (ch.charCodeAt(0) - 64);
  }
  return indice - 1;
}

function indiceParaColLetra(indice: number): string {
  let col = "";
  let n = indice + 1;
  while (n > 0) {
    const resto = (n - 1) % 26;
    col = String.fromCharCode(65 + resto) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

interface RangeConfig {
  colInicioIndex: number;
  colFimIndex: number;
  offsetColuna: number;
  startRow: number;
  cabecalhoRange: string | null;
}

/**
 * Interpreta o intervalo A1 configurado (ex.: `'Respostas ao formulário 1'!B1:E`
 * ou `B2:E600`) para mapear colunas, cabeçalho de perguntas e linha inicial.
 * Se o intervalo incluir a coluna A (carimbo de data/hora do Forms) junto com
 * colunas seguintes, ignora a coluna A automaticamente.
 */
function parseRangeConfig(range: string): RangeConfig {
  const idxExclamacao = range.lastIndexOf("!");
  const abaPrefix = idxExclamacao >= 0 ? `${range.slice(0, idxExclamacao)}!` : "";
  const trechoIntervalo =
    idxExclamacao >= 0 ? range.slice(idxExclamacao + 1).trim() : range.trim();

  const match = trechoIntervalo.match(/^([A-Z]+)(\d*):([A-Z]+)(\d*)$/i);
  if (!match) {
    return {
      colInicioIndex: 1,
      colFimIndex: 4,
      offsetColuna: 0,
      startRow: 1,
      cabecalhoRange: null,
    };
  }

  const [, colInicio, linhaInicioStr, colFim] = match;
  const colInicioIndex = colLetraParaIndice(colInicio);
  const colFimIndex = Math.max(colInicioIndex, colLetraParaIndice(colFim));
  const offsetColuna = colInicioIndex === 0 && colFimIndex >= 1 ? 1 : 0;
  const startRow = linhaInicioStr ? Number(linhaInicioStr) : 1;
  const cabecalhoRange =
    startRow > 1 ? `${abaPrefix}${colInicio}1:${colFim}1` : null;

  return {
    colInicioIndex,
    colFimIndex,
    offsetColuna,
    startRow,
    cabecalhoRange,
  };
}

/**
 * Busca e consolida o ranking Top 3 de cada pergunta (colunas B a E).
 * Cada célula preenchida representa 1 voto para o valor fixo informado.
 */
export async function buscarPlacar(): Promise<PlacarResponse> {
  const spreadsheetId = getEnvObrigatoria("GOOGLE_SHEET_ID");
  const range = process.env.GOOGLE_SHEET_RANGE || RANGE_PADRAO;
  const config = parseRangeConfig(range);

  const sheets = await getSheetsClient();

  let cabecalho: string[] = [];
  let linhasRespostas: string[][] = [];

  if (config.cabecalhoRange) {
    const res = await sheets.spreadsheets.values.batchGet({
      spreadsheetId,
      ranges: [config.cabecalhoRange, range],
      valueRenderOption: "FORMATTED_VALUE",
    });

    cabecalho = (res.data.valueRanges?.[0]?.values?.[0] as string[]) || [];
    linhasRespostas = (res.data.valueRanges?.[1]?.values as string[][]) || [];
  } else {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range,
      valueRenderOption: "FORMATTED_VALUE",
    });

    const linhas = (res.data.values as string[][]) || [];
    cabecalho = linhas[0] || [];
    linhasRespostas = linhas.slice(1);
  }

  const numPerguntas =
    config.colFimIndex - (config.colInicioIndex + config.offsetColuna) + 1;

  const perguntas: PerguntaRanking[] = [];

  for (let i = 0; i < numPerguntas; i++) {
    const idxNaLinha = config.offsetColuna + i;
    const coluna = indiceParaColLetra(
      config.colInicioIndex + config.offsetColuna + i
    );
    const tituloBruto = (cabecalho[idxNaLinha] ?? "").toString().trim();
    const titulo = tituloBruto || `Pergunta ${i + 1}`;

    const contagem = new Map<string, number>();

    for (const linha of linhasRespostas) {
      const nome = (linha[idxNaLinha] ?? "").toString().trim();
      if (!nome) continue;
      contagem.set(nome, (contagem.get(nome) ?? 0) + 1);
    }

    const totalVotosPergunta = Array.from(contagem.values()).reduce(
      (acc, votos) => acc + votos,
      0
    );

    const top3: OpcaoVoto[] = Array.from(contagem.entries())
      .map(([nome, votos]) => ({
        nome,
        votos,
        percentual:
          totalVotosPergunta > 0
            ? Math.round((votos / totalVotosPergunta) * 1000) / 10
            : 0,
      }))
      .sort(
        (a, b) => b.votos - a.votos || a.nome.localeCompare(b.nome, "pt-BR")
      )
      .slice(0, TOP_LIMIT);

    perguntas.push({
      coluna,
      titulo,
      totalVotos: totalVotosPergunta,
      top3,
    });
  }

  const totalRespostas = linhasRespostas.filter((linha) => {
    for (let i = 0; i < numPerguntas; i++) {
      const valor = (linha[config.offsetColuna + i] ?? "").toString().trim();
      if (valor) return true;
    }
    return false;
  }).length;

  const totalVotos = perguntas.reduce((acc, p) => acc + p.totalVotos, 0);

  return {
    totalRespostas,
    totalVotos,
    atualizadoEm: new Date().toISOString(),
    perguntas,
  };
}
