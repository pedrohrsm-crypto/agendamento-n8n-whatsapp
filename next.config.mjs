/** @type {import('next').NextConfig} */
const config = {
  // Só o teste de rastreio usa: faz o build fora de `.next`, sem pisar no build do desenvolvedor.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  // O driver SQLite é nativo: fica fora do pacote do servidor.
  serverExternalPackages: ['better-sqlite3'],
  // As migrations são lidas do disco em tempo de execução (`src/db/migrar.ts`); na Vercel só entra na função
  // o que o rastreio lista, então sem isto toda rota que abre o banco devolve 500 (ENOENT em scandir).
  outputFileTracingIncludes: {
    '/**': ['./src/db/migrations/*.sql'],
  },
}

export default config
