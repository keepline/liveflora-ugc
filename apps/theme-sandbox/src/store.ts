import {createStore} from 'zustand/vanilla'
import {canonical} from '@liveflora/core-recipe'
import type {RecipeV1} from '@liveflora/core-recipe'

export function studioStore(initial:RecipeV1){
  return createStore<{
    recipe:RecipeV1; undo:RecipeV1[]; redo:RecipeV1[]
    put:(recipe:RecipeV1,remember?:boolean)=>void
    back:()=>void; forward:()=>void
  }>((set,get)=>({
    recipe:initial, undo:[],redo:[],
    put:(r,remember=true)=>{
      const {recipe,undo}=get()
      set({recipe:canonical(r),undo:remember?[...undo.slice(-29),recipe]:undo,redo:[]})
    },
    back:()=>{
      const {recipe,undo,redo}=get()
      if(undo.length)set({recipe:undo.at(-1)!,undo:undo.slice(0,-1),redo:[recipe,...redo]})
    },
    forward:()=>{
      const {recipe,undo,redo}=get()
      if(redo.length)set({recipe:redo[0],undo:[...undo,recipe],redo:redo.slice(1)})
    },
  }))
}
