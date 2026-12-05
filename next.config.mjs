/** @type {import('next').NextConfig} */
const config = {
  // O driver SQLite é nativo: fica fora do pacote do servidor.
  serverExternalPackages: ['better-sqlite3'],
}

export default config
