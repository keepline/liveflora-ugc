import type { HybridRules } from '@liveflora/core-recipe'
import type { AudioEventMap } from '@liveflora/core-audio'
export const hybridRules:HybridRules={swap:{topology:['density'],style:['size']},mutationChance:.05}
export const audioMap:AudioEventMap={drip:p=>({voice:'drip',pitch:300+380*(p.pitch ?? .4)})}
