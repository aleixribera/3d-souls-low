import type { FoeKind } from '../types.ts'
import { ropehand, sexton, verger } from './foes/belfry.ts'
import { canon, eeler, fontbearer } from './foes/cistern.ts'
import { maudlin, raker, slagman } from './foes/foundry.ts'
import { canary, delver, hush } from './foes/lode.ts'
import { bearer, crier, knell } from './foes/quiet.ts'
import * as captains from './foes/captains.ts'
import * as rabble from './foes/rabble.ts'
import * as wardens from './foes/wardens.ts'

export const FOES: Record<string, FoeKind> = {
  ...rabble, ...captains, ...wardens,
  sexton, ropehand, verger, canon, eeler, fontbearer, maudlin, raker, slagman, hush, delver, canary, knell, crier, bearer,
}

/** The model a kind of foe wears. */
export const modelOf = (kind: string): string => FOES[kind]!.model ?? kind
