import { google } from "googleapis";

export interface OpcaoVoto {
  nome: string;
  votos: number;
  percentual: number;
}

export interface PlacarResponse {
  totalVotos: number;
  atualizadoEm: string;
  opcoes: OpcaoVoto[];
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

/**
 * Determina em qual índice da linha está o nome da opção votada.
 * Para intervalos como `'Respostas ao formulário 1'!B2:B`, vem na coluna 0;
 * caso seja passado um intervalo `A2:B` (data em A, nome em B), vem na coluna 1.
 */
function getIndiceColunaNome(range: string): number {
  const trechoIntervalo = range.split("!").pop() ?? range;
  return /^A\d*:B\d*$/i.test(trechoIntervalo.trim()) ? 1 : 0;
}

/**
 * Busca e consolida o placar diretamente a partir das linhas de respostas.
 * Cada linha preenchida na coluna B representa 1 voto para o nome informado.
 */
export async function buscarPlacar(): Promise<PlacarResponse> {
  const spreadsheetId = getEnvObrigatoria("GOOGLE_SHEET_ID");
  const range =
    process.env.GOOGLE_SHEET_RANGE || "'Respostas ao formulário 1'!B2:B301";
  const indiceNome = getIndiceColunaNome(range);

  const sheets = await getSheetsClient();

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range,
    valueRenderOption: "FORMATTED_VALUE",
  });

  const linhas = res.data.values || [];
  const contagem = new Map<string, number>();

  for (const linha of linhas) {
    const nome = (linha[indiceNome] ?? "").toString().trim();
    if (!nome) continue;
    contagem.set(nome, (contagem.get(nome) ?? 0) + 1);
  }

  const totalVotos = Array.from(contagem.values()).reduce(
    (acc, votos) => acc + votos,
    0
  );

  const opcoes: OpcaoVoto[] = Array.from(contagem.entries())
    .map(([nome, votos]) => ({
      nome,
      votos,
      percentual:
        totalVotos > 0 ? Math.round((votos / totalVotos) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.votos - a.votos || a.nome.localeCompare(b.nome, "pt-BR"));

  return {
    totalVotos,
    atualizadoEm: new Date().toISOString(),
    opcoes,
  };
}
