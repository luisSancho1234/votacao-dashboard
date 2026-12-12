import { NextResponse } from "next/server";
import { buscarPlacar } from "@/lib/google-sheets";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const placar = await buscarPlacar();
    return NextResponse.json(placar, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    });
  } catch (error: unknown) {
    const mensagem =
      error instanceof Error ? error.message : "Erro desconhecido ao buscar o placar.";

    console.error("[/api/placar] Erro ao buscar placar:", mensagem);

    return NextResponse.json(
      {
        erro: "Não foi possível buscar os dados da planilha.",
        detalhe: mensagem,
      },
      { status: 500 }
    );
  }
}
