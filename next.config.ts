export default {
  env: { NEXT_PUBLIC_READER_BUILD: process.env.VERCEL_GIT_COMMIT_SHA ?? '' },
  devIndicators: false,
  experimental: { cpus: 2, useTypeScriptCli: false },
}
