import type { LucideProps } from 'lucide-react'

import type { IconProps } from '@radix-ui/react-icons/dist/types'
import type { ForwardRefExoticComponent, RefAttributes } from 'react'

declare const RadixOrLucide:
  | ForwardRefExoticComponent<IconProps & RefAttributes<SVGSVGElement>>
  | ForwardRefExoticComponent<LucideProps>

export type Icon = typeof RadixOrLucide
