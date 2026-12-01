import Dexie, { type EntityTable } from 'dexie'

import type { Asset, Project, ProjectDoc } from '@/types/model'

export class FlowShotDB extends Dexie {
  projects!: EntityTable<Project, 'id'>
  docs!: EntityTable<ProjectDoc, 'projectId'>
  assets!: EntityTable<Asset, 'id'>

  constructor() {
    super('FlowShotDB')

    this.version(1).stores({
      projects: 'id, updatedAt',
      docs: 'projectId',
      assets: 'id, projectId, [projectId+kind], parentAssetId',
    })
  }
}

export const db = new FlowShotDB()
