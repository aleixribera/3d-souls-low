import type { FoeKind } from '../types.ts'
import { ropehand, sexton, verger } from './foes/belfry.ts'
import { canon, eeler, fontbearer } from './foes/cistern.ts'

export const FOES: Record<string, FoeKind> = { sexton, ropehand, verger, canon, eeler, fontbearer }
