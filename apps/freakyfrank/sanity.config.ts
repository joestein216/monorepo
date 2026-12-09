import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {presentationTool} from 'sanity/presentation'
import {visionTool} from '@sanity/vision'
import {schema} from './schemaTypes'
import {BackstageTool, canUseBackstage} from './sanity/tools/backstage/BackstageTool'
import {structure} from './sanity/structure'
import {resolve} from './sanity/presentation/resolve'
import {dataset} from './sanity/dataset'

export default defineConfig({
  name: "freakyfrank-studio",
  title: 'Freaky Frank',
  basePath: '/studio',
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'e6kdq235',
  dataset,
  plugins: [
    structureTool({structure}),
    presentationTool({
      resolve,
      previewUrl: {
        origin: process.env.NEXT_PUBLIC_STUDIO_URL || 'http://localhost:3005',
        previewMode: {
          enable: '/api/draft-mode/enable',
        },
      },
    }),
    visionTool()],
  tools: (previous, {currentUser}) => canUseBackstage(currentUser)
    ? [...previous, {name: 'backstage', title: 'Backstage', component: BackstageTool}]
    : previous,
  schema: {
    ...schema,
    templates: (previous) => previous.filter((template) => template.schemaType !== 'backstageBoard'),
  },
  document: {
    actions: (previous, {schemaType}) => schemaType === 'backstageBoard'
      ? previous.filter((action) => !['duplicate', 'delete', 'unpublish'].includes(action.action || ''))
      : previous,
  },
})
