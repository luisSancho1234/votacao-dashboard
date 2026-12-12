# Dashboard de Votação ao Vivo

Aplicação Next.js (App Router + TypeScript + Tailwind) para exibir, em um
telão durante um evento presencial, o placar de uma votação alimentada por um
Google Forms → Google Sheets.

## Como funciona

1. As pessoas respondem um **Google Forms**, que grava cada resposta na aba
   `'Respostas ao formulário 1'` (coluna A com data/hora e colunas B, C, D e E
   com os valores fixos escolhidos em cada pergunta).
2. A linha 1 (`B1:E1`) fornece o título de cada pergunta e as linhas
   seguintes (`B2:E`) armazenam os votos individuais.
3. O backend (`GET /api/placar`) lê o intervalo `'Respostas ao formulário 1'!B1:E`
   (configurável via `GOOGLE_SHEET_RANGE`) pela API do Google Sheets, agrupa
   e conta as respostas por coluna, calcula os percentuais e devolve o **Top 3**
   mais votado de cada pergunta em JSON.
4. O frontend busca esse endpoint a cada poucos segundos e atualiza os rankings
   em tempo real — pensado para rodar em tela cheia num telão.

## 1. Configurar a Service Account do Google

1. Acesse o [Google Cloud Console](https://console.cloud.google.com/) e crie
   (ou reutilize) um projeto.
2. Ative a **Google Sheets API** em "APIs e Serviços" → "Biblioteca".
3. Em "APIs e Serviços" → "Credenciais", crie uma **Conta de serviço**
   (Service Account).
4. Dentro da conta de serviço criada, vá em "Chaves" → "Adicionar chave" →
   "Criar nova chave" → formato **JSON**. Um arquivo `.json` será baixado.
5. Abra o JSON baixado: você precisa de dois campos dele:
   - `client_email` → vai em `GOOGLE_CLIENT_EMAIL`
   - `private_key` → vai em `GOOGLE_PRIVATE_KEY`
6. **Compartilhe a planilha do Google Sheets** com o e-mail da service account
   (o mesmo `client_email`), com permissão de **Leitor/Viewer**. Sem esse
   passo a API retorna erro de permissão.

## 2. Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha:

```bash
cp .env.example .env.local
```

```env
GOOGLE_SHEET_ID=1AbCDeFGhIJKlmnOPQRstuVWXyz...
GOOGLE_CLIENT_EMAIL=minha-conta@meu-projeto.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvQ...\n-----END PRIVATE KEY-----\n"
GOOGLE_SHEET_RANGE='Respostas ao formulário 1'!B1:E
NEXT_PUBLIC_REFRESH_INTERVAL_MS=5000
```

> **Sobre a `GOOGLE_PRIVATE_KEY`**: tanto localmente quanto na Vercel, cole o
> valor exatamente como está no JSON (com `\n` literais ou quebras de linha
> reais — o código trata os dois casos). Mantenha as aspas ao redor do valor
> no `.env.local`.

`GOOGLE_SHEET_ID` é o trecho da URL da planilha entre `/d/` e `/edit`:

```
https://docs.google.com/spreadsheets/d/ESTE_É_O_SHEET_ID/edit#gid=0
```

## 3. Rodando localmente

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000). Deixe a aba em tela
cheia (F11) no telão do evento.

## 4. Deploy na Vercel

1. Suba este projeto para um repositório Git (GitHub/GitLab/Bitbucket).
2. Na [Vercel](https://vercel.com/new), importe o repositório (framework
   detectado automaticamente como Next.js).
3. Em **Settings → Environment Variables**, adicione:
   - `GOOGLE_SHEET_ID`
   - `GOOGLE_CLIENT_EMAIL`
   - `GOOGLE_PRIVATE_KEY` (cole o valor completo, incluindo
     `-----BEGIN PRIVATE KEY-----` e `-----END PRIVATE KEY-----`)
   - `GOOGLE_SHEET_RANGE` (opcional)
   - `NEXT_PUBLIC_REFRESH_INTERVAL_MS` (opcional)
4. Clique em **Deploy**.

Pronto — o endpoint `GET /api/placar` e o dashboard em `/` já funcionam em
produção, atualizando automaticamente em tempo real.

## Endpoint da API

`GET /api/placar`

Resposta de sucesso (200):

```json
{
  "totalRespostas": 245,
  "totalVotos": 980,
  "atualizadoEm": "2026-12-12T20:23:00.000Z",
  "perguntas": [
    {
      "coluna": "B",
      "titulo": "Pergunta 1",
      "totalVotos": 245,
      "top3": [
        { "nome": "Opção A", "votos": 130, "percentual": 53.1 },
        { "nome": "Opção B", "votos": 85, "percentual": 34.7 },
        { "nome": "Opção C", "votos": 30, "percentual": 12.2 }
      ]
    }
  ]
}
```

Resposta de erro (500):

```json
{
  "erro": "Não foi possível buscar os dados da planilha.",
  "detalhe": "mensagem técnica do erro"
}
```

O frontend trata erros de forma resiliente: se uma atualização falhar, o
último placar válido continua exibido na tela, com um aviso discreto de
reconexão, até a próxima tentativa.

## Estrutura do projeto

```
app/
  api/placar/route.ts   → endpoint que lê o Google Sheets
  layout.tsx             → layout raiz + fonte
  page.tsx               → renderiza o dashboard
  globals.css            → estilos globais / animações
components/
  PlacarDashboard.tsx    → UI do telão (client component, faz polling)
lib/
  google-sheets.ts       → autenticação e leitura da planilha
```

## Personalização

- **Intervalo de atualização:** variável `NEXT_PUBLIC_REFRESH_INTERVAL_MS`.
- **Aba/intervalo lido:** variável `GOOGLE_SHEET_RANGE` (padrão: `'Respostas ao formulário 1'!B1:E`).
- **Cores dos cards e pódio:** constantes `TEMAS_PERGUNTA` e `CORES_PODIO` em `components/PlacarDashboard.tsx`.
- **Textos/idioma:** todos os textos estão em português diretamente nos
  componentes, fáceis de editar.
