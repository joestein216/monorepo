import {defineCliConfig} from 'sanity/cli'
import {dataset} from './sanity/dataset'

export default defineCliConfig({
  api: {
    projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
    dataset,
  },
  autoUpdates: true,
  // 1. Automates the generation of your schema.json
  schemaExtraction: {
    enabled: true,
  },
  typegen: {
    enabled: true,
    schema: 'schema.json',
    path: './sanity/queries/*.ts',
    generates: 'sanity.types.ts',
    formatGeneratedCode: true,
    overloadClientMethods: true,
  },
})
