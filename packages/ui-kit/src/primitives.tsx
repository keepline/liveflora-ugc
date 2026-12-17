import type {ComponentProps,ReactNode} from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import * as PopoverPrimitive from '@radix-ui/react-popover'
import * as SliderPrimitive from '@radix-ui/react-slider'
import * as SwitchPrimitive from '@radix-ui/react-switch'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import * as TogglePrimitive from '@radix-ui/react-toggle'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import {X} from 'lucide-react'

// Local shadcn/ui-style primitives. Keep the Radix composition API for themes.
export function Button({className='',type='button',variant='outline',...props}:ComponentProps<'button'> &
  {variant?:'primary'|'outline'|'ghost'}) {
  return <button type={type} data-slot="button" className={'lf-btn '+variant+' '+className} {...props}/>
}
export const Tabs=TabsPrimitive.Root
export const TabsList=TabsPrimitive.List
export const TabsTrigger=TabsPrimitive.Trigger
export const TabsContent=TabsPrimitive.Content
export const Toggle=(props:ComponentProps<typeof TogglePrimitive.Root>)=>
  <TogglePrimitive.Root data-slot="toggle" {...props}/>
export const Switch=(props:ComponentProps<typeof SwitchPrimitive.Root>)=>
  <SwitchPrimitive.Root data-slot="switch" {...props}><SwitchPrimitive.Thumb/></SwitchPrimitive.Root>
export function Slider({label,...props}:ComponentProps<typeof SliderPrimitive.Root>&{label:string}) {
  const count=(props.value ?? props.defaultValue)?.length ?? 1
  return <SliderPrimitive.Root data-slot="slider" {...props}>
    <SliderPrimitive.Track className="lf-track"><SliderPrimitive.Range className="lf-range"/></SliderPrimitive.Track>
    {Array.from({length:count},(_,i)=><SliderPrimitive.Thumb key={i} aria-label={label} className="lf-thumb"/>)}
  </SliderPrimitive.Root>
}
export const Dialog=DialogPrimitive.Root
export const DialogTrigger=DialogPrimitive.Trigger
export function DialogContent({title,children}:{title:string;children:ReactNode}) {
  return <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="lf-overlay"/>
    <DialogPrimitive.Content aria-describedby={undefined} className="lf-dialog">
      <div className="lf-row"><DialogPrimitive.Title>{title}</DialogPrimitive.Title>
        <DialogPrimitive.Close asChild><Button aria-label="关闭" variant="ghost"><X/></Button></DialogPrimitive.Close>
      </div>{children}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
}
export const Popover=PopoverPrimitive.Root
export const PopoverTrigger=PopoverPrimitive.Trigger
export const PopoverContent=({children}:{children:ReactNode})=>
  <PopoverPrimitive.Portal><PopoverPrimitive.Content className="lf-pop" sideOffset={8}>{children}</PopoverPrimitive.Content></PopoverPrimitive.Portal>
export function Tooltip({text,children}:{text:string;children:ReactNode}){
  return <TooltipPrimitive.Provider delayDuration={350}><TooltipPrimitive.Root>
    <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
    <TooltipPrimitive.Portal><TooltipPrimitive.Content className="lf-tip" sideOffset={6}>{text}</TooltipPrimitive.Content></TooltipPrimitive.Portal>
  </TooltipPrimitive.Root></TooltipPrimitive.Provider>
}
